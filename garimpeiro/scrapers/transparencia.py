import datetime
import requests
import json
from typing import List
from garimpeiro.config import TRANSPARENCIA_API_KEY, TRANSPARENCIA_LIMIT_PER_PAGE, DELAY_MIN, DELAY_MAX
from garimpeiro.models import Lead
from garimpeiro.utils import create_http_session, random_delay, logger, clean_cnpj

class TransparenciaScraper:
    """
    Scraper para a API do Portal da Transparência do Governo Federal.
    Busca ativamente no CEIS (Cadastro de Empresas Inidôneas e Suspensas)
    e CNEP (Cadastro Nacional de Empresas Punidas).
    """
    BASE_URL = "https://api.portaldatransparencia.gov.br/api-de-dados"
    REQUEST_TIMEOUT = 15  # segundos
    
    def __init__(self):
        self.session = create_http_session()
        # A chave de API deve ser enviada no header 'chave-api-dados'
        if TRANSPARENCIA_API_KEY:
            self.session.headers.update({"chave-api-dados": TRANSPARENCIA_API_KEY})
        else:
            logger.warning("TRANSPARENCIA_API_KEY não configurada. Consultas ao Portal da Transparência falharão.")

    def _consultar_endpoint(self, endpoint: str, data_inicio: str, data_fim: str, tipo_oportunidade: str) -> List[Lead]:
        """Consulta genérica para endpoints da Transparência que seguem o mesmo padrão."""
        leads = []
        
        if not TRANSPARENCIA_API_KEY:
            return leads

        logger.info(f"Consultando Portal da Transparência - {endpoint} ({data_inicio} a {data_fim})")
        
        params = {
            "dataInicial": data_inicio.replace("-", ""),
            "dataFinal": data_fim.replace("-", ""),
        }
        
        try:
            data_ini_br = datetime.datetime.strptime(data_inicio, "%Y-%m-%d").strftime("%d/%m/%Y")
            data_fim_br = datetime.datetime.strptime(data_fim, "%Y-%m-%d").strftime("%d/%m/%Y")
            
            params["dataInicialSanção"] = data_ini_br
            params["dataFinalSanção"] = data_fim_br
            
            url = f"{self.BASE_URL}/{endpoint}"
            
            pagina = 1
            while True:
                params["pagina"] = pagina
                params["quantidade"] = TRANSPARENCIA_LIMIT_PER_PAGE
                response = self.session.get(url, params=params, timeout=self.REQUEST_TIMEOUT)
                
                if response.status_code == 401:
                    logger.error("Chave da API do Portal da Transparência inválida ou ausente.")
                    break
                elif response.status_code != 200:
                    logger.warning(f"Erro na API Transparência ({endpoint}): {response.status_code}")
                    break
                    
                try:
                    dados = response.json()
                except json.JSONDecodeError:
                    logger.error(f"Erro ao decodificar JSON da Transparência. Resposta: {response.text[:100]}")
                    break
                
                if not isinstance(dados, list):
                    logger.warning(f"Resposta inesperada da API {endpoint}: não é uma lista")
                    break
                    
                if not dados:
                    logger.info(f"Fim dos dados na página {pagina} para {endpoint}.")
                    break
                    
                logger.info(f"Encontrados {len(dados)} registros em {endpoint} (Página {pagina}).")
                
                for item in dados:
                    sancionado = item.get("sancionado", {})
                    cnpj = sancionado.get("cpfCnpjFormatado", "")
                    
                    if len(clean_cnpj(cnpj)) != 14:
                        continue
                        
                    sancao = item.get("sancao", {})
                    
                    lead = Lead(
                        cnpj=clean_cnpj(cnpj),
                        razao_social=sancionado.get("nome"),
                        nome_fantasia=sancionado.get("nomeFantasia"),
                        data_evento=item.get("dataInicioSancao"),
                        tipo_oportunidade=tipo_oportunidade,
                        gatilho_encontrado=f"Órgão: {item.get('orgaoProcessante', {}).get('nome', 'N/A')} - Tipo: {sancao.get('nomeSancao', 'N/A')}",
                        fonte=f"Portal Transparência ({endpoint.upper()})",
                        url_fonte="http://portaldatransparencia.gov.br"
                    )
                    leads.append(lead)
                    
                pagina += 1
                random_delay(DELAY_MIN, DELAY_MAX)
            
        except requests.exceptions.Timeout:
            logger.error(f"Timeout ao buscar {endpoint} na Transparência.")
        except requests.exceptions.RequestException as e:
            logger.error(f"Erro de rede ao buscar {endpoint} na Transparência: {e}")
        except Exception as e:
            logger.error(f"Exceção inesperada ao buscar {endpoint} na Transparência: {e}")
            
        return leads

    def buscar_oportunidades(self) -> List[Lead]:
        """Busca oportunidades em todos os endpoints configurados (CEIS e CNEP)."""
        leads = []
        
        # Pega as sanções dos últimos 30 dias para pegar empresas que acabaram de sofrer a penalidade
        data_fim = datetime.date.today()
        data_inicio = data_fim - datetime.timedelta(days=30)
        
        str_inicio = data_inicio.isoformat()
        str_fim = data_fim.isoformat()
        
        # Busca CEIS
        leads.extend(self._consultar_endpoint("ceis", str_inicio, str_fim, "Sanção CEIS - Inidônea/Suspensa"))
        
        # Busca CNEP
        leads.extend(self._consultar_endpoint("cnep", str_inicio, str_fim, "Sanção CNEP - Empresa Punida"))
        
        logger.info(f"Total de Leads encontrados no Portal da Transparência: {len(leads)}")
        return leads
