"""
Garimpeiro SaaS — Alert Router (Feature 7)

Dispara alertas em tempo real para múltiplos canais quando um HOT LEAD
(Score > 80) é detectado. Canais suportados:
  1. Telegram Bot — Mensagem com inline keyboard
  2. Slack — Webhook com rich attachment
  3. Console/Log — Fallback sempre ativo

Cada canal é ativado condicionalmente via variáveis de ambiente.
"""

import os
import json
import logging
from typing import Dict, Any, Optional
import requests

logger = logging.getLogger("Garimpeiro")


class AlertRouter:
    """Roteador de alertas multi-canal para HOT LEADs.
    
    Uso:
        router = AlertRouter()
        router.disparar_alerta_hot_lead(lead_dict, score_resultado)
    """
    
    def __init__(self):
        # Frontend URL para links
        self.frontend_url = os.environ.get("FRONTEND_URL", "http://localhost:5173")
        
    def _get_dynamic_config(self) -> Dict[str, str]:
        """Recarrega a configuração dinâmica do arquivo."""
        dyn_config = {}
        if os.path.exists("garimpeiro_config.json"):
            try:
                with open("garimpeiro_config.json", "r", encoding="utf-8") as f:
                    dyn_config = json.load(f)
            except Exception:
                pass
        
        return {
            "telegram_token": dyn_config.get("telegram_bot_token") or os.environ.get("TELEGRAM_BOT_TOKEN", ""),
            "telegram_chat_id": dyn_config.get("telegram_chat_id") or os.environ.get("TELEGRAM_CHAT_ID", ""),
            "slack_webhook_url": os.environ.get("SLACK_WEBHOOK_URL", ""),
            "webhook_url": dyn_config.get("webhook_url") or os.environ.get("WEBHOOK_URL", "")
        }
    
    def disparar_alerta_hot_lead(self, lead: Dict[str, Any], 
                                  score_resultado: Dict[str, Any]) -> Dict[str, bool]:
        """Dispara alertas em todos os canais configurados.
        
        Args:
            lead: Dict com dados do lead
            score_resultado: Dict retornado pelo ScoringEngine.calcular_score()
            
        Returns:
            Dict com status de cada canal {telegram: True/False, ...}
        """
        score = score_resultado.get("score", 0)
        label = score_resultado.get("label", "")
        cnpj = lead.get("cnpj", "N/A")
        empresa = lead.get("razao_social") or lead.get("nome_fantasia") or "Empresa não identificada"
        gatilho = lead.get("gatilho_encontrado", "")[:150]
        capital = lead.get("capital_social", 0) or 0
        
        config = self._get_dynamic_config()
        
        resultados = {"log": True}
        
        # Sempre loga
        logger.info(
            f"🔥 ALERTA HOT LEAD | Score: {score} | "
            f"Empresa: {empresa} | CNPJ: {cnpj} | "
            f"Capital: R${capital:,.2f} | Label: {label}"
        )
        
        # Telegram
        if config["telegram_token"] and config["telegram_chat_id"]:
            resultados["telegram"] = self._enviar_telegram(
                config["telegram_token"], config["telegram_chat_id"],
                empresa, cnpj, score, label, gatilho, capital
            )
        
        # Slack
        if config["slack_webhook_url"]:
            resultados["slack"] = self._enviar_slack(
                config["slack_webhook_url"],
                empresa, cnpj, score, label, gatilho, capital
            )
        
        # Webhook genérico
        if config["webhook_url"]:
            resultados["webhook"] = self._enviar_webhook(config["webhook_url"], lead, score_resultado)
        
        return resultados
    
    # ══════════════════════════════════════════════════════════════
    # CANAL: TELEGRAM
    # ══════════════════════════════════════════════════════════════
    
    def _enviar_telegram(self, token: str, chat_id: str, empresa: str, cnpj: str, score: int,
                         label: str, gatilho: str, capital: float) -> bool:
        """Envia mensagem formatada com botões para o Telegram."""
        
        capital_fmt = f"R$ {capital:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
        
        texto = (
            f"🔥 *HOT LEAD DETECTADO*\n"
            f"━━━━━━━━━━━━━━━━━━━━\n\n"
            f"🏢 *{self._escape_markdown(empresa)}*\n"
            f"📋 CNPJ: `{cnpj}`\n"
            f"📊 Score: *{score}/100* ({label})\n"
            f"💰 Capital: {capital_fmt}\n\n"
            f"⚠️ *Gatilho:*\n"
            f"_{self._escape_markdown(gatilho)}_\n\n"
            f"━━━━━━━━━━━━━━━━━━━━\n"
            f"⏰ Atenda este lead antes da concorrência\\!"
        )
        
        url = f"https://api.telegram.org/bot{token}/sendMessage"
        
        # Inline keyboard com botões de ação
        keyboard = {
            "inline_keyboard": [
                [
                    {
                        "text": "🎯 Atender Lead Agora",
                        "url": f"{self.frontend_url}/painel"
                    }
                ],
                [
                    {
                        "text": "📧 Gerar Cold Emails",
                        "callback_data": f"emails_{cnpj}"
                    },
                    {
                        "text": "💬 WhatsApp",
                        "callback_data": f"whatsapp_{cnpj}"
                    }
                ]
            ]
        }
        
        payload = {
            "chat_id": chat_id,
            "text": texto,
            "parse_mode": "MarkdownV2",
            "reply_markup": json.dumps(keyboard)
        }
        
        try:
            response = requests.post(url, json=payload, timeout=10)
            if response.status_code == 200:
                logger.info(f"Alerta Telegram enviado para chat {chat_id}")
                return True
            else:
                logger.error(f"Erro Telegram ({response.status_code}): {response.text[:200]}")
                
                # Tenta sem MarkdownV2 como fallback
                payload["parse_mode"] = "HTML"
                payload["text"] = (
                    f"🔥 <b>HOT LEAD DETECTADO</b>\n\n"
                    f"🏢 <b>{empresa}</b>\n"
                    f"📋 CNPJ: <code>{cnpj}</code>\n"
                    f"📊 Score: <b>{score}/100</b> ({label})\n"
                    f"💰 Capital: {capital_fmt}\n\n"
                    f"⚠️ <b>Gatilho:</b>\n"
                    f"<i>{gatilho}</i>"
                )
                response2 = requests.post(url, json=payload, timeout=10)
                if response2.status_code == 200:
                    logger.info(f"Alerta Telegram enviado (fallback HTML)")
                    return True
                    
                return False
        except Exception as e:
            logger.error(f"Erro ao enviar alerta Telegram: {e}")
            return False
    
    def _escape_markdown(self, text: str) -> str:
        """Escapa caracteres especiais do MarkdownV2 do Telegram."""
        special_chars = ['_', '*', '[', ']', '(', ')', '~', '`', '>', 
                         '#', '+', '-', '=', '|', '{', '}', '.', '!']
        for char in special_chars:
            text = text.replace(char, f'\\{char}')
        return text
    
    # ══════════════════════════════════════════════════════════════
    # CANAL: SLACK
    # ══════════════════════════════════════════════════════════════
    
    def _enviar_slack(self, slack_url: str, empresa: str, cnpj: str, score: int,
                      label: str, gatilho: str, capital: float) -> bool:
        """Envia rich message para canal do Slack via Webhook."""
        
        capital_fmt = f"R$ {capital:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
        
        # Cor baseada no score
        if score >= 90:
            color = "#ff0000"  # Vermelho (urgentíssimo)
        elif score >= 80:
            color = "#ff6600"  # Laranja (hot)
        else:
            color = "#ffcc00"  # Amarelo
        
        payload = {
            "text": f"🔥 HOT LEAD: {empresa} (Score {score})",
            "attachments": [
                {
                    "color": color,
                    "title": f"🏢 {empresa}",
                    "title_link": f"{self.frontend_url}/painel",
                    "fields": [
                        {"title": "CNPJ", "value": cnpj, "short": True},
                        {"title": "Score", "value": f"{score}/100 ({label})", "short": True},
                        {"title": "Capital Social", "value": capital_fmt, "short": True},
                        {"title": "Classificação", "value": label, "short": True},
                        {"title": "Gatilho Detectado", "value": gatilho, "short": False},
                    ],
                    "actions": [
                        {
                            "type": "button",
                            "text": "🎯 Atender Lead",
                            "url": f"{self.frontend_url}/painel",
                            "style": "danger"
                        }
                    ],
                    "footer": "Garimpeiro Autônomo",
                    "ts": __import__("time").time()
                }
            ]
        }
        
        try:
            response = requests.post(
                slack_url, 
                json=payload, 
                timeout=10
            )
            if response.status_code == 200:
                logger.info("Alerta Slack enviado com sucesso")
                return True
            else:
                logger.error(f"Erro Slack ({response.status_code}): {response.text[:200]}")
                return False
        except Exception as e:
            logger.error(f"Erro ao enviar alerta Slack: {e}")
            return False
    
    # ══════════════════════════════════════════════════════════════
    # CANAL: WEBHOOK GENÉRICO
    # ══════════════════════════════════════════════════════════════
    
    def _enviar_webhook(self, url: str, lead: Dict, score_resultado: Dict) -> bool:
        """Envia payload completo para webhook externo configurado."""
        payload = {
            "tipo": "hot_lead_alert",
            "lead": lead,
            "scoring": score_resultado,
        }
        
        try:
            response = requests.post(
                url,
                json=payload,
                timeout=10,
                headers={"Content-Type": "application/json"}
            )
            response.raise_for_status()
            logger.info(f"Alerta Webhook enviado para {url}")
            return True
        except Exception as e:
            logger.error(f"Erro ao enviar alerta Webhook: {e}")
            return False
