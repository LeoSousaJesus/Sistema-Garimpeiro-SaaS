import pytest
from garimpeiro.services.scoring_engine import ScoringEngine

def test_calculo_score_capital_alto():
    engine = ScoringEngine()
    lead = {
        "cnpj": "111",
        "capital_social": 10000000.0, # 10 milhões
        "cnae_principal": "6201-5/00 - Desenvolvimento de Software", # Tier 1
        "email": "contato@empresa.com"
    }
    resultado = engine.calcular_score(lead, {"urgencia": "CRÍTICO"})
    
    assert resultado["score"] >= 80
    assert resultado["is_hot_lead"] is True
    assert resultado["label"] in ["HOT LEAD 🔥", "EXCEPCIONAL"]

def test_calculo_score_capital_baixo():
    engine = ScoringEngine()
    lead = {
        "cnpj": "222",
        "capital_social": 1000.0,
        "cnae_principal": "0000-0 - N/A",
    }
    resultado = engine.calcular_score(lead, {"urgencia": "BAIXO"})
    
    assert resultado["score"] < 50
    assert resultado["is_hot_lead"] is False
