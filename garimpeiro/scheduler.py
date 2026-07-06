import logging
import threading
import subprocess
import sys
from apscheduler.schedulers.background import BackgroundScheduler
import garimpeiro.db
from garimpeiro.services.scoring_engine import ScoringEngine
from garimpeiro.services.ai_engine import AIEngine
from garimpeiro.services.alert_router import AlertRouter
import json

logger = logging.getLogger("Garimpeiro")

scheduler = BackgroundScheduler()

# Variáveis para controle do robô (evitar dupla execução)
_garimpo_lock = threading.Lock()
_garimpo_running = False

def get_garimpo_status():
    with _garimpo_lock:
        return _garimpo_running

def rodar_garimpeiro_job():
    """Tarefa principal que invoca o robô (main.py) em background."""
    global _garimpo_running
    with _garimpo_lock:
        if _garimpo_running:
            logger.info("Garimpeiro já está em execução. Ignorando nova chamada.")
            return
        _garimpo_running = True
        
    logger.info("Iniciando execução do Garimpeiro Autônomo em background para todos os tenants...")
    try:
        db = garimpeiro.db.DatabaseManager()
        tenants = db.obter_todos_tenants_ativos()
        db.close()
        
        if not tenants:
            logger.info("Nenhum tenant com configuração encontrada.")
            
        for tenant_id in tenants:
            logger.info(f"Rodando garimpo para tenant_id={tenant_id}")
            proc = subprocess.run(
                [sys.executable, "main.py", str(tenant_id)],
                capture_output=True, text=True, timeout=900
            )
            logger.info(f"Garimpeiro tenant={tenant_id} finalizou com código {proc.returncode}")
    except Exception as e:
        logger.error(f"Erro ao rodar garimpeiro em background: {e}")
    finally:
        with _garimpo_lock:
            _garimpo_running = False

def processar_novos_leads_job():
    """Tarefa que busca leads recém-adicionados, gera o score, emails IA e envia alertas."""
    logger.info("Executando background task de processamento de novos leads...")
    try:
        db_manager = garimpeiro.db.DatabaseManager()
        # Busca apenas leads cujo score_label está vazio, pois são os novos
        result = db_manager.buscar_leads_paginados(limite=50, offset=0)
        leads = result.get("leads", [])
        
        scoring_engine = ScoringEngine()
        alert_router = AlertRouter()
        ai_engine = AIEngine()
        
        for lead in leads:
            # Pula os que já foram processados
            if lead.get("score") is not None and lead.get("score") > 0:
                continue
                
            cnpj = lead["cnpj"]
            logger.info(f"Processando novo lead: {cnpj}")
            
            # Se a IA estiver disponível, tenta gerar as análises em background
            if ai_engine.is_available:
                try:
                    texto = lead.get("gatilho_encontrado", "")
                    classificacao = ai_engine.classificar_gravidade(texto, lead)
                    db_manager.atualizar_classificacao_ia(
                        cnpj, classificacao.get("urgencia", "BAIXO"),
                        classificacao.get("tipo_problema", "outro"),
                        classificacao.get("resumo", "")
                    )
                    lead["ai_urgencia"] = classificacao.get("urgencia", "BAIXO")
                    lead["ai_tipo_problema"] = classificacao.get("tipo_problema", "outro")
                    lead["ai_resumo"] = classificacao.get("resumo", "")
                    
                    emails = ai_engine.gerar_cold_emails(lead, classificacao)
                    db_manager.salvar_emails_ia(cnpj, json.dumps(emails, ensure_ascii=False))
                except Exception as e:
                    logger.error(f"Erro ao processar IA do lead {cnpj}: {e}")
            
            # Agora calcula o score final e verifica se é HOT LEAD
            classificacao_ia = None
            if lead.get("ai_urgencia"):
                classificacao_ia = {
                    "urgencia": lead["ai_urgencia"],
                    "tipo_problema": lead.get("ai_tipo_problema", ""),
                    "resumo": lead.get("ai_resumo", "")
                }
            
            resultado = scoring_engine.calcular_score(lead, classificacao_ia)
            
            db_manager.atualizar_score(
                cnpj, resultado["score"], resultado["is_hot_lead"],
                resultado["label"], json.dumps(resultado["breakdown"], ensure_ascii=False)
            )
            
            # Se é HOT LEAD, dispara os webhooks e telegram em background
            if resultado["is_hot_lead"]:
                try:
                    alert_router.disparar_alerta_hot_lead(lead, resultado)
                except Exception as e:
                    logger.error(f"Erro ao disparar alertas para {cnpj}: {e}")
                    
                # Inicia prospecção ativa no WhatsApp (SDR IA)
                try:
                    telefone = lead.get("telefone")
                    if telefone:
                        from garimpeiro.services.whatsapp import enviar_mensagem_whatsapp
                        msg_inicial = ai_engine.gerar_resposta_sdr(lead, [])
                        if msg_inicial:
                            enviou = enviar_mensagem_whatsapp(telefone, msg_inicial)
                            if enviou:
                                tenant_id = lead.get("tenant_id", 1)
                                db_manager.atualizar_telefone_whatsapp(cnpj, telefone, tenant_id)
                                db_manager.salvar_mensagem_chat(cnpj, "ia", msg_inicial, tenant_id)
                                with db_manager._get_connection() as conn:
                                    conn.execute("UPDATE leads SET pipeline_stage = 'Em Conversa', cadence_step = 1, last_contact_date = CURRENT_TIMESTAMP WHERE cnpj = ?", (cnpj,))
                                    conn.commit()
                except Exception as e:
                    logger.error(f"Erro no disparo de WhatsApp SDR para {cnpj}: {e}")
                    
        logger.info("Processamento de novos leads finalizado.")
    except Exception as e:
        logger.error(f"Erro global no processamento de leads: {e}")

def rodar_cadencia_whatsapp():
    """
    Roda diariamente para verificar leads que precisam de follow-up (Drip Campaign).
    - Dia 3 (cadence_step 1)
    - Dia 5 (cadence_step 2)
    """
    if _garimpo_lock.locked():
        return
    with _garimpo_lock:
        db_manager = DatabaseManager()
        try:
            with db_manager._get_connection() as conn:
                conn.row_factory = sqlite3.Row
                cursor = conn.cursor()
                
                # Buscar leads para follow-up Dia 3
                cursor.execute("""
                    SELECT * FROM leads 
                    WHERE replied_to_ai = 0 AND cadence_step = 1 AND pipeline_stage = 'Em Conversa'
                    AND last_contact_date <= datetime('now', '-3 days')
                """)
                leads_dia3 = cursor.fetchall()
                
                for lead in leads_dia3:
                    cnpj = lead["cnpj"]
                    telefone = lead["telefone_whatsapp"] or lead["telefone"]
                    tenant_id = lead["tenant_id"]
                    if telefone:
                        from garimpeiro.services.whatsapp import enviar_mensagem_whatsapp
                        from garimpeiro.services.ai_engine import AI_Engine
                        ai_engine = AI_Engine(tenant_id=tenant_id)
                        
                        # Pegar histórico
                        historico = db_manager.buscar_historico_chat(cnpj, tenant_id)
                        
                        msg = ai_engine.gerar_resposta_sdr(dict(lead), historico)
                        if msg and enviar_mensagem_whatsapp(telefone, msg):
                            db_manager.salvar_mensagem_chat(cnpj, "ia", msg, tenant_id)
                            cursor.execute("UPDATE leads SET cadence_step = 2, last_contact_date = CURRENT_TIMESTAMP WHERE cnpj = ?", (cnpj,))
                
                # Buscar leads para follow-up Dia 5 (Breakup)
                cursor.execute("""
                    SELECT * FROM leads 
                    WHERE replied_to_ai = 0 AND cadence_step = 2 AND pipeline_stage = 'Em Conversa'
                    AND last_contact_date <= datetime('now', '-2 days')
                """)
                leads_dia5 = cursor.fetchall()
                
                for lead in leads_dia5:
                    cnpj = lead["cnpj"]
                    telefone = lead["telefone_whatsapp"] or lead["telefone"]
                    tenant_id = lead["tenant_id"]
                    if telefone:
                        from garimpeiro.services.whatsapp import enviar_mensagem_whatsapp
                        from garimpeiro.services.ai_engine import AI_Engine
                        ai_engine = AI_Engine(tenant_id=tenant_id)
                        
                        # Pegar histórico
                        historico = db_manager.buscar_historico_chat(cnpj, tenant_id)
                        
                        msg = ai_engine.gerar_resposta_sdr(dict(lead), historico)
                        if msg and enviar_mensagem_whatsapp(telefone, msg):
                            db_manager.salvar_mensagem_chat(cnpj, "ia", msg, tenant_id)
                            cursor.execute("UPDATE leads SET cadence_step = 3, last_contact_date = CURRENT_TIMESTAMP WHERE cnpj = ?", (cnpj,))
                conn.commit()
        except Exception as e:
            logger.error(f"Erro ao rodar cadência WhatsApp: {e}")

def start_scheduler():
    """Inicia o agendador e registra as tarefas recorrentes."""
    if not scheduler.running:
        # Registra a execução diária do robô (ex: 08:00 da manhã)
        scheduler.add_job(rodar_garimpeiro_job, 'cron', hour=8, minute=0, id='garimpo_diario_8h', replace_existing=True)
        
        # Registra a cadência diária do WhatsApp
        scheduler.add_job(rodar_cadencia_whatsapp, 'cron', hour=9, minute=30, id='cadencia_whatsapp_9h30', replace_existing=True)
        
        # Registra o processamento a cada 30 minutos
        scheduler.add_job(processar_novos_leads_job, 'interval', minutes=30, id='processa_leads', replace_existing=True)
        
        scheduler.start()
        logger.info("APScheduler iniciado. Tarefas em background ativadas.")
