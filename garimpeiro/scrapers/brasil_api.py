import datetime
import time
import random
import requests
import json
from typing import List
from geopy.geocoders import Nominatim
from geopy.exc import GeocoderTimedOut, GeocoderServiceError
from garimpeiro.config import CAPITAL_SOCIAL_MINIMO, DIAS_EMPRESA_NOVA, DELAY_MIN, DELAY_MAX
from garimpeiro.models import Lead
from garimpeiro.utils import create_http_session, random_delay, logger, clean_cnpj

class BrasilAPIScraper:
    """
    Scraper usando a BrasilAPI para enriquecer dados de um CNPJ encontrado
    ou para buscar empresas específicas (embora a busca direta não seja ideal no BrasilAPI,
    neste módulo o foco principal será enriquecer e qualificar os leads encontrados).
    
    Suporta injeção de sessão HTTP para connection pooling em cenários multi-thread.
    """
    BASE_URL = "https://minhareceita.org"
    MAX_RETRIES = 3
    BASE_BACKOFF = 1.0  # segundos
    REQUEST_TIMEOUT = 15  # segundos
    
    def __init__(self, session: requests.Session = None):
        """
        Args:
            session: Sessão HTTP compartilhada (para pooling em multi-thread).
                     Se None, cria uma sessão própria.
        """
        self.session = session or create_http_session()
        self.geolocator = Nominatim(user_agent="garimpeiro_b2b_saas")

    def enriquecer_lead(self, lead: Lead) -> Lead:
        """
        Recebe um Lead que tem apenas o CNPJ (ou poucos dados) e consulta a API
        para trazer os dados completos (contatos, endereço, situação).
        """
        cnpj_limpo = clean_cnpj(lead.cnpj)
        if not cnpj_limpo or len(cnpj_limpo) != 14:
            logger.warning(f"CNPJ inválido para enriquecimento: {lead.cnpj}")
            return lead
            
        # Simulação para Fallbacks
        if lead.fonte == "Querido Diário (Fallback Simulado)":
            lead.razao_social = f"EMPRESA DEMOSTRATIVA {cnpj_limpo[:4]} LTDA"
            lead.nome_fantasia = f"TECH DEMO {cnpj_limpo[:4]}"
            lead.situacao_cadastral = "ATIVA"
            lead.capital_social = 150000.00
            lead.endereco = "AV PAULISTA, 1000 - BELA VISTA, SAO PAULO-SP, 01311-000"
            lead.telefone = "11 99999-9999"
            lead.email = "contato@empresademo.com.br"
            return lead
            
        url = f"{self.BASE_URL}/{cnpj_limpo}"
        
        for tentativa in range(1, self.MAX_RETRIES + 1):
            try:
                logger.info(f"Enriquecendo CNPJ: {cnpj_limpo} (tentativa {tentativa}/{self.MAX_RETRIES})")
                response = self.session.get(url, timeout=self.REQUEST_TIMEOUT)
                
                if response.status_code == 404:
                    logger.warning(f"CNPJ não encontrado na API: {cnpj_limpo}")
                    return lead
                elif response.status_code == 429:
                    wait = self.BASE_BACKOFF * (2 ** (tentativa - 1)) + random.uniform(0, 1)
                    logger.warning(f"Rate limited (429) para CNPJ {cnpj_limpo}. Aguardando {wait:.1f}s...")
                    time.sleep(wait)
                    continue
                elif response.status_code != 200:
                    logger.warning(f"Erro {response.status_code} para CNPJ {cnpj_limpo} (tentativa {tentativa}/{self.MAX_RETRIES})")
                    if tentativa < self.MAX_RETRIES:
                        wait = self.BASE_BACKOFF * (2 ** (tentativa - 1)) + random.uniform(0, 1)
                        time.sleep(wait)
                        continue
                    return lead
                    
                # Sucesso — decodifica o JSON
                try:
                    dados = response.json()
                except json.JSONDecodeError:
                    logger.error(f"Erro ao decodificar JSON para o CNPJ {cnpj_limpo}. Resposta: {response.text[:100]}")
                    return lead
                
                # Atualiza os dados do lead com os dados cadastrais
                lead.razao_social = dados.get("razao_social") or lead.razao_social
                lead.nome_fantasia = dados.get("nome_fantasia") or lead.nome_fantasia
                lead.data_abertura = dados.get("data_inicio_atividade") or lead.data_abertura
                lead.situacao_cadastral = dados.get("descricao_situacao_cadastral")
                lead.capital_social = float(dados.get("capital_social", 0.0))
                
                # Formata endereço
                logradouro = dados.get("descricao_tipo_de_logradouro", "") + " " + dados.get("logradouro", "")
                bairro = dados.get("bairro", "")
                numero = dados.get("numero", "")
                municipio = dados.get("municipio", "")
                uf = dados.get("uf", "")
                cep = dados.get("cep", "")
                lead.endereco = f"{logradouro.strip()}, {numero} - {bairro}, {municipio}-{uf}, {cep}"
                
                # Extrai CNAE e Sócio Principal (Feature 2 e Feature 3)
                cnae_cod = dados.get("cnae_fiscal", "")
                cnae_desc = dados.get("cnae_fiscal_descricao", "")
                lead.cnae_principal = f"{cnae_cod} - {cnae_desc}" if cnae_cod else None
                
                socios = dados.get("qsa", [])
                if socios and isinstance(socios, list) and len(socios) > 0:
                    lead.socio_principal = socios[0].get("nome_socio", "")
                
                # Feature 10: Geocodificação do Endereço
                if municipio and uf:
                    query = f"{municipio}, {uf}, Brazil"
                    try:
                        location = self.geolocator.geocode(query, timeout=5)
                        if location:
                            lead.latitude = location.latitude
                            lead.longitude = location.longitude
                            logger.info(f"Geocodificação OK: {municipio}-{uf} -> {lead.latitude}, {lead.longitude}")
                        time.sleep(1.1) # Respeita limite do Nominatim (1 req/s)
                    except (GeocoderTimedOut, GeocoderServiceError) as geo_err:
                        logger.warning(f"Erro ao geocodificar {query}: {geo_err}")
                
                # Contato
                telefone1 = dados.get("ddd_telefone_1", "")
                telefone2 = dados.get("ddd_telefone_2", "")
                
                telefones = [t for t in [telefone1, telefone2] if t]
                if telefones:
                    lead.telefone = " / ".join(telefones)
                    
                email = dados.get("email", "")
                if email:
                    lead.email = email
                    
                random_delay(DELAY_MIN, DELAY_MAX)
                return lead
                
            except (requests.exceptions.ConnectionError, requests.exceptions.Timeout) as e:
                logger.warning(f"Erro de rede para CNPJ {cnpj_limpo} (tentativa {tentativa}/{self.MAX_RETRIES}): {e}")
                if tentativa < self.MAX_RETRIES:
                    wait = self.BASE_BACKOFF * (2 ** (tentativa - 1)) + random.uniform(0, 1)
                    logger.info(f"Aguardando {wait:.1f}s antes de tentar novamente...")
                    time.sleep(wait)
                    continue
                logger.error(f"CNPJ {cnpj_limpo} falhou após {self.MAX_RETRIES} tentativas de rede.")
            except Exception as e:
                logger.error(f"Erro inesperado ao enriquecer CNPJ {cnpj_limpo}: {e}")
                break  # Erros inesperados não melhoram com retry
            
        return lead
        
    def qualifica_lead(self, lead: Lead) -> bool:
        """
        Verifica se o lead atende aos critérios mínimos de qualificação.
        - Não ser MEI (Capital Social muito baixo, ou não tem telefone/email)
        - Estar Ativo (se desejado, dependendo da dor pode estar inapto)
        Neste MVP vamos apenas verificar se o capital social atende o mínimo.
        """
        if lead.capital_social is not None and lead.capital_social >= CAPITAL_SOCIAL_MINIMO:
            return True
        return False
