import sqlite3
import json
import os
from typing import List, Optional, Dict, Any
from garimpeiro.models import Lead
from garimpeiro.utils import logger

DB_PATH = "garimpeiro.db"

class DatabaseManager:
    """Gerencia a conexão e operações no banco de dados SQLite."""
    
    def __init__(self):
        self._criar_tabelas()
        self._migrar_schema()
        
    def _get_connection(self):
        """Retorna uma nova conexão de banco de dados com row_factory."""
        conn = sqlite3.connect(DB_PATH, timeout=20.0)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA synchronous=NORMAL;")
        return conn
        
    def _criar_tabelas(self):
        with self._get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT UNIQUE,
                    password_hash TEXT,
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                    is_pro INTEGER DEFAULT 0,
                    subscription_expires_at TEXT,
                    tenant_id INTEGER,
                    role TEXT DEFAULT 'admin'
                )
            ''')
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS tenant_configs (
                    tenant_id INTEGER PRIMARY KEY,
                    config_json TEXT,
                    FOREIGN KEY(tenant_id) REFERENCES users(id)
                )
            ''')
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS leads (
                    cnpj TEXT PRIMARY KEY,
                    razao_social TEXT,
                    nome_fantasia TEXT,
                    data_abertura TEXT,
                    data_evento TEXT,
                    tipo_oportunidade TEXT,
                    gatilho_encontrado TEXT,
                    email TEXT,
                    telefone TEXT,
                    telefone_whatsapp TEXT,
                    endereco TEXT,
                    capital_social REAL,
                    situacao_cadastral TEXT,
                    cnae_principal TEXT,
                    socio_principal TEXT,
                    
                    status_qualificacao TEXT DEFAULT 'pendente',
                    score INTEGER DEFAULT 0,
                    is_hot_lead INTEGER DEFAULT 0,
                    score_label TEXT,
                    score_breakdown_json TEXT,
                    
                    ai_urgencia TEXT,
                    ai_tipo_problema TEXT,
                    ai_resumo TEXT,
                    ai_emails_json TEXT,
                    
                    pipeline_stage TEXT DEFAULT 'garimpado',
                    latitude REAL,
                    longitude REAL,
                    cadence_step INTEGER DEFAULT 0,
                    last_contact_date DATETIME,
                    replied_to_ai INTEGER DEFAULT 0
                )
            ''')
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS chat_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    tenant_id INTEGER,
                    cnpj TEXT,
                    sender TEXT, 
                    message TEXT,
                    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY(tenant_id) REFERENCES users(id),
                    FOREIGN KEY(cnpj) REFERENCES leads(cnpj)
                )
            ''')
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS stripe_events (
                    event_id TEXT PRIMARY KEY,
                    processed_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            ''')
            conn.commit()

    def _migrar_schema(self):
        """Adiciona colunas novas em bancos de dados existentes (migração segura)."""
        novas_colunas_leads = {
            'status_qualificacao': "TEXT DEFAULT 'pendente'",
            # Feature 2: Lead Scoring
            'score': 'INTEGER DEFAULT 0',
            'is_hot_lead': 'BOOLEAN DEFAULT 0',
            'score_breakdown_json': 'TEXT',
            'score_label': 'TEXT',
            # Feature 1: IA Generativa
            'ai_urgencia': 'TEXT',
            'ai_tipo_problema': 'TEXT',
            'ai_resumo': 'TEXT',
            'ai_emails_json': 'TEXT',
            # Feature 3: Kanban Geográfico
            'pipeline_stage': "TEXT DEFAULT 'garimpado'",
            'latitude': "REAL",
            'longitude': "REAL",
            'tenant_id': 'INTEGER DEFAULT 1',
            'telefone_whatsapp': 'TEXT',
            'cadence_step': 'INTEGER DEFAULT 0',
            'last_contact_date': 'DATETIME',
            'replied_to_ai': 'INTEGER DEFAULT 0'
        }
        novas_colunas_users = {
            'is_pro': 'INTEGER DEFAULT 0',
            'subscription_expires_at': 'TEXT',
            'tenant_id': 'INTEGER',
            'role': "TEXT DEFAULT 'admin'"
        }
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                
                # Migrar Leads
                cursor.execute("PRAGMA table_info(leads)")
                colunas_existentes = {col[1] for col in cursor.fetchall()}
                for coluna, tipo in novas_colunas_leads.items():
                    if coluna not in colunas_existentes:
                        try:
                            cursor.execute(f"ALTER TABLE leads ADD COLUMN {coluna} {tipo}")
                            logger.info(f"Migração: coluna '{coluna}' adicionada a leads.")
                        except sqlite3.Error as e:
                            pass
                            
                # Migrar Users
                cursor.execute("PRAGMA table_info(users)")
                colunas_users = {col[1] for col in cursor.fetchall()}
                for coluna, tipo in novas_colunas_users.items():
                    if coluna not in colunas_users:
                        try:
                            cursor.execute(f"ALTER TABLE users ADD COLUMN {coluna} {tipo}")
                            logger.info(f"Migração: coluna '{coluna}' adicionada a users.")
                        except sqlite3.Error as e:
                            pass
                            
                conn.commit()
        except sqlite3.Error as e:
            logger.error(f"Erro na migração do schema: {e}")

    def salvar_lead_bruto(self, lead: Lead):
        """Salva um lead recém encontrado, se o CNPJ não existir no banco."""
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute('''
                    INSERT OR IGNORE INTO leads (
                        cnpj, data_evento, tipo_oportunidade, gatilho_encontrado, fonte, url_fonte, enriquecido, tenant_id
                    ) VALUES (?, ?, ?, ?, ?, ?, 0, ?)
                ''', (
                    lead.cnpj, lead.data_evento, lead.tipo_oportunidade, 
                    lead.gatilho_encontrado, lead.fonte, lead.url_fonte, lead.tenant_id
                ))
                conn.commit()
        except sqlite3.Error as e:
            logger.error(f"Erro ao salvar lead bruto no BD (CNPJ {lead.cnpj}): {e}")
        except Exception as e:
            logger.error(f"Erro inesperado ao salvar lead bruto no BD (CNPJ {lead.cnpj}): {e}")

    def atualizar_status_assinatura(self, tenant_id: int, is_pro: int):
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute("UPDATE users SET is_pro = ? WHERE id = ?", (is_pro, tenant_id))
                conn.commit()
                logger.info(f"Status de assinatura atualizado para {is_pro} (Tenant {tenant_id})")
        except sqlite3.Error as e:
            logger.error(f"Erro ao atualizar status de assinatura: {e}")

    def atualizar_lead_enriquecido(self, lead: Lead):
        """Atualiza um lead com os dados completos da BrasilAPI."""
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute('''
                    UPDATE leads SET 
                        razao_social = ?, nome_fantasia = ?, data_abertura = ?,
                        email = ?, telefone = ?, endereco = ?, capital_social = ?,
                        situacao_cadastral = ?, cnae_principal = ?, socio_principal = ?,
                        latitude = ?, longitude = ?, enriquecido = 1
                    WHERE cnpj = ? AND tenant_id = ?
                ''', (
                    lead.razao_social, lead.nome_fantasia, lead.data_abertura,
                    lead.email, lead.telefone, lead.endereco, lead.capital_social,
                    lead.situacao_cadastral, lead.cnae_principal, lead.socio_principal,
                    lead.latitude, lead.longitude, lead.cnpj, lead.tenant_id
                ))
                conn.commit()
        except sqlite3.Error as e:
            logger.error(f"Erro de banco de dados ao atualizar lead enriquecido (CNPJ {lead.cnpj}): {e}")
        except Exception as e:
            logger.error(f"Erro inesperado ao atualizar lead enriquecido no BD (CNPJ {lead.cnpj}): {e}")

    def marcar_lead_qualificado(self, cnpj: str, tenant_id: int = 1):
        """Marca lead como qualificado após passar pelo filtro comercial."""
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute(
                    "UPDATE leads SET status_qualificacao = 'qualificado' WHERE cnpj = ? AND tenant_id = ?",
                    (cnpj, tenant_id)
                )
                conn.commit()
        except sqlite3.Error as e:
            logger.error(f"Erro ao marcar lead qualificado (CNPJ {cnpj}): {e}")

    def marcar_lead_descartado(self, cnpj: str, motivo: str, tenant_id: int = 1):
        """Marca lead como descartado com o motivo (ex: 'descartado_capital')."""
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute('''
                    UPDATE leads SET status_qualificacao = ?, enriquecido = 1
                    WHERE cnpj = ? AND tenant_id = ?
                ''', (motivo, cnpj, tenant_id))
                conn.commit()
        except sqlite3.Error as e:
            logger.error(f"Erro ao marcar lead descartado (CNPJ {cnpj}): {e}")

    def buscar_cnpjs_pendentes(self, tenant_id: int = 1) -> List[Lead]:
        """Busca todos os leads que ainda não foram enriquecidos."""
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute("SELECT * FROM leads WHERE enriquecido = 0 AND tenant_id = ?", (tenant_id,))
                rows = cursor.fetchall()
                
                leads = []
                for row in rows:
                    dict_row = dict(row)
                    leads.append(Lead(**dict_row))
                return leads
        except Exception as e:
            logger.error(f"Erro ao buscar CNPJs pendentes: {e}")
            return []
            
    def buscar_todos_enriquecidos(self, tenant_id: int = 1) -> List[Lead]:
        """Busca todos os leads que já passaram pelo enriquecimento (para exportação)."""
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute("SELECT * FROM leads WHERE enriquecido = 1 AND status_qualificacao = 'qualificado' AND tenant_id = ?", (tenant_id,))
                rows = cursor.fetchall()
                
                leads = []
                for row in rows:
                    dict_row = dict(row)
                    leads.append(Lead(**dict_row))
                return leads
        except Exception as e:
            logger.error(f"Erro ao buscar leads enriquecidos: {e}")
            return []

    def obter_estatisticas(self, tenant_id: int = 1):
        """Retorna estatísticas consolidadas para o dashboard."""
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute("SELECT COUNT(*) FROM leads WHERE tenant_id = ?", (tenant_id,))
                total = cursor.fetchone()[0]

                cursor.execute("SELECT COUNT(*) FROM leads WHERE enriquecido = 0 AND tenant_id = ?", (tenant_id,))
                pendentes = cursor.fetchone()[0]

                cursor.execute("SELECT COUNT(*) FROM leads WHERE status_qualificacao = 'qualificado' AND tenant_id = ?", (tenant_id,))
                qualificados = cursor.fetchone()[0]

                cursor.execute("SELECT COUNT(*) FROM leads WHERE status_qualificacao LIKE 'descartado%' AND tenant_id = ?", (tenant_id,))
                descartados = cursor.fetchone()[0]

                return {
                    "total": total,
                    "pendentes": pendentes,
                    "qualificados": qualificados,
                    "descartados": descartados,
                }
        except Exception as e:
            logger.error(f"Erro ao obter estatísticas: {e}")
            return {"total": 0, "pendentes": 0, "qualificados": 0, "descartados": 0}

    def buscar_leads_paginados(self, limite: int = 50, offset: int = 0, 
                                status_filtro: str = None, busca_texto: str = None, tenant_id: int = 1) -> dict:
        """Busca leads com paginação, filtro de status e busca por texto.
        Retorna dict com 'leads' (lista de dicts) e 'total' (contagem total para paginação)."""
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                
                # Construir query dinâmica
                where_clauses = ["tenant_id = ?"]
                params = [tenant_id]
                
                if status_filtro and status_filtro != 'todos':
                    if status_filtro == 'descartado':
                        where_clauses.append("status_qualificacao LIKE 'descartado%'")
                    else:
                        where_clauses.append("status_qualificacao = ?")
                        params.append(status_filtro)
                
                if busca_texto:
                    where_clauses.append("(razao_social LIKE ? OR cnpj LIKE ? OR nome_fantasia LIKE ?)")
                    termo = f"%{busca_texto}%"
                    termo_cnpj = f"%{busca_texto.replace('.', '').replace('/', '').replace('-', '')}%"
                    params.extend([termo, termo_cnpj, termo])
                
                where_sql = ""
                if where_clauses:
                    where_sql = "WHERE " + " AND ".join(where_clauses)
                
                # Contar total
                cursor.execute(f"SELECT COUNT(*) FROM leads {where_sql}", params)
                total = cursor.fetchone()[0]
                
                # Buscar página
                cursor.execute(
                    f"SELECT * FROM leads {where_sql} ORDER BY rowid DESC LIMIT ? OFFSET ?",
                    params + [limite, offset]
                )
                rows = cursor.fetchall()
                leads = [dict(row) for row in rows]
                
                return {"leads": leads, "total": total}
        except Exception as e:
            logger.error(f"Erro ao buscar leads paginados: {e}")
            return {"leads": [], "total": 0}

    def buscar_lead_por_cnpj(self, cnpj: str, tenant_id: int = 1) -> dict:
        """Busca um lead específico pelo CNPJ."""
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute("SELECT * FROM leads WHERE cnpj = ? AND tenant_id = ?", (cnpj, tenant_id))
                row = cursor.fetchone()
                if row:
                    return dict(row)
                return None
        except Exception as e:
            logger.error(f"Erro ao buscar lead por CNPJ {cnpj}: {e}")
            return None

    def atualizar_status(self, cnpj: str, novo_status: str, tenant_id: int = 1) -> bool:
        """Atualiza o status de qualificação de um lead. Retorna True se atualizou."""
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute(
                    "UPDATE leads SET status_qualificacao = ? WHERE cnpj = ? AND tenant_id = ?",
                    (novo_status, cnpj, tenant_id)
                )
                conn.commit()
                return cursor.rowcount > 0
        except Exception as e:
            logger.error(f"Erro ao atualizar status do lead {cnpj}: {e}")
            return False

    # ══════════════════════════════════════════════════════════════
    # FEATURE 2: LEAD SCORING
    # ══════════════════════════════════════════════════════════════

    def atualizar_score(self, cnpj: str, score: int, is_hot_lead: bool,
                        score_label: str, breakdown_json: str, tenant_id: int = 1) -> bool:
        """Salva o score calculado e a flag de HOT LEAD."""
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute('''
                    UPDATE leads SET 
                        score = ?, is_hot_lead = ?, score_label = ?,
                        score_breakdown_json = ?
                    WHERE cnpj = ? AND tenant_id = ?
                ''', (score, 1 if is_hot_lead else 0, score_label, breakdown_json, cnpj, tenant_id))
                conn.commit()
                return cursor.rowcount > 0
        except Exception as e:
            logger.error(f"Erro ao atualizar score do lead {cnpj}: {e}")
            return False

    # ══════════════════════════════════════════════════════════════
    # FEATURE 1: IA GENERATIVA
    # ══════════════════════════════════════════════════════════════

    def atualizar_classificacao_ia(self, cnpj: str, urgencia: str,
                                    tipo_problema: str, resumo: str, tenant_id: int = 1) -> bool:
        """Salva a classificação da IA para um lead."""
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute('''
                    UPDATE leads SET 
                        ai_urgencia = ?, ai_tipo_problema = ?, ai_resumo = ?
                    WHERE cnpj = ? AND tenant_id = ?
                ''', (urgencia, tipo_problema, resumo, cnpj, tenant_id))
                conn.commit()
                return cursor.rowcount > 0
        except Exception as e:
            logger.error(f"Erro ao salvar classificação IA do lead {cnpj}: {e}")
            return False

    def salvar_emails_ia(self, cnpj: str, emails_json: str, tenant_id: int = 1) -> bool:
        """Salva os cold emails gerados pela IA."""
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute(
                    "UPDATE leads SET ai_emails_json = ? WHERE cnpj = ? AND tenant_id = ?",
                    (emails_json, cnpj, tenant_id)
                )
                conn.commit()
                return cursor.rowcount > 0
        except Exception as e:
            logger.error(f"Erro ao salvar emails IA do lead {cnpj}: {e}")
            return False

    # ══════════════════════════════════════════════════════════════
    # FEATURE 8: KANBAN PIPELINE
    # ══════════════════════════════════════════════════════════════

    PIPELINE_STAGES = [
        'garimpado', 'enriquecido', 'contato_feito',
        'reuniao_agendada', 'proposta_enviada', 'fechado', 'perdido'
    ]

    def atualizar_pipeline_stage(self, cnpj: str, novo_stage: str, tenant_id: int = 1) -> bool:
        """Atualiza o estágio do lead no pipeline Kanban."""
        if novo_stage not in self.PIPELINE_STAGES:
            logger.error(f"Pipeline stage inválido: {novo_stage}")
            return False
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute(
                    "UPDATE leads SET pipeline_stage = ? WHERE cnpj = ? AND tenant_id = ?",
                    (novo_stage, cnpj, tenant_id)
                )
                conn.commit()
                return cursor.rowcount > 0
        except Exception as e:
            logger.error(f"Erro ao atualizar pipeline do lead {cnpj}: {e}")
            return False

    def buscar_leads_por_pipeline(self, tenant_id: int = 1) -> Dict[str, list]:
        """Retorna leads agrupados por estágio do pipeline para o Kanban."""
        resultado = {stage: [] for stage in self.PIPELINE_STAGES}
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute(
                    "SELECT * FROM leads WHERE enriquecido = 1 AND tenant_id = ? ORDER BY score DESC",
                    (tenant_id,)
                )
                rows = cursor.fetchall()
                for row in rows:
                    lead = dict(row)
                    stage = lead.get('pipeline_stage') or 'garimpado'
                    if stage in resultado:
                        resultado[stage].append(lead)
                    else:
                        resultado['garimpado'].append(lead)
        except Exception as e:
            logger.error(f"Erro ao buscar leads por pipeline: {e}")
        return resultado

    # ══════════════════════════════════════════════════════════════
    # FEATURE 10: GEOLOCALIZAÇÃO
    # ══════════════════════════════════════════════════════════════

    def atualizar_geolocalizacao(self, cnpj: str, latitude: float, longitude: float, tenant_id: int = 1) -> bool:
        """Salva coordenadas geográficas do lead."""
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute(
                    "UPDATE leads SET latitude = ?, longitude = ? WHERE cnpj = ? AND tenant_id = ?",
                    (latitude, longitude, cnpj, tenant_id)
                )
                conn.commit()
                return cursor.rowcount > 0
        except Exception as e:
            logger.error(f"Erro ao salvar geolocalização do lead {cnpj}: {e}")
            return False

    def buscar_leads_para_mapa(self, cnae_filtro: str = None,
                                tipo_dor: str = None, tenant_id: int = 1) -> List[dict]:
        """Retorna leads com lat/lng para o mapa de calor."""
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                where = ["latitude IS NOT NULL", "longitude IS NOT NULL", "tenant_id = ?"]
                params = [tenant_id]
                
                if cnae_filtro:
                    where.append("cnae_principal LIKE ?")
                    params.append(f"%{cnae_filtro}%")
                if tipo_dor:
                    where.append("ai_tipo_problema = ?")
                    params.append(tipo_dor)
                
                where_sql = " AND ".join(where)
                cursor.execute(
                    f"SELECT cnpj, razao_social, latitude, longitude, score, "
                    f"ai_tipo_problema, cnae_principal, capital_social "
                    f"FROM leads WHERE {where_sql}",
                    params
                )
                return [dict(row) for row in cursor.fetchall()]
        except Exception as e:
            logger.error(f"Erro ao buscar leads para mapa: {e}")
            return []

    # ══════════════════════════════════════════════════════════════
    # FRENTE 5: GESTÃO DE USUÁRIOS (MULTI-TENANT)
    # ══════════════════════════════════════════════════════════════

    def criar_usuario(self, username: str, password_hash: str) -> Optional[int]:
        """Cria um novo usuário e retorna seu ID (tenant_id)."""
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute(
                    "INSERT INTO users (username, password_hash) VALUES (?, ?)",
                    (username, password_hash)
                )
                conn.commit()
                return cursor.lastrowid
        except sqlite3.IntegrityError:
            logger.error(f"Usuário {username} já existe.")
            return None
        except Exception as e:
            logger.error(f"Erro ao criar usuário {username}: {e}")
            return None

    def obter_usuario_por_username(self, username: str) -> Optional[dict]:
        """Busca usuário pelo nome de usuário."""
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute("SELECT * FROM users WHERE username = ?", (username,))
                row = cursor.fetchone()
                return dict(row) if row else None
        except Exception as e:
            logger.error(f"Erro ao buscar usuário {username}: {e}")
            return None

    # ══════════════════════════════════════════════════════════════
    # FRENTE 6: WHATSAPP AUTÔNOMO E CHAT
    # ══════════════════════════════════════════════════════════════
    
    def atualizar_telefone_whatsapp(self, cnpj: str, telefone_wpp: str, tenant_id: int = 1) -> bool:
        try:
            # Garante formato apenas numérico para busca
            tel_limpo = "".join(filter(str.isdigit, telefone_wpp))
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute(
                    "UPDATE leads SET telefone_whatsapp = ? WHERE cnpj = ? AND tenant_id = ?",
                    (tel_limpo, cnpj, tenant_id)
                )
                conn.commit()
                return cursor.rowcount > 0
        except Exception as e:
            logger.error(f"Erro ao atualizar telefone whatsapp {cnpj}: {e}")
            return False

    def buscar_lead_por_whatsapp(self, telefone_wpp: str) -> Optional[dict]:
        """Busca um lead globalmente pelo número de whatsapp."""
        try:
            tel_limpo = "".join(filter(str.isdigit, telefone_wpp))
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute("SELECT cnpj, tenant_id FROM leads WHERE telefone_whatsapp = ? OR telefone_whatsapp LIKE ?", (tel_limpo, f"%{tel_limpo}%"))
                row = cursor.fetchone()
                return {"cnpj": row[0], "tenant_id": row[1]} if row else None
        except Exception as e:
            logger.error(f"Erro ao buscar lead por wpp {telefone_wpp}: {e}")
            return None

    def salvar_mensagem_chat(self, cnpj: str, sender: str, message: str, tenant_id: int = 1) -> bool:
        """Salva uma mensagem no histórico do chat (sender = 'ia' ou 'cliente')."""
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute(
                    "INSERT INTO chat_history (tenant_id, cnpj, sender, message) VALUES (?, ?, ?, ?)",
                    (tenant_id, cnpj, sender, message)
                )
                conn.commit()
                return True
        except Exception as e:
            logger.error(f"Erro ao salvar mensagem no chat para {cnpj}: {e}")
            return False
            
    def buscar_historico_chat(self, cnpj: str, tenant_id: int = 1) -> List[dict]:
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute(
                    "SELECT sender, message, timestamp FROM chat_history WHERE cnpj = ? AND tenant_id = ? ORDER BY timestamp ASC",
                    (cnpj, tenant_id)
                )
                return [{"sender": r["sender"], "message": r["message"], "timestamp": r["timestamp"]} for r in cursor.fetchall()]
        except Exception as e:
            logger.error(f"Erro ao buscar historico de chat para {cnpj}: {e}")
            return []

    # ══════════════════════════════════════════════════════════════
    # GERENCIAMENTO DE CONFIGS MULTI-TENANT
    # ══════════════════════════════════════════════════════════════
    
    def salvar_config(self, tenant_id: int, config_dict: dict) -> bool:
        """Salva a configuração (JSON) específica de um tenant."""
        try:
            config_json = json.dumps(config_dict, ensure_ascii=False)
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute('''
                    INSERT INTO tenant_configs (tenant_id, config_json) 
                    VALUES (?, ?) 
                    ON CONFLICT(tenant_id) DO UPDATE SET config_json = excluded.config_json
                ''', (tenant_id, config_json))
                conn.commit()
                return True
        except Exception as e:
            logger.error(f"Erro ao salvar config para tenant {tenant_id}: {e}")
            return False
            
    def obter_config(self, tenant_id: int) -> dict:
        """Obtém a configuração de um tenant. Retorna um dict vazio se não existir."""
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute('SELECT config_json FROM tenant_configs WHERE tenant_id = ?', (tenant_id,))
                row = cursor.fetchone()
                if row and row["config_json"]:
                    return json.loads(row["config_json"])
                return {}
        except Exception as e:
            logger.error(f"Erro ao buscar config do tenant {tenant_id}: {e}")
            return {}

    def obter_todos_tenants_ativos(self) -> List[int]:
        """Retorna uma lista de IDs de todos os tenants que possuem configuração salva."""
        try:
            with self._get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute('SELECT tenant_id FROM tenant_configs')
                return [r["tenant_id"] for r in cursor.fetchall()]
        except Exception as e:
            logger.error(f"Erro ao buscar todos os tenants: {e}")
            return []

    def close(self):
        """Método de compatibilidade. Não faz nada, pois as conexões são transientes."""
        pass
