from pydantic import BaseModel, field_validator
from typing import Optional, Dict, Any
import re

class User(BaseModel):
    """
    Representa um usuário (inquilino/tenant) do sistema SaaS.
    """
    id: Optional[int] = None
    username: str
    password_hash: str
    created_at: Optional[str] = None

class Lead(BaseModel):
    """
    Representa uma oportunidade de negócio (Lead) garimpada pelo robô.
    Usando Pydantic para validação robusta.
    """
    cnpj: str
    tenant_id: int = 1
    razao_social: Optional[str] = None
    nome_fantasia: Optional[str] = None
    data_abertura: Optional[str] = None
    data_evento: Optional[str] = None
    tipo_oportunidade: str = "Desconhecido"
    gatilho_encontrado: str = ""
    
    # Informações de contato
    email: Optional[str] = None
    telefone: Optional[str] = None
    endereco: Optional[str] = None
    
    # Fonte
    fonte: str = ""
    url_fonte: Optional[str] = None

    # Informações adicionais
    capital_social: Optional[float] = 0.0
    situacao_cadastral: Optional[str] = None
    cnae_principal: Optional[str] = None
    socio_principal: Optional[str] = None
    
    # Feature 10: Geo
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    
    # Feature 8: Kanban
    pipeline_stage: Optional[str] = "garimpado"
    score: Optional[int] = 0
    is_hot_lead: Optional[bool] = False
    
    # Status de processamento interno
    enriquecido: bool = False

    @field_validator('cnpj', mode='before')
    @classmethod
    def limpar_cnpj(cls, v: str) -> str:
        """Limpa o CNPJ mantendo apenas números."""
        if not v:
            return ""
        numeros = ''.join(filter(str.isdigit, str(v)))
        return numeros

    def to_dict(self) -> Dict[str, Any]:
        """Converte o objeto Lead para um dicionário para exportação."""
        return self.model_dump(exclude={'enriquecido'}) # Retorna dict padrão do pydantic sem campos internos
