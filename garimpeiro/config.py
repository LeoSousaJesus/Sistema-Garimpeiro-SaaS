import os
import json
from dotenv import load_dotenv

# Carrega variáveis de ambiente do arquivo .env, se existir
load_dotenv()

# --- CONFIGURAÇÕES GERAIS ---
# Diretório para salvar os exports
OUTPUT_DIR = "exports"

CONFIG_FILE = "garimpeiro_config.json"

def load_dynamic_config():
    if os.path.exists(CONFIG_FILE):
        try:
            with open(CONFIG_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return {}

_dyn_config = load_dynamic_config()

# --- MÓDULO 1: QUERIDO DIÁRIO ---
# Palavras-chave que indicam "dor" (problemas fiscais, legais, etc.)
PALAVRAS_CHAVE_DOR = _dyn_config.get("palavras_chave", [
    "intimação",
    "irregular",
    "advertência",
    "multa",
    "prazo encerrado",
    "suspensa",
    "inidônea",
    "processo administrativo",
    "inadimplente",
])

# Quantos dias para trás o robô deve buscar nos diários
DIAS_BUSCA_DIARIOS = 7

# --- MÓDULO 2: PORTAL DA TRANSPARÊNCIA ---
# Chave da API do Portal da Transparência (cadastre-se em portaldatransparencia.gov.br)
# O robô tentará ler do arquivo .env ou da variável de ambiente
TRANSPARENCIA_API_KEY = os.environ.get("TRANSPARENCIA_API_KEY", "")

# Quantos registros buscar no máximo na API de transparência por vez (Página)
TRANSPARENCIA_LIMIT_PER_PAGE = 50

# --- MÓDULO 3: BRASILAPI / FILTROS DE NOVAS EMPRESAS ---
# Capital social mínimo desejado para qualificar o lead (em Reais)
CAPITAL_SOCIAL_MINIMO = float(_dyn_config.get("capital_minimo", 50000.0))

# Quantos dias consideramos como "Nova Empresa"
DIAS_EMPRESA_NOVA = 30

# --- ANTI-BLOQUEIO (DELAYS EM SEGUNDOS) ---
# Delay mínimo e máximo entre requisições para evitar ser bloqueado
DELAY_MIN = 2
DELAY_MAX = 5

