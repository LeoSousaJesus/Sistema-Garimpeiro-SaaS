import requests
import logging

logger = logging.getLogger("Garimpeiro")

WHATSAPP_API_URL = "http://localhost:3001/api/whatsapp/send"

def enviar_mensagem_whatsapp(tenant_id: int, telefone: str, mensagem: str) -> bool:
    """
    Envia uma mensagem de WhatsApp através do Bridge (Node.js/whatsapp-web.js).
    telefone: formato 5511999999999@c.us
    """
    if not telefone.endswith("@c.us"):
        # Limpa o telefone
        telefone = "".join(filter(str.isdigit, telefone))
        if not telefone.startswith("55"):
            telefone = "55" + telefone
        telefone = f"{telefone}@c.us"
        
    try:
        response = requests.post(WHATSAPP_API_URL, json={
            "tenant_id": tenant_id,
            "to": telefone,
            "message": mensagem
        }, timeout=10)
        
        if response.status_code == 200:
            return True
        else:
            logger.error(f"Erro no Bridge do WhatsApp: {response.text}")
            return False
    except Exception as e:
        logger.error(f"Falha ao conectar no Bridge do WhatsApp: {e}")
        return False
