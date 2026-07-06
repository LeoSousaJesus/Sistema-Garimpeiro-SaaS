"""
Garimpeiro SaaS — Lead Scoring Engine (Feature 2)

Algoritmo de qualificação preditiva que calcula um Score de 0 a 100 para cada lead,
baseado em múltiplos fatores com pesos configuráveis. Leads com Score > 80 são
marcados como "HOT LEAD" e podem disparar alertas automáticos.

Fatores de pontuação:
  1. Capital Social (25%) — Empresas com mais capital = mais potencial de faturamento
  2. Idade da Empresa (15%) — Empresas novas precisam de tudo; empresas em crise = urgência
  3. Severidade do Problema (30%) — Classificação da IA (CRÍTICO/MÉDIO/BAIXO)
  4. CNAE / Ramo de Atividade (15%) — Alguns setores convertem melhor
  5. Completude de Dados de Contato (15%) — Ter email/telefone/sócio facilita o outreach
"""

import json
import logging
from datetime import datetime, date
from dataclasses import dataclass, field, asdict
from typing import Optional, Dict, Any, List

logger = logging.getLogger("Garimpeiro")


# ══════════════════════════════════════════════════════════════
# CONFIGURAÇÃO DE PESOS (ajustáveis pelo administrador)
# ══════════════════════════════════════════════════════════════

@dataclass
class ScoringWeights:
    """Pesos configuráveis para cada fator do algoritmo de scoring.
    Devem somar 1.0 (100%)."""
    capital_social: float = 0.25
    idade_empresa: float = 0.15
    severidade_ia: float = 0.30
    cnae_premium: float = 0.15
    dados_contato: float = 0.15

    def total(self) -> float:
        return (self.capital_social + self.idade_empresa + 
                self.severidade_ia + self.cnae_premium + self.dados_contato)


# ══════════════════════════════════════════════════════════════
# CNAEs DE ALTO VALOR (setores que convertem melhor em B2B)
# ══════════════════════════════════════════════════════════════

# Tier 1: CNAEs premium (pontuação máxima)
CNAES_TIER_1 = {
    "6201-5": "Desenvolvimento de programas sob encomenda",
    "6202-3": "Desenvolvimento e licenciamento de programas customizáveis",
    "6203-1": "Desenvolvimento e licenciamento de programas não customizáveis",
    "6204-0": "Consultoria em TI",
    "6209-1": "Suporte técnico e manutenção de TI",
    "6920-6": "Atividades de contabilidade, auditoria e consultoria tributária",
    "6911-7": "Atividades jurídicas (escritórios de advocacia)",
    "7020-4": "Consultoria em gestão empresarial",
    "7111-1": "Serviços de arquitetura",
    "7112-0": "Serviços de engenharia",
    "4120-4": "Construção de edifícios",
    "4399-1": "Serviços especializados para construção",
    "4511-1": "Comércio de automóveis e caminhonetas",
    "4693-1": "Comércio atacadista de mercadorias em geral",
    "8630-5": "Atividade médica ambulatorial",
    "8650-0": "Atividades de profissionais da área de saúde",
    "4771-7": "Comércio varejista de produtos farmacêuticos",
}

# Tier 2: CNAEs de valor médio
CNAES_TIER_2 = {
    "4712-1": "Comércio varejista (supermercados)",
    "4721-1": "Padarias e confeitarias",
    "5611-2": "Restaurantes e serviços de alimentação",
    "8599-6": "Atividades de ensino não especificadas",
    "9311-5": "Gestão de instalações de esportes",
    "5510-8": "Hotéis e similares",
    "4930-2": "Transporte rodoviário de carga",
}


# ══════════════════════════════════════════════════════════════
# SCORING ENGINE
# ══════════════════════════════════════════════════════════════

class ScoringEngine:
    """Motor de pontuação de leads com algoritmo multifatorial.
    
    Uso:
        engine = ScoringEngine()
        resultado = engine.calcular_score(lead_dict, classificacao_ia)
        # resultado = {"score": 85, "is_hot_lead": True, "breakdown": {...}}
    """
    
    HOT_LEAD_THRESHOLD = 80
    
    def __init__(self, weights: Optional[ScoringWeights] = None):
        self.weights = weights or ScoringWeights()
        if abs(self.weights.total() - 1.0) > 0.01:
            logger.warning(f"Pesos de scoring somam {self.weights.total():.2f}, esperado 1.0")
    
    def calcular_score(self, lead: Dict[str, Any], 
                       classificacao_ia: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """Calcula o score completo de um lead.
        
        Args:
            lead: Dict com dados do lead (cnpj, capital_social, data_abertura, etc.)
            classificacao_ia: Dict opcional com {"urgencia": "CRÍTICO|MÉDIO|BAIXO", ...}
            
        Returns:
            Dict com score final, flag hot_lead, e breakdown detalhado.
        """
        breakdown = {}
        
        # ── Fator 1: Capital Social (0-100 normalizado) ──
        score_capital = self._pontuar_capital_social(lead.get("capital_social"))
        breakdown["capital_social"] = {
            "valor_bruto": lead.get("capital_social", 0),
            "pontuacao_normalizada": score_capital,
            "peso": self.weights.capital_social,
            "contribuicao": round(score_capital * self.weights.capital_social, 2)
        }
        
        # ── Fator 2: Idade da Empresa (0-100 normalizado) ──
        score_idade = self._pontuar_idade_empresa(lead.get("data_abertura"))
        breakdown["idade_empresa"] = {
            "data_abertura": lead.get("data_abertura"),
            "pontuacao_normalizada": score_idade,
            "peso": self.weights.idade_empresa,
            "contribuicao": round(score_idade * self.weights.idade_empresa, 2)
        }
        
        # ── Fator 3: Severidade IA (0-100 normalizado) ──
        score_severidade = self._pontuar_severidade(classificacao_ia)
        breakdown["severidade_ia"] = {
            "urgencia": classificacao_ia.get("urgencia", "N/A") if classificacao_ia else "SEM_IA",
            "pontuacao_normalizada": score_severidade,
            "peso": self.weights.severidade_ia,
            "contribuicao": round(score_severidade * self.weights.severidade_ia, 2)
        }
        
        # ── Fator 4: CNAE Premium (0-100 normalizado) ──
        score_cnae = self._pontuar_cnae(lead.get("cnae_principal", ""))
        breakdown["cnae_premium"] = {
            "cnae": lead.get("cnae_principal", "N/A"),
            "pontuacao_normalizada": score_cnae,
            "peso": self.weights.cnae_premium,
            "contribuicao": round(score_cnae * self.weights.cnae_premium, 2)
        }
        
        # ── Fator 5: Completude de Dados de Contato (0-100 normalizado) ──
        score_contato = self._pontuar_dados_contato(lead)
        breakdown["dados_contato"] = {
            "tem_email": bool(lead.get("email")),
            "tem_telefone": bool(lead.get("telefone")),
            "tem_socio": bool(lead.get("socio_principal")),
            "pontuacao_normalizada": score_contato,
            "peso": self.weights.dados_contato,
            "contribuicao": round(score_contato * self.weights.dados_contato, 2)
        }
        
        # ── Score Final ──
        score_final = round(
            score_capital * self.weights.capital_social +
            score_idade * self.weights.idade_empresa +
            score_severidade * self.weights.severidade_ia +
            score_cnae * self.weights.cnae_premium +
            score_contato * self.weights.dados_contato
        )
        
        score_final = max(0, min(100, score_final))  # Clamp 0-100
        is_hot = score_final >= self.HOT_LEAD_THRESHOLD
        
        resultado = {
            "score": score_final,
            "is_hot_lead": is_hot,
            "threshold": self.HOT_LEAD_THRESHOLD,
            "breakdown": breakdown,
            "label": self._score_label(score_final),
        }
        
        if is_hot:
            logger.info(f"🔥 HOT LEAD detectado! CNPJ: {lead.get('cnpj')} — Score: {score_final}")
        
        return resultado
    
    # ── Funções de pontuação individual ──
    
    def _pontuar_capital_social(self, capital: Optional[float]) -> int:
        """Pontua capital social de 0 a 100."""
        if capital is None or capital <= 0:
            return 0
        if capital >= 5_000_000:
            return 100
        elif capital >= 1_000_000:
            return 90
        elif capital >= 500_000:
            return 75
        elif capital >= 200_000:
            return 60
        elif capital >= 100_000:
            return 45
        elif capital >= 50_000:
            return 30
        elif capital >= 10_000:
            return 15
        else:
            return 5
    
    def _pontuar_idade_empresa(self, data_abertura: Optional[str]) -> int:
        """Pontua idade da empresa de 0 a 100.
        Empresas muito novas (< 90 dias) ou com 1-3 anos ganham mais pontos
        pois estão em fase de contratação de serviços."""
        if not data_abertura:
            return 30  # Valor neutro se não tem a informação
        
        try:
            if isinstance(data_abertura, str):
                # Tenta múltiplos formatos
                for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%Y-%m-%dT%H:%M:%S"):
                    try:
                        dt = datetime.strptime(data_abertura, fmt).date()
                        break
                    except ValueError:
                        continue
                else:
                    return 30
            else:
                dt = data_abertura
            
            idade_dias = (date.today() - dt).days
            
            if idade_dias <= 30:
                return 100  # Recém-aberta: precisa de contabilidade, software, tudo
            elif idade_dias <= 90:
                return 90
            elif idade_dias <= 365:
                return 80   # Primeiro ano: ainda estruturando
            elif idade_dias <= 1095:  # 3 anos
                return 65   # Fase de crescimento
            elif idade_dias <= 1825:  # 5 anos
                return 50   # Empresa estabilizada
            elif idade_dias <= 3650:  # 10 anos
                return 40
            else:
                return 30   # Empresa madura (menor propensão a trocar fornecedor)
                
        except Exception:
            return 30
    
    def _pontuar_severidade(self, classificacao_ia: Optional[Dict]) -> int:
        """Pontua severidade do problema detectado pela IA (0 a 100)."""
        if not classificacao_ia:
            return 50  # Valor neutro quando IA não rodou
        
        urgencia = classificacao_ia.get("urgencia", "BAIXO").upper()
        
        mapa = {
            "CRÍTICO": 100,
            "CRITICO": 100,
            "ALTO": 85,
            "MÉDIO": 60,
            "MEDIO": 60,
            "BAIXO": 30,
        }
        return mapa.get(urgencia, 50)
    
    def _pontuar_cnae(self, cnae: str) -> int:
        """Pontua CNAE baseado nos tiers de valor (0 a 100)."""
        if not cnae:
            return 30  # Neutro
        
        # Verifica Tier 1 (premium)
        for codigo in CNAES_TIER_1:
            if codigo in cnae:
                return 100
        
        # Verifica Tier 2 (bom)
        for codigo in CNAES_TIER_2:
            if codigo in cnae:
                return 65
        
        # CNAE genérico
        return 35
    
    def _pontuar_dados_contato(self, lead: Dict) -> int:
        """Pontua completude dos dados de contato (0 a 100)."""
        score = 0
        
        # Email da empresa (peso maior)
        if lead.get("email"):
            email = str(lead["email"]).strip()
            if email and "@" in email:
                score += 35
        
        # Telefone
        if lead.get("telefone"):
            tel = str(lead["telefone"]).strip()
            if tel and len(tel) >= 8:
                score += 25
        
        # Nome do sócio / decisor
        if lead.get("socio_principal") or lead.get("razao_social"):
            score += 20
        
        # Endereço completo
        if lead.get("endereco"):
            end = str(lead["endereco"]).strip()
            if end and len(end) > 10:
                score += 10
        
        # Situação cadastral ativa (bonus)
        situacao = str(lead.get("situacao_cadastral", "")).upper()
        if "ATIVA" in situacao:
            score += 10
        
        return min(score, 100)
    
    def _score_label(self, score: int) -> str:
        """Retorna um rótulo humano para o score."""
        if score >= 90:
            return "EXCEPCIONAL"
        elif score >= 80:
            return "HOT LEAD 🔥"
        elif score >= 65:
            return "PROMISSOR"
        elif score >= 45:
            return "MODERADO"
        elif score >= 25:
            return "FRIO"
        else:
            return "DESCARTÁVEL"
    
    def recalcular_em_lote(self, leads: List[Dict], 
                           classificacoes: Optional[Dict[str, Dict]] = None) -> List[Dict]:
        """Recalcula o score de vários leads de uma vez.
        
        Args:
            leads: Lista de dicts de leads
            classificacoes: Dict mapeando CNPJ -> classificacao_ia
            
        Returns:
            Lista de dicts com {cnpj, score, is_hot_lead, ...}
        """
        resultados = []
        classificacoes = classificacoes or {}
        
        for lead in leads:
            cnpj = lead.get("cnpj", "")
            classificacao = classificacoes.get(cnpj)
            resultado = self.calcular_score(lead, classificacao)
            resultado["cnpj"] = cnpj
            resultados.append(resultado)
        
        # Ordena por score decrescente
        resultados.sort(key=lambda x: x["score"], reverse=True)
        
        hot_count = sum(1 for r in resultados if r["is_hot_lead"])
        logger.info(f"Scoring em lote: {len(resultados)} leads processados, {hot_count} HOT LEADs detectados")
        
        return resultados
