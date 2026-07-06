import pytest
from garimpeiro.db import DatabaseManager
from garimpeiro.models import Lead
from datetime import datetime

@pytest.fixture
def temp_db():
    db = DatabaseManager()
    yield db
    # Cleanup: remove o lead de teste via DatabaseManager
    with db._get_connection() as conn:
        conn.execute("DELETE FROM leads WHERE cnpj = '00000000000191'")

def test_inserir_e_buscar_lead(temp_db):
    lead_test = Lead(
        cnpj="00000000000191",
        data_evento=datetime.now().isoformat(),
        tipo_oportunidade="TESTE",
        gatilho_encontrado="teste de gravidade",
        fonte="Teste QA",
        url_fonte="http://teste"
    )
    temp_db.salvar_lead_bruto(lead_test)
    
    # Buscar
    leads = temp_db.buscar_cnpjs_pendentes()
    cnpjs = [l.cnpj for l in leads]
    assert "00000000000191" in cnpjs
    
    # Marcar como descartado para sair dos pendentes
    temp_db.marcar_lead_descartado("00000000000191", "teste_limpeza")
    leads_after = temp_db.buscar_cnpjs_pendentes()
    cnpjs_after = [l.cnpj for l in leads_after]
    assert "00000000000191" not in cnpjs_after
