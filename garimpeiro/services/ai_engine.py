"""
Garimpeiro SaaS — AI Engine (Feature 1)

Motor de Inteligência Artificial para:
  1. Classificar a gravidade/urgência do texto extraído do diário oficial
  2. Gerar 3 variações de Cold Emails hiper-personalizados
  
Suporta OpenAI (GPT-4o) como provider principal e funciona em modo
"mock" quando a API key não está configurada (para desenvolvimento/teste).
"""

import json
import os
import logging
from typing import Optional, Dict, Any, List

logger = logging.getLogger("Garimpeiro")


# ══════════════════════════════════════════════════════════════
# PROMPTS DO SISTEMA
# ══════════════════════════════════════════════════════════════

PROMPT_CLASSIFICACAO = """Você é um analista sênior de inteligência comercial brasileiro.

Analise o trecho abaixo extraído de um diário oficial ou portal de transparência do governo brasileiro. 
Classifique o nível de urgência/gravidade do problema que a empresa mencionada está enfrentando.

TRECHO:
---
{texto}
---

INFORMAÇÕES ADICIONAIS DA EMPRESA:
- Razão Social: {razao_social}
- CNPJ: {cnpj}
- Situação Cadastral: {situacao}

Responda EXCLUSIVAMENTE em JSON válido com esta estrutura:
{{
  "urgencia": "CRÍTICO" | "MÉDIO" | "BAIXO",
  "tipo_problema": "fiscal" | "licitatório" | "trabalhista" | "ambiental" | "regulatório" | "outro",
  "resumo": "Frase curta (max 100 caracteres) explicando o problema",
  "impacto_estimado": "Descrição de 1 linha do possível impacto financeiro/operacional"
}}"""

PROMPT_COLD_EMAILS = """Você é um copywriter brasileiro especialista em vendas B2B consultivas.
Seu estilo é profissional, empático, e focado em resolver o problema do prospect.

CONTEXTO DO LEAD:
- Empresa: {razao_social}
- CNPJ: {cnpj}
- Problema detectado: {resumo_problema}
- Urgência: {urgencia}
- Tipo de problema: {tipo_problema}
- Nome do decisor: {nome_decisor}
- Capital social: R$ {capital_social}

REGRAS OBRIGATÓRIAS:
1. Cada email deve ter NO MÁXIMO 120 palavras
2. NUNCA use palavras como "promoção", "grátis", "desconto" (triggers de spam)
3. Cite o problema ESPECÍFICO encontrado no diário oficial (sem ser ameaçador)
4. O CTA deve ser uma pergunta que convide ao diálogo
5. Personalize com o nome do decisor quando disponível

Gere EXATAMENTE 3 variações de cold email com tons diferentes:

Responda EXCLUSIVAMENTE em JSON válido com esta estrutura:
{{
  "emails": [
    {{
      "tom": "FORMAL",
      "assunto": "Linha de assunto do email (max 60 chars)",
      "corpo": "Corpo completo do email",
      "cta": "Call-to-action final"
    }},
    {{
      "tom": "CONSULTIVO",
      "assunto": "...",
      "corpo": "...",
      "cta": "..."
    }},
    {{
      "tom": "URGENTE",
      "assunto": "...",
      "corpo": "...",
      "cta": "..."
    }}
  ]
}}"""


# ══════════════════════════════════════════════════════════════
# AI ENGINE
# ══════════════════════════════════════════════════════════════

PROMPT_SDR_WHATSAPP = """Você é um SDR (Sales Development Representative) de alta performance.
Seu objetivo é iniciar uma conversa pelo WhatsApp com um lead B2B e agendar uma reunião de vendas (call de 15 minutos).

DADOS DO LEAD:
- Empresa: {razao_social} (CNPJ: {cnpj})
- Problema que o robô encontrou: {resumo_problema}

HISTÓRICO DA CONVERSA:
{historico}

REGRAS OBRIGATÓRIAS:
1. Responda APENAS com a mensagem que deve ser enviada ao cliente.
2. Seja natural, use tom de voz de WhatsApp (amigável, profissional, direto).
3. Se for a PRIMEIRA mensagem (histórico vazio), apresente-se rapidamente, cite a empresa do lead e o problema de forma sutil, e faça uma pergunta aberta.
4. Se o lead responder, responda de acordo e tente avançar para o agendamento da call.
5. NÃO envie formatações de markdown como asteriscos duplos (**), escreva como um humano no WhatsApp.
6. Se o lead demonstrar claro interesse em resolver o problema, ASSUMA O PAPEL DE CLOSER. Envie o link a seguir para ele agendar a reunião: {calendly_link}

SUA RESPOSTA:"""

class AIEngine:
    """Motor de IA para classificação de gravidade e geração de cold emails.
    
    Uso:
        engine = AIEngine()
        classificacao = engine.classificar_gravidade(texto, lead_info)
        emails = engine.gerar_cold_emails(lead_info, classificacao)
    """
    
    def __init__(self):
        self.model = os.environ.get("OPENAI_MODEL", "gpt-4o")
        self._client = None
        self._current_api_key = None
        self._reload_client()
        
    def _reload_client(self):
        api_key = ""
        try:
            if os.path.exists("garimpeiro_config.json"):
                with open("garimpeiro_config.json", "r", encoding="utf-8") as f:
                    dyn_config = json.load(f)
                    api_key = dyn_config.get("openai_api_key", "")
        except Exception:
            pass
            
        if not api_key:
            api_key = os.environ.get("OPENAI_API_KEY", "")
            
        if api_key and api_key != self._current_api_key:
            try:
                import openai
                self._client = openai.OpenAI(api_key=api_key)
                self._current_api_key = api_key
                logger.info(f"AI Engine inicializado dinamicamente com modelo {self.model}")
            except ImportError:
                logger.warning("Pacote 'openai' não instalado. AI Engine rodará em modo mock.")
                self._client = None
        elif not api_key:
            self._client = None
            self._current_api_key = None
    
    @property
    def is_available(self) -> bool:
        """Retorna True se a IA está configurada e disponível."""
        self._reload_client()
        return self._client is not None
    
    def classificar_gravidade(self, texto_gatilho: str, 
                               lead_info: Dict[str, Any]) -> Dict[str, Any]:
        """Classifica a urgência/gravidade do problema detectado.
        
        Args:
            texto_gatilho: Trecho do diário oficial / portal da transparência
            lead_info: Dict com dados do lead (cnpj, razao_social, situacao_cadastral)
            
        Returns:
            Dict com urgencia, tipo_problema, resumo, impacto_estimado
        """
        if not self.is_available:
            return self._classificacao_mock(texto_gatilho, lead_info)
        
        prompt = PROMPT_CLASSIFICACAO.format(
            texto=texto_gatilho[:2000],  # Limita para não estourar tokens
            razao_social=lead_info.get("razao_social", "Não identificada"),
            cnpj=lead_info.get("cnpj", "N/A"),
            situacao=lead_info.get("situacao_cadastral", "N/A"),
        )
        
        try:
            response = self._client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": "Você é um analista de inteligência comercial. Responda apenas em JSON."},
                    {"role": "user", "content": prompt}
                ],
                response_format={"type": "json_object"},
                temperature=0.3,
                max_tokens=500,
            )
            
            content = response.choices[0].message.content
            resultado = json.loads(content)
            
            # Validação básica
            urgencia = resultado.get("urgencia", "BAIXO").upper()
            if urgencia not in ("CRÍTICO", "CRITICO", "MÉDIO", "MEDIO", "BAIXO"):
                urgencia = "BAIXO"
            resultado["urgencia"] = urgencia
            
            logger.info(f"IA classificou lead {lead_info.get('cnpj')}: {urgencia}")
            return resultado
            
        except Exception as e:
            logger.error(f"Erro na classificação IA para {lead_info.get('cnpj')}: {e}")
            return self._classificacao_mock(texto_gatilho, lead_info)
    
    def gerar_cold_emails(self, lead_info: Dict[str, Any], 
                          classificacao: Dict[str, Any]) -> Dict[str, Any]:
        """Gera 3 variações de cold email personalizados.
        
        Args:
            lead_info: Dict com dados completos do lead
            classificacao: Dict retornado por classificar_gravidade()
            
        Returns:
            Dict com lista de 3 emails {tom, assunto, corpo, cta}
        """
        if not self.is_available:
            return self._emails_mock(lead_info, classificacao)
        
        capital = lead_info.get("capital_social", 0) or 0
        capital_formatado = f"{capital:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
        
        prompt = PROMPT_COLD_EMAILS.format(
            razao_social=lead_info.get("razao_social", "Empresa"),
            cnpj=lead_info.get("cnpj", "N/A"),
            resumo_problema=classificacao.get("resumo", "Pendência identificada em diário oficial"),
            urgencia=classificacao.get("urgencia", "MÉDIO"),
            tipo_problema=classificacao.get("tipo_problema", "regulatório"),
            nome_decisor=lead_info.get("socio_principal", "Prezado(a)"),
            capital_social=capital_formatado,
        )
        
        try:
            response = self._client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": "Você é um copywriter B2B brasileiro expert. Responda apenas em JSON."},
                    {"role": "user", "content": prompt}
                ],
                response_format={"type": "json_object"},
                temperature=0.7,
                max_tokens=2000,
            )
            
            content = response.choices[0].message.content
            resultado = json.loads(content)
            
            logger.info(f"IA gerou {len(resultado.get('emails', []))} cold emails para {lead_info.get('cnpj')}")
            return resultado
            
        except Exception as e:
            logger.error(f"Erro na geração de cold emails para {lead_info.get('cnpj')}: {e}")
            return self._emails_mock(lead_info, classificacao)
            
    def gerar_resposta_sdr(self, lead_info: Dict[str, Any], historico: List[Dict[str, str]], calendly_link: str = "") -> str:
        """Gera a próxima mensagem do SDR baseada no histórico do chat."""
        if not self.is_available:
            return "Olá! Sou um assistente do Garimpeiro. No momento, minha IA está offline. Como posso ajudar?"
            
        texto_historico = ""
        for msg in historico:
            remetente = "Lead" if msg["sender"] == "cliente" else "Você (SDR)"
            texto_historico += f"{remetente}: {msg['message']}\n"
            
        if not texto_historico:
            texto_historico = "(Nenhuma conversa ainda. Escreva a primeira mensagem de prospecção.)"
            
        if not calendly_link:
            calendly_link = "O representante entrará em contato para agendar."

        prompt = PROMPT_SDR_WHATSAPP.format(
            razao_social=lead_info.get("razao_social", "Empresa"),
            cnpj=lead_info.get("cnpj", "N/A"),
            resumo_problema=lead_info.get("ai_resumo", "Pendência ou evento de mercado"),
            historico=texto_historico,
            calendly_link=calendly_link
        )

        
        try:
            response = self._client.chat.completions.create(
                model="gpt-4o-mini", # Para chat rápido, o mini é melhor e mais barato
                messages=[
                    {"role": "system", "content": "Você é um SDR B2B conversando via WhatsApp."},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.7,
                max_tokens=250,
            )
            
            resposta = response.choices[0].message.content.strip()
            # Limpa aspas se a IA devolver "mensagem"
            if resposta.startswith('"') and resposta.endswith('"'):
                resposta = resposta[1:-1]
                
            return resposta
            
        except Exception as e:
            logger.error(f"Erro ao gerar resposta SDR para {lead_info.get('cnpj')}: {e}")
            return "Olá! Tentei te enviar uma mensagem agora, mas estou com uma instabilidade no sistema. Em breve um representante humano falará com você, tudo bem?"
    
    # ══════════════════════════════════════════════════════════════
    # MODO MOCK (quando a API não está configurada)
    # ══════════════════════════════════════════════════════════════
    
    def _classificacao_mock(self, texto: str, lead_info: Dict) -> Dict[str, Any]:
        """Classificação heurística simples baseada em palavras-chave (sem IA)."""
        texto_lower = (texto or "").lower()
        
        # Heurística por palavras-chave
        palavras_criticas = ["inidônea", "suspensa", "fraude", "irregularidade grave", "processo criminal"]
        palavras_medias = ["multa", "advertência", "prazo encerrado", "inadimplente", "processo administrativo"]
        palavras_leves = ["intimação", "notificação", "convocação", "citação"]
        
        urgencia = "BAIXO"
        tipo = "regulatório"
        
        for p in palavras_criticas:
            if p in texto_lower:
                urgencia = "CRÍTICO"
                tipo = "fiscal" if "fiscal" in texto_lower or "tribut" in texto_lower else "regulatório"
                break
        
        if urgencia == "BAIXO":
            for p in palavras_medias:
                if p in texto_lower:
                    urgencia = "MÉDIO"
                    if "multa" in texto_lower:
                        tipo = "fiscal"
                    elif "trabalhist" in texto_lower:
                        tipo = "trabalhista"
                    break
        
        if urgencia == "BAIXO":
            for p in palavras_leves:
                if p in texto_lower:
                    tipo = "licitatório" if "licit" in texto_lower else "regulatório"
                    break
        
        resumo = f"Empresa mencionada em diário oficial por questão {tipo}"
        
        return {
            "urgencia": urgencia,
            "tipo_problema": tipo,
            "resumo": resumo[:100],
            "impacto_estimado": "Análise detalhada requer IA (OPENAI_API_KEY não configurada)",
            "_modo": "mock"
        }
    
    def _emails_mock(self, lead_info: Dict, classificacao: Dict) -> Dict[str, Any]:
        """Gera cold emails template quando a IA não está disponível."""
        empresa = lead_info.get("razao_social", "sua empresa")
        decisor = lead_info.get("socio_principal", "Prezado(a)")
        problema = classificacao.get("resumo", "pendência identificada")
        
        return {
            "emails": [
                {
                    "tom": "FORMAL",
                    "assunto": f"Informação importante sobre {empresa[:30]}",
                    "corpo": (
                        f"{decisor},\n\n"
                        f"Identificamos através de fontes públicas que a empresa {empresa} "
                        f"foi mencionada recentemente em relação a: {problema}.\n\n"
                        f"Nossa equipe é especializada em ajudar empresas a resolver "
                        f"esse tipo de situação de forma rápida e segura.\n\n"
                        f"Atenciosamente,\nEquipe Garimpeiro"
                    ),
                    "cta": "Podemos agendar 15 minutos para entender melhor a situação?"
                },
                {
                    "tom": "CONSULTIVO",
                    "assunto": f"Vi algo sobre a {empresa[:30]} — posso ajudar?",
                    "corpo": (
                        f"Olá {decisor},\n\n"
                        f"Trabalho com consultoria para empresas e, durante uma análise rotineira "
                        f"de diários oficiais, notei uma menção à {empresa}.\n\n"
                        f"Sem querer ser invasivo, mas já tendo ajudado outras empresas em situações "
                        f"similares ({problema}), achei que valia a pena entrar em contato.\n\n"
                        f"Abraço,\nEquipe Garimpeiro"
                    ),
                    "cta": "Faz sentido trocarmos uma ideia rápida sobre isso?"
                },
                {
                    "tom": "URGENTE",
                    "assunto": f"Ação necessária — {empresa[:30]}",
                    "corpo": (
                        f"{decisor},\n\n"
                        f"Chamo sua atenção para uma situação que identificamos: {problema}.\n\n"
                        f"Dependendo do desdobramento, isso pode impactar diretamente as operações "
                        f"da {empresa}. Já ajudamos dezenas de empresas a resolver questões "
                        f"similares em tempo recorde.\n\n"
                        f"Respeitosamente,\nEquipe Garimpeiro"
                    ),
                    "cta": "Qual o melhor horário para uma ligação de 10 minutos esta semana?"
                }
            ],
            "_modo": "mock"
        }
