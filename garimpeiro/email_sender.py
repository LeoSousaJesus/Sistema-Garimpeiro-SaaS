import os
import json
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from garimpeiro.utils import logger
from garimpeiro.models import Lead

def carregar_config_smtp():
    config_file = "garimpeiro_config.json"
    if os.path.exists(config_file):
        try:
            with open(config_file, "r", encoding="utf-8") as f:
                config = json.load(f)
                return {
                    "host": config.get("smtp_host", "smtp.gmail.com"),
                    "port": int(config.get("smtp_port", 587)),
                    "user": config.get("smtp_user"),
                    "pass": config.get("smtp_password")
                }
        except Exception:
            pass
    return None

def enviar_email_autonomo(lead: Lead):
    """Envia um e-mail de prospecção simples via SMTP quando o lead é qualificado."""
    # Garante que temos o e-mail do lead
    if not lead.email:
        logger.warning(f"Lead {lead.cnpj} não possui e-mail registrado. E-mail não enviado.")
        return False
        
    smtp_config = carregar_config_smtp()
    
    if not smtp_config or not smtp_config.get("user") or not smtp_config.get("pass"):
        logger.warning("Credenciais SMTP não configuradas. Acesse o Dashboard para configurar o envio de e-mails.")
        return False
        
    destinatario = lead.email
    empresa = lead.razao_social or lead.nome_fantasia or "sua empresa"
    
    assunto = f"Oportunidade Estratégica para {empresa}"
    
    corpo_mensagem = f"""Olá,

Analisamos o perfil da {empresa} (CNPJ: {lead.cnpj}) e identificamos uma grande oportunidade de melhoria e crescimento para o seu negócio através da nossa tecnologia.

Sabemos que o mercado exige cada vez mais precisão e agilidade, e é exatamente nisso que podemos ajudar. 

Gostaríamos de agendar uma breve conversa de 15 minutos para mostrar como estamos resolvendo esse desafio para empresas do seu porte.
    
Qual seria o melhor dia e horário na próxima semana para falarmos?

Atenciosamente,
Sistema Dominus
"""

    msg = MIMEMultipart()
    msg['From'] = smtp_config["user"]
    msg['To'] = destinatario
    msg['Subject'] = assunto
    
    msg.attach(MIMEText(corpo_mensagem, 'plain', 'utf-8'))
    
    try:
        server = smtplib.SMTP(smtp_config["host"], smtp_config["port"])
        server.starttls()
        server.login(smtp_config["user"], smtp_config["pass"])
        server.send_message(msg)
        server.quit()
        logger.info(f"E-mail de prospecção enviado com sucesso para {destinatario} (CNPJ: {lead.cnpj})")
        return True
    except Exception as e:
        logger.error(f"Falha ao enviar e-mail autônomo para {destinatario} (CNPJ: {lead.cnpj}): {e}")
        return False
