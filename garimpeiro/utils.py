import time
import random
import logging
import os
from logging.handlers import RotatingFileHandler
from typing import Optional, Dict, Any
from urllib3.util.retry import Retry
import requests
from requests.adapters import HTTPAdapter

# Garante que o diretório de logs exista
os.makedirs("logs", exist_ok=True)

# Configuração de Logging Básico e Rotativo
logger = logging.getLogger("Garimpeiro")
logger.setLevel(logging.INFO)

# Evita duplicar handlers se o módulo for recarregado
if not logger.handlers:
    # Handler para Console
    console_handler = logging.StreamHandler()
    console_handler.setLevel(logging.INFO)
    console_format = logging.Formatter('%(asctime)s - [%(levelname)s] - %(message)s', datefmt='%H:%M:%S')
    console_handler.setFormatter(console_format)
    
    # Handler para Arquivo Rotativo (máx 5MB por arquivo, mantém 3 backups)
    file_handler = RotatingFileHandler('logs/garimpeiro.log', maxBytes=5*1024*1024, backupCount=3, encoding='utf-8')
    file_handler.setLevel(logging.INFO)
    file_format = logging.Formatter('%(asctime)s - [%(levelname)s] - %(name)s - %(message)s')
    file_handler.setFormatter(file_format)
    
    logger.addHandler(console_handler)
    logger.addHandler(file_handler)

# Pool de User-Agents para evitar bloqueios simples baseados em cabeçalho
USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
]

def random_delay(min_seconds: float = 1.0, max_seconds: float = 3.0):
    """Aguarda um tempo aleatório para simular comportamento humano."""
    delay = random.uniform(min_seconds, max_seconds)
    time.sleep(delay)

def create_http_session(retries: int = 3, backoff_factor: float = 0.5) -> requests.Session:
    """
    Cria uma sessão HTTP com retry automático e backoff exponencial.
    """
    session = requests.Session()
    session.headers.update({"User-Agent": random.choice(USER_AGENTS)})
    
    retry_strategy = Retry(
        total=retries,
        status_forcelist=[429, 500, 502, 503, 504],
        allowed_methods=["HEAD", "GET", "OPTIONS"],
        backoff_factor=backoff_factor,
    )
    
    adapter = HTTPAdapter(max_retries=retry_strategy)
    session.mount("http://", adapter)
    session.mount("https://", adapter)
    
    return session

def clean_cnpj(cnpj: str) -> str:
    """Remove caracteres não numéricos de um CNPJ."""
    if not cnpj:
        return ""
    return ''.join(filter(str.isdigit, str(cnpj)))
