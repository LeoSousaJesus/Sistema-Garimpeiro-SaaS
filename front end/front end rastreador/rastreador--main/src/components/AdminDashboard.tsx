import { motion, AnimatePresence } from 'motion/react';
import { useState, useEffect, useCallback } from 'react';
import { Search, CheckCircle2, XCircle, MessageCircle, RefreshCw, ChevronLeft, ChevronRight, Shield, TrendingUp, Users, AlertTriangle, Loader2, Settings, Flame, Brain, Sparkles, Mail, X, Copy, Target, Smartphone } from 'lucide-react';
import { NumberTicker } from './NumberTicker';
import { KanbanBoard } from './KanbanBoard';
import { HeatMap } from './HeatMap';
import { AnalyticsCharts } from './AnalyticsCharts';
import { SystemLogs } from './SystemLogs';
import { LoginModal } from './LoginModal';
import { toast } from 'sonner';

import { authFetch, API_BASE } from '../lib/api';

type Lead = {
  cnpj: string;
  razao_social: string | null;
  nome_fantasia: string | null;
  telefone: string | null;
  email: string | null;
  gatilho_encontrado: string;
  status_qualificacao: string;
  capital_social: number | null;
  fonte: string;
  situacao_cadastral: string | null;
  // Feature 2: Scoring
  score: number | null;
  is_hot_lead: boolean | null;
  score_label: string | null;
  // Feature 1: IA
  ai_urgencia: string | null;
  ai_tipo_problema: string | null;
  ai_resumo: string | null;
  // Feature 8: Pipeline
  pipeline_stage: string | null;
};

type Stats = {
  total: number;
  qualificados: number;
  descartados: number;
  pendentes: number;
};

type AIEmail = {
  tom: string;
  assunto: string;
  corpo: string;
  cta: string;
};

export function AdminDashboard() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('dominus_token'));
  const [leads, setLeads] = useState<Lead[]>([]);
  const [stats, setStats] = useState<Stats>({ total: 0, qualificados: 0, descartados: 0, pendentes: 0 });
  const [totalLeads, setTotalLeads] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('todos');
  const [pagina, setPagina] = useState(0);
  const [garimpoRunning, setGarimpoRunning] = useState(false);
  const [startingGarimpo, setStartingGarimpo] = useState(false);
  const [activeTab, setActiveTab] = useState<'lista'|'kanban'|'mapa'|'analytics'|'config'|'logs'|'perfil'|'leads'>('analytics');
  const [isPro, setIsPro] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [configKeywords, setConfigKeywords] = useState('');
  const [configCapital, setConfigCapital] = useState(50000);
  const [configOpenaiKey, setConfigOpenaiKey] = useState('');
  const [configWebhookUrl, setConfigWebhookUrl] = useState('');
  const [configTelegramToken, setConfigTelegramToken] = useState('');
  const [configTelegramChatId, setConfigTelegramChatId] = useState('');
  const [configSmtpHost, setConfigSmtpHost] = useState('smtp.gmail.com');
  const [configSmtpPort, setConfigSmtpPort] = useState(587);
  const [configSmtpUser, setConfigSmtpUser] = useState('');
  const [configSmtpPassword, setConfigSmtpPassword] = useState('');
  const [configCalendly, setConfigCalendly] = useState('');
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiModalCnpj, setAiModalCnpj] = useState('');
  const [aiEmails, setAiEmails] = useState<AIEmail[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [hotLeadCount, setHotLeadCount] = useState(0);
  const [showQRModal, setShowQRModal] = useState(false);
  const [whatsappQR, setWhatsappQR] = useState('');
  const [isQRFetching, setIsQRFetching] = useState(false);
  const LIMITE = 20;

  const fetchConfig = useCallback(async () => {
    try {
      const res = await authFetch(`${API_BASE}/api/config`);
      const data = await res.json();
      setConfigKeywords(data.palavras_chave?.join(', ') || '');
      setConfigCapital(data.capital_minimo || 50000);
      setConfigOpenaiKey(data.openai_api_key || '');
      setConfigWebhookUrl(data.webhook_url || '');
      setConfigTelegramToken(data.telegram_bot_token || '');
      setConfigTelegramChatId(data.telegram_chat_id || '');
      setConfigSmtpHost(data.smtp_host || 'smtp.gmail.com');
      setConfigSmtpPort(data.smtp_port || 587);
      setConfigSmtpUser(data.smtp_user || '');
      setConfigSmtpPassword(data.smtp_password || '');
      setConfigCalendly(data.calendly_link || '');
      
      // Onboarding verification
      if (!data.palavras_chave || data.palavras_chave.length === 0) {
        setShowWelcomeModal(true);
      }
    } catch(e) {}
  }, []);

  const verifyProStatus = useCallback(async () => {
    try {
      const res = await authFetch(`${API_BASE}/api/auth/verify`);
      const data = await res.json();
      setIsPro(data.is_pro);
    } catch(e) {}
  }, []);

  useEffect(() => {
    if (token) {
      fetchConfig();
      verifyProStatus();
    }
  }, [fetchConfig, verifyProStatus, token]);

  // Fetch stats
  const fetchStats = useCallback(async () => {
    try {
      const res = await authFetch(`${API_BASE}/api/stats`);
      if (!res.ok) {
        if (res.status === 401) setToken(null);
        return;
      }
      const data = await res.json();
      setStats(data);
      // Count hot leads from current page
      const leadsRes = await authFetch(`${API_BASE}/api/leads?limite=999&offset=0`);
      const leadsData = await leadsRes.json();
      const hots = (leadsData.leads || []).filter((l: Lead) => l.is_hot_lead).length;
      if (hots > hotLeadCount && !statsLoading) {
         toast.success(`🔥 ${hots - hotLeadCount} novo(s) HOT LEAD(s) detectado(s)!`);
      }
      setHotLeadCount(hots);
    } catch (e) { /* silently fail */ }
    finally { setStatsLoading(false); }
  }, []);

  // Fetch leads
  const fetchLeads = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        limite: String(LIMITE),
        offset: String(pagina * LIMITE),
      });
      if (filtroStatus !== 'todos') params.append('status', filtroStatus);
      if (busca) params.append('busca', busca);

      const res = await authFetch(`${API_BASE}/api/leads?${params}`);
      if (!res.ok) {
        if (res.status === 401) setToken(null);
        return;
      }
      const data = await res.json();
      setLeads(data.leads || []);
      setTotalLeads(data.total || 0);
    } catch (e) { /* silently fail */ }
    finally { setLoading(false); }
  }, [pagina, filtroStatus, busca]);

  // Fetch garimpo status
  const fetchGarimpoStatus = useCallback(async () => {
    try {
      const res = await authFetch(`${API_BASE}/api/garimpo/status`);
      if (!res.ok) {
        if (res.status === 401) setToken(null);
        return;
      }
      const data = await res.json();
      setGarimpoRunning(data.running);
    } catch (e) { /* silently fail */ }
  }, []);

  // Initial load + polling every 10s
  useEffect(() => {
    fetchStats();
    fetchLeads();
    fetchGarimpoStatus();
    const interval = setInterval(() => {
      fetchStats();
      fetchLeads();
      fetchGarimpoStatus();
    }, 10000);
    return () => clearInterval(interval);
  }, [fetchStats, fetchLeads, fetchGarimpoStatus]);

  // Refetch when filters change
  useEffect(() => { fetchLeads(); }, [pagina, filtroStatus, busca, fetchLeads]);

  // Actions
  const handleUpdateStatus = async (cnpj: string, newStatus: string) => {
    try {
      await authFetch(`${API_BASE}/api/leads/${cnpj}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      fetchLeads();
      fetchStats();
    } catch (e) { /* silently fail */ }
  };

  const handleWhatsApp = (telefone: string | null, razao_social: string | null) => {
    handleProFeature(() => {
      const numero = telefone ? telefone.replace(/\D/g, '') : '';
      const msg = encodeURIComponent(
        `Olá! Somos especialistas em resolver pendências corporativas. ` +
        `Identificamos uma oportunidade para ${razao_social || 'sua empresa'}. ` +
        `Podemos conversar?`
      );
      if (numero) {
        window.open(`https://wa.me/55${numero}?text=${msg}`, '_blank');
      } else {
        alert('Telefone não disponível para este lead.');
      }
    });
  };

  const handleGenerateAIEmails = async (cnpj: string) => {
    handleProFeature(async () => {
      setAiModalCnpj(cnpj);
      setAiModalOpen(true);
      setAiLoading(true);
      setAiEmails([]);
      try {
        const res = await authFetch(`${API_BASE}/api/leads/${cnpj}/ai-emails`, { method: 'POST' });
        const data = await res.json();
        const emails = data.emails?.emails || data.emails || [];
        setAiEmails(Array.isArray(emails) ? emails : []);
      } catch (e) {
        setAiEmails([]);
      }
      setAiLoading(false);
    });
  };

  const handleCopyEmail = (index: number, email: AIEmail) => {
    const text = `Assunto: ${email.assunto}\n\n${email.corpo}\n\n${email.cta}`;
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const handleStartGarimpo = async () => {
    if (!isPro && totalLeads >= 10) {
      setShowUpgradeModal(true);
      return;
    }
    setStartingGarimpo(true);
    try {
      await authFetch(`${API_BASE}/api/garimpo/start`, { method: 'POST' });
      setGarimpoRunning(true);
    } catch (e) { /* silently fail */ }
    finally { setStartingGarimpo(false); }
  };

  const handleFetchQR = async () => {
    if (!isPro) {
      toast.error('Apenas contas PRO podem ativar o robô do WhatsApp.');
      return;
    }
    setIsQRFetching(true);
    try {
      // Bate no nosso backend Python, que por sua vez bate no Node.js
      await authFetch(`${API_BASE}/api/whatsapp/start`, {
        method: 'POST',
      });
      
      const res = await authFetch(`${API_BASE}/api/whatsapp/qr`);
      const data = await res.json();
      if (data.status === 'success') {
        setWhatsappQR(data.qr);
      } else {
        setWhatsappQR(null);
        toast.info(data.message || 'Aguardando geração do QR Code...');
      }
    } catch (e) {
      toast.error('Erro ao buscar QR Code');
    }
    setIsQRFetching(false);
  };

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    try {
      const palavras_chave = configKeywords.split(',').map(s => s.trim()).filter(Boolean);
      await authFetch(`${API_BASE}/api/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          palavras_chave, 
          capital_minimo: Number(configCapital),
          openai_api_key: configOpenaiKey,
          webhook_url: configWebhookUrl,
          telegram_bot_token: configTelegramToken,
          telegram_chat_id: configTelegramChatId,
          smtp_host: configSmtpHost,
          smtp_port: Number(configSmtpPort),
          smtp_user: configSmtpUser,
          smtp_password: configSmtpPassword,
          calendly_link: configCalendly
        })
      });
      fetchConfig();
      setShowWelcomeModal(false);
      toast.success("Configurações salvas com sucesso!");
    } catch (e) {
      toast.error("Erro ao salvar configurações.");
    }
    setSavingConfig(false);
  };

  const formatCNPJ = (cnpj: string) => {
    if (!cnpj || cnpj.length !== 14) return cnpj;
    return cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  };

  const totalPages = Math.ceil(totalLeads / LIMITE);

  const statusBadge = (status: string) => {
    if (status === 'qualificado') return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 uppercase tracking-wider">Qualificado</span>;
    if (status?.startsWith('descartado')) return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-red-500/20 text-red-400 border border-red-500/30 uppercase tracking-wider">Descartado</span>;
    return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 uppercase tracking-wider">Pendente</span>;
  };

  const scoreBadge = (score: number | null, isHot: boolean | null) => {
    if (score === null || score === undefined || score === 0) {
      return <span className="text-xs text-slate-600">—</span>;
    }
    const color = score >= 80 ? 'text-red-400 bg-red-500/20 border-red-500/30'
                : score >= 65 ? 'text-orange-400 bg-orange-500/20 border-orange-500/30'
                : score >= 45 ? 'text-amber-400 bg-amber-500/20 border-amber-500/30'
                : 'text-slate-400 bg-slate-500/20 border-slate-500/30';
    return (
      <div className="flex items-center gap-1.5">
        {isHot && <Flame size={14} className="text-red-500 animate-pulse" />}
        <span className={`px-2 py-0.5 rounded-full text-xs font-bold border ${color}`}>
          {score}
        </span>
      </div>
    );
  };

  const urgenciaBadge = (urgencia: string | null) => {
    if (!urgencia) return <span className="text-xs text-slate-600">—</span>;
    const map: Record<string, string> = {
      'CRÍTICO': 'bg-red-500/20 text-red-400 border-red-500/30',
      'CRITICO': 'bg-red-500/20 text-red-400 border-red-500/30',
      'MÉDIO': 'bg-amber-500/20 text-amber-400 border-amber-500/30',
      'MEDIO': 'bg-amber-500/20 text-amber-400 border-amber-500/30',
      'BAIXO': 'bg-sky-500/20 text-sky-400 border-sky-500/30',
    };
    const cls = map[urgencia.toUpperCase()] || 'bg-slate-500/20 text-slate-400 border-slate-500/30';
    return <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-widest ${cls}`}>{urgencia}</span>;
  };

  if (!token) {
    return <LoginModal onSuccess={(t) => {
      setToken(t);
      localStorage.setItem('dominus_token', t);
    }} />;
  }

  const handleProFeature = (callback: () => void) => {
    if (isPro) {
      callback();
    } else {
      setShowUpgradeModal(true);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 font-sans selection:bg-purple-500/30">
      {/* Background nebulae */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <div className="absolute top-[-20%] left-[-10%] w-[40%] h-[40%] bg-blue-900/20 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[30%] h-[30%] bg-purple-900/20 blur-[100px] rounded-full" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <Shield className="text-purple-500" size={32} />
            <div>
              <h1 className="font-display text-3xl font-bold tracking-tight uppercase">Painel Dominus</h1>
              <div className="flex gap-4 mt-1">
                {/* As abas antigas foram removidas para usar a nova navegação unificada abaixo */}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {garimpoRunning && (
              <div className="flex items-center gap-2 bg-green-500/10 text-green-400 px-4 py-2 rounded-full border border-green-500/20 shadow-[0_0_15px_rgba(34,197,94,0.2)]">
                <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                <span className="text-sm font-bold tracking-wider uppercase">Garimpo Ativo</span>
              </div>
            )}
            
            <button 
              onClick={() => {
                setToken(null);
                localStorage.removeItem('dominus_token');
              }}
              className="px-4 py-2 bg-red-500/10 text-red-400 hover:bg-red-500/20 hover:text-red-300 rounded-lg text-sm font-bold uppercase tracking-wider transition-colors border border-red-500/20"
            >
              Sair
            </button>
            <button
              onClick={handleStartGarimpo}
              disabled={startingGarimpo || garimpoRunning}
              className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-orange-500 to-red-600 text-white text-sm font-bold uppercase tracking-wider shadow-[0_0_30px_rgba(249,115,22,0.3)] hover:shadow-[0_0_40px_rgba(249,115,22,0.5)] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {startingGarimpo ? <Loader2 className="animate-spin" size={16} /> : <RefreshCw size={16} />}
              {garimpoRunning ? 'Em Execução' : 'Iniciar Garimpo'}
            </button>
            <a href="/" className="text-slate-500 hover:text-slate-300 text-sm transition-colors">← Voltar</a>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="border-b border-white/5 mb-8">
          <div className="flex gap-8">
            <button 
              onClick={() => setActiveTab('lista')}
              className={`pb-4 text-sm font-bold border-b-2 transition-colors ${activeTab === 'lista' ? 'border-purple-500 text-purple-400' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
            >
              LISTA DE LEADS
            </button>
            <button 
              onClick={() => setActiveTab('kanban')}
              className={`pb-4 text-sm font-bold border-b-2 transition-colors ${activeTab === 'kanban' ? 'border-purple-500 text-purple-400' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
            >
              PIPELINE KANBAN
            </button>
            <button 
              onClick={() => setActiveTab('mapa')}
              className={`pb-4 text-sm font-bold border-b-2 transition-colors ${activeTab === 'mapa' ? 'border-purple-500 text-purple-400' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
            >
              MAPA DE CALOR
            </button>
            <button 
              onClick={() => setActiveTab('analytics')}
              className={`pb-4 text-sm font-bold border-b-2 transition-colors ${activeTab === 'analytics' ? 'border-purple-500 text-purple-400' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
            >
              ANALYTICS & ROI
            </button>
            <button 
              onClick={() => setActiveTab('config')}
              className={`pb-4 text-sm font-bold border-b-2 transition-colors ${activeTab === 'config' ? 'border-purple-500 text-purple-400' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
            >
              CONFIGURAÇÕES
            </button>
            <button 
              onClick={() => setActiveTab('logs')}
              className={`pb-4 text-sm font-bold border-b-2 transition-colors ${activeTab === 'logs' ? 'border-purple-500 text-purple-400' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
            >
              SYSTEM LOGS
            </button>
            <button 
              onClick={() => setActiveTab('perfil')}
              className={`pb-4 text-sm font-bold border-b-2 transition-colors ${activeTab === 'perfil' ? 'border-purple-500 text-purple-400' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
            >
              MINHA CONTA
            </button>
          </div>
        </div>

          {activeTab === 'kanban' && <KanbanBoard handleProFeature={handleProFeature} />}
        {activeTab === 'mapa' && <HeatMap />}
        {activeTab === 'analytics' && <AnalyticsCharts />}
        {activeTab === 'logs' && <SystemLogs />}
        {activeTab === 'perfil' && (
          <div className="bg-slate-900 border border-white/10 rounded-2xl p-8 max-w-3xl mx-auto shadow-2xl">
            <div className="flex items-center gap-6 mb-8 pb-8 border-b border-white/5">
              <div className="w-20 h-20 bg-gradient-to-br from-purple-600 to-indigo-600 rounded-2xl flex items-center justify-center shadow-lg">
                <Users size={32} className="text-white" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-slate-50 uppercase tracking-tight">Seu Perfil</h2>
                <p className="text-slate-400 text-sm mt-1">Bem-vindo(a) ao painel de controle Dominus.</p>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-6 mb-8">
              <div className="bg-slate-800/50 p-5 rounded-xl border border-white/5">
                <span className="text-xs text-slate-500 font-bold uppercase tracking-wider block mb-1">Status da Assinatura</span>
                <span className={`text-lg font-bold ${isPro ? 'text-green-400' : 'text-slate-300'}`}>
                  {isPro ? 'Plano PRO Ativo 🚀' : 'Plano Grátis (Starter)'}
                </span>
                {!isPro && (
                  <button onClick={() => setShowUpgradeModal(true)} className="block mt-3 text-xs text-purple-400 hover:text-purple-300 underline">
                    Fazer Upgrade Agora
                  </button>
                )}
              </div>
              
              <div className="bg-slate-800/50 p-5 rounded-xl border border-white/5">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs text-slate-500 font-bold uppercase tracking-wider block">Leads Capturados (Mês)</span>
                  <span className="text-xs font-bold text-slate-300">{totalLeads} / {isPro ? 'Ilimitado' : '10'}</span>
                </div>
                {!isPro && (
                  <div className="w-full bg-slate-900 h-2 mt-3 rounded-full overflow-hidden border border-white/5">
                    <div 
                      className={`h-full rounded-full transition-all ${totalLeads >= 10 ? 'bg-red-500' : 'bg-purple-500'}`} 
                      style={{ width: `${Math.min((totalLeads / 10) * 100, 100)}%` }}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        {(activeTab === 'lista' || activeTab === 'leads') && (
          <>
        {/* Stats HUD */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
          {[
            { title: 'Total de Leads', value: stats.total, icon: TrendingUp, color: 'text-blue-400', glow: 'rgba(96,165,250,0.3)' },
            { title: 'Qualificados', value: stats.qualificados, icon: CheckCircle2, color: 'text-emerald-400', glow: 'rgba(16,185,129,0.3)' },
            { title: 'Taxa de Conversão', value: stats.total > 0 ? ((stats.qualificados / stats.total) * 100).toFixed(1) + '%' : '0%', icon: TrendingUp, color: 'text-purple-400', glow: 'rgba(168,85,247,0.3)', isString: true },
            { title: 'HOT Leads 🔥', value: hotLeadCount, icon: Flame, color: 'text-red-400', glow: 'rgba(239,68,68,0.3)' },
            { title: 'Pendentes', value: stats.pendentes, icon: Users, color: 'text-amber-400', glow: 'rgba(251,191,36,0.3)' },
          ].map((metric, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              className="rounded-xl border border-white/5 bg-slate-900/60 backdrop-blur-sm p-5"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-slate-400 text-xs font-medium uppercase tracking-wider">{metric.title}</span>
                <metric.icon className={`${metric.color} drop-shadow-[0_0_8px_${metric.glow}]`} size={18} />
              </div>
              {statsLoading ? (
                <div className="h-9 w-20 bg-slate-800/80 rounded animate-pulse" />
              ) : (
                <div className="font-display text-3xl font-bold text-slate-50 drop-shadow-md">
                  {metric.isString ? metric.value : <NumberTicker value={metric.value as number} />}
                </div>
              )}
            </motion.div>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <input
              type="text"
              placeholder="Buscar por razão social, CNPJ ou nome fantasia..."
              value={busca}
              onChange={(e) => { setBusca(e.target.value); setPagina(0); }}
              className="w-full bg-slate-900/60 border border-white/10 rounded-xl pl-12 pr-4 py-3 text-slate-200 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/50 transition-all font-sans text-sm"
            />
          </div>
          <div className="flex gap-2">
            {['todos', 'pendente', 'qualificado', 'descartado'].map((s) => (
              <button
                key={s}
                onClick={() => { setFiltroStatus(s); setPagina(0); }}
                className={`px-4 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${
                  filtroStatus === s
                    ? 'bg-purple-600 text-white shadow-[0_0_20px_rgba(168,85,247,0.3)]'
                    : 'bg-slate-900/60 text-slate-400 border border-white/10 hover:border-purple-500/30'
                }`}
              >
                {s === 'todos' ? 'Todos' : s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="rounded-2xl border border-white/5 bg-slate-900/40 backdrop-blur-xl overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/5">
                  <th className="text-left px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Empresa</th>
                  <th className="text-left px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">CNPJ</th>
                  <th className="text-center px-4 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Score</th>
                  <th className="text-center px-4 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">IA</th>
                  <th className="text-left px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Status</th>
                  <th className="text-right px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Ações</th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence mode="popLayout">
                  {loading ? (
                    // Skeleton rows
                    Array.from({ length: 5 }).map((_, i) => (
                      <tr key={`skel-${i}`} className="border-b border-white/5">
                        {Array.from({ length: 6 }).map((_, j) => (
                          <td key={j} className="px-6 py-4"><div className="h-5 w-24 bg-slate-800/60 rounded animate-pulse" /></td>
                        ))}
                      </tr>
                    ))
                  ) : leads.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-16 text-center text-slate-500">
                        Nenhum lead encontrado. Inicie o Garimpo para capturar empresas.
                      </td>
                    </tr>
                  ) : (
                    leads.map((lead, idx) => (
                      <motion.tr
                        key={lead.cnpj}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 10 }}
                        transition={{ delay: idx * 0.03 }}
                        className="border-b border-white/5 hover:bg-white/[0.02] transition-colors group"
                      >
                        <td className="px-6 py-4">
                          <div className="font-medium text-slate-100 text-sm flex items-center gap-2">
                            {lead.is_hot_lead && <Flame size={14} className="text-red-500 animate-pulse flex-shrink-0" />}
                            {lead.razao_social || lead.nome_fantasia || '—'}
                          </div>
                          {lead.email && <div className="text-xs text-slate-500 mt-0.5">{lead.email}</div>}
                          {lead.ai_resumo && <div className="text-[10px] text-purple-400/70 mt-0.5 italic truncate max-w-[250px]">🧠 {lead.ai_resumo}</div>}
                        </td>
                        <td className="px-6 py-4 font-mono text-xs text-slate-300">{formatCNPJ(lead.cnpj)}</td>
                        <td className="px-4 py-4 text-center">{scoreBadge(lead.score, lead.is_hot_lead)}</td>
                        <td className="px-4 py-4 text-center">{urgenciaBadge(lead.ai_urgencia)}</td>
                        <td className="px-6 py-4">{statusBadge(lead.status_qualificacao)}</td>
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-end gap-1.5 opacity-60 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => handleUpdateStatus(lead.cnpj, 'qualificado')}
                              title="Qualificar"
                              className="p-2 rounded-lg hover:bg-emerald-500/20 text-emerald-400 transition-colors"
                            >
                              <CheckCircle2 size={15} />
                            </button>
                            <button
                              onClick={() => handleUpdateStatus(lead.cnpj, 'descartado')}
                              title="Descartar"
                              className="p-2 rounded-lg hover:bg-red-500/20 text-red-400 transition-colors"
                            >
                              <XCircle size={15} />
                            </button>
                            <button
                              onClick={() => handleGenerateAIEmails(lead.cnpj)}
                              title="Gerar Cold Emails com IA"
                              className="p-2 rounded-lg hover:bg-purple-500/20 text-purple-400 transition-colors"
                            >
                              <Sparkles size={15} />
                            </button>
                            <button
                              onClick={() => handleWhatsApp(lead.telefone, lead.razao_social)}
                              title="Chamar no WhatsApp"
                              className="p-2 rounded-lg hover:bg-green-500/20 text-green-400 transition-colors"
                            >
                              <MessageCircle size={15} />
                            </button>
                          </div>
                        </td>
                      </motion.tr>
                    ))
                  )}
                </AnimatePresence>
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-6 py-4 border-t border-white/5">
              <span className="text-xs text-slate-500">
                Mostrando {pagina * LIMITE + 1}-{Math.min((pagina + 1) * LIMITE, totalLeads)} de {totalLeads}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPagina(p => Math.max(0, p - 1))}
                  disabled={pagina === 0}
                  className="p-2 rounded-lg border border-white/10 text-slate-400 hover:text-white hover:border-purple-500/30 transition-all disabled:opacity-30"
                >
                  <ChevronLeft size={16} />
                </button>
                <span className="text-xs text-slate-400 font-mono px-2">{pagina + 1}/{totalPages}</span>
                <button
                  onClick={() => setPagina(p => Math.min(totalPages - 1, p + 1))}
                  disabled={pagina >= totalPages - 1}
                  className="p-2 rounded-lg border border-white/10 text-slate-400 hover:text-white hover:border-purple-500/30 transition-all disabled:opacity-30"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>
        </>
        )}

        {/* Config Area */}
        {activeTab === 'config' && (
          <div className="rounded-2xl border border-white/5 bg-slate-900/40 backdrop-blur-xl p-8 shadow-[0_20px_50px_rgba(0,0,0,0.5)] max-w-2xl">
            <h2 className="text-xl font-bold mb-6 text-slate-50 flex items-center gap-3">
              <Settings className="text-purple-500"/> Parâmetros do Garimpeiro
            </h2>
            
            <div className="mb-6">
              <label className="block text-sm font-bold text-slate-300 mb-2 uppercase tracking-wide">Palavras-Chave de Busca</label>
              <textarea
                value={configKeywords}
                onChange={e => setConfigKeywords(e.target.value)}
                className="w-full bg-slate-950 border border-white/10 rounded-xl p-4 text-slate-200 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/50 font-sans"
                rows={4}
              />
            </div>
            
            <div className="mb-6">
              <label className="block text-sm font-bold text-slate-300 mb-2 uppercase tracking-wide">Capital Social Mínimo (R$)</label>
              <input
                type="number"
                value={configCapital}
                onChange={e => setConfigCapital(Number(e.target.value))}
                className="w-full bg-slate-950 border border-white/10 rounded-xl p-4 text-slate-200 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/50 font-mono"
              />
            </div>

            <div className="mb-6">
              <label className="block text-sm font-bold text-slate-300 mb-2 uppercase tracking-wide">OpenAI API Key (GPT-4)</label>
              <input
                type="password"
                value={configOpenaiKey}
                onChange={e => setConfigOpenaiKey(e.target.value)}
                placeholder="sk-..."
                className="w-full bg-slate-950 border border-white/10 rounded-xl p-4 text-slate-200 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/50 font-mono text-sm"
              />
            </div>

            <div className="mb-6">
              <label className="block text-sm font-bold text-slate-300 mb-2 uppercase tracking-wide">Webhook URL (Make/N8N/Zapier)</label>
              <input
                type="text"
                value={configWebhookUrl}
                onChange={e => setConfigWebhookUrl(e.target.value)}
                placeholder="https://hook.us1.make.com/..."
                className="w-full bg-slate-950 border border-white/10 rounded-xl p-4 text-slate-200 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/50 font-mono text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-4 mb-6">
              <div>
                <label className="block text-sm font-bold text-slate-300 mb-2 uppercase tracking-wide">Telegram Bot Token</label>
                <input
                  type="password"
                  value={configTelegramToken}
                  onChange={e => setConfigTelegramToken(e.target.value)}
                  placeholder="123456:ABC-DEF"
                  className="w-full bg-slate-950 border border-white/10 rounded-xl p-4 text-slate-200 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/50 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-300 mb-2 uppercase tracking-wide">Telegram Chat ID</label>
                <input
                  type="text"
                  value={configTelegramChatId}
                  onChange={e => setConfigTelegramChatId(e.target.value)}
                  placeholder="-100123456789"
                  className="w-full bg-slate-950 border border-white/10 rounded-xl p-4 text-slate-200 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/50 font-mono text-sm"
                />
              </div>
            </div>

            {/* Configurações SMTP para Cold Mail */}
            <div className="mb-8">
              <h3 className="font-bold text-slate-300 mb-4 flex items-center gap-2 border-b border-white/5 pb-2">
                <Mail size={18} className="text-purple-400" />
                Configuração de E-mail (SMTP)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm text-slate-400 mb-2">SMTP Host</label>
                  <input
                    type="text"
                    value={configSmtpHost}
                    onChange={e => setConfigSmtpHost(e.target.value)}
                    placeholder="smtp.gmail.com"
                    className="w-full bg-slate-950 border border-white/10 rounded-xl p-4 text-slate-200 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/50 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-2">SMTP Port</label>
                  <input
                    type="number"
                    value={configSmtpPort}
                    onChange={e => setConfigSmtpPort(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-white/10 rounded-xl p-4 text-slate-200 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/50 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-2">Usuário / E-mail</label>
                  <input
                    type="text"
                    value={configSmtpUser}
                    onChange={e => setConfigSmtpUser(e.target.value)}
                    placeholder="seuemail@gmail.com"
                    className="w-full bg-slate-950 border border-white/10 rounded-xl p-4 text-slate-200 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/50 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-2">Senha (App Password)</label>
                  <input
                    type="password"
                    value={configSmtpPassword}
                    onChange={e => setConfigSmtpPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full bg-slate-950 border border-white/10 rounded-xl p-4 text-slate-200 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/50 font-mono text-sm"
                  />
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Link da Agenda (Calendly / Google)</label>
                    <input type="url" value={configCalendly} onChange={(e) => setConfigCalendly(e.target.value)} placeholder="https://calendly.com/sua-agenda" className="w-full bg-slate-950 border border-white/10 rounded-lg px-4 py-3 text-slate-100 font-mono text-sm focus:outline-none focus:border-purple-500/50" />
                    <p className="text-[10px] text-slate-500 mt-1">A IA usará este link automaticamente para agendar reuniões com leads Quentes.</p>
                  </div>
                  
                  <div className="bg-slate-800/50 p-6 rounded-2xl border border-white/5 relative mt-6">
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                       Robô de WhatsApp {!isPro && <span className="px-2 py-0.5 bg-purple-500/20 text-purple-400 rounded text-[10px]">Exclusivo PRO</span>}
                       {isPro && <span className="px-2 py-0.5 bg-green-500/20 text-green-400 rounded text-[10px]">Ativo no Plano PRO</span>}
                    </label>
                    <p className="text-[11px] text-slate-500 mb-4">Conecte seu celular escaneando o QR Code para que a IA assuma como SDR no seu número.</p>
                    <button 
                      onClick={() => { if(isPro){ setShowQRModal(true); handleFetchQR(); } else { toast.error("Faça o upgrade para PRO para ativar o Robô.") } }} 
                      className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors flex items-center gap-2 ${isPro ? 'bg-green-600/20 border border-green-500/30 text-green-400 hover:bg-green-600/30' : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'}`}
                    >
                       <Smartphone size={16} /> Conectar Aparelho
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="mb-8">
              <label className="block text-sm font-bold text-purple-400 mb-2 flex items-center gap-2">
                <Shield size={16} /> Status da Assinatura
              </label>
              {isPro ? (
                 <p className="text-sm text-green-400 font-bold bg-green-500/10 px-4 py-2 rounded-lg border border-green-500/20 inline-block">✨ PRO ATIVO (Acesso Ilimitado)</p>
              ) : (
                 <div>
                    <p className="text-sm text-amber-400 font-bold bg-amber-500/10 px-4 py-2 rounded-lg border border-amber-500/20 inline-block mb-3">⚠️ Conta Gratuita</p>
                    <button onClick={() => setShowUpgradeModal(true)} className="block px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-sm font-bold transition-colors">Fazer Upgrade para PRO</button>
                 </div>
              )}
            </div>
            
            <button
              onClick={handleSaveConfig}
              disabled={savingConfig}
              className="bg-purple-600 hover:bg-purple-500 text-white px-6 py-3 rounded-lg font-bold uppercase tracking-wider transition-colors disabled:opacity-50"
            >
              {savingConfig ? 'Salvando...' : 'Salvar Configurações'}
            </button>
          </div>
        )}

        <AnimatePresence>
          {showWelcomeModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[110] flex items-center justify-center bg-black/90 backdrop-blur-md p-4"
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                className="bg-slate-900 border border-purple-500/50 rounded-3xl shadow-[0_0_80px_rgba(168,85,247,0.3)] max-w-xl w-full p-8 text-center"
              >
                <div className="w-20 h-20 bg-gradient-to-br from-purple-500 to-indigo-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg shadow-purple-500/30 animate-bounce">
                  <Sparkles size={36} className="text-white" />
                </div>
                <h3 className="font-bold text-3xl text-slate-50 mb-3 tracking-tight">Bem-vindo(a) ao Dominus!</h3>
                <p className="text-slate-400 text-sm mb-8 leading-relaxed">
                  Sua conta foi criada com sucesso e você acaba de ganhar <strong>10 Leads Gratuitos</strong>. 
                  Antes de ligarmos os motores da IA, me diga: <strong>quem é o seu cliente ideal?</strong>
                </p>
                
                <div className="text-left bg-slate-800/50 p-6 rounded-2xl border border-white/5 mb-8">
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-3">Palavras-chave do seu Nicho</label>
                  <textarea 
                    value={configKeywords} 
                    onChange={(e) => setConfigKeywords(e.target.value)} 
                    placeholder="Ex: contabilidade, clínica médica, advogado, e-commerce..." 
                    className="w-full bg-slate-950 border border-purple-500/30 rounded-xl px-4 py-3 text-slate-100 font-mono text-sm focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500/50 min-h-[100px]" 
                  />
                  <p className="text-[11px] text-purple-400/70 mt-2 font-medium">O robô usará isso para vasculhar a internet agora mesmo.</p>
                </div>
                
                <button 
                  onClick={handleSaveConfig}
                  disabled={!configKeywords || savingConfig}
                  className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold py-4 rounded-xl shadow-lg transition-all transform hover:scale-[1.02] disabled:opacity-50 disabled:scale-100 flex items-center justify-center gap-2 uppercase tracking-widest text-sm"
                >
                  {savingConfig ? <Loader2 className="animate-spin" size={18} /> : 'Salvar e Acessar Painel'}
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* AI Email Modal */}
        <AnimatePresence>
          {aiModalOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
              onClick={() => setAiModalOpen(false)}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="bg-slate-900 border border-white/10 rounded-2xl shadow-2xl max-w-3xl w-full max-h-[85vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Modal Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-purple-500/20">
                      <Sparkles className="text-purple-400" size={20} />
                    </div>
                    <div>
                      <h3 className="font-bold text-lg text-slate-50">Cold Emails Gerados por IA</h3>
                      <p className="text-xs text-slate-500 font-mono">CNPJ: {formatCNPJ(aiModalCnpj)}</p>
                    </div>
                  </div>
                  <button onClick={() => setAiModalOpen(false)} className="p-2 rounded-lg hover:bg-white/10 text-slate-400">
                    <X size={18} />
                  </button>
                </div>

                {/* Modal Body */}
                <div className="p-6 space-y-4">
                  {aiLoading ? (
                    <div className="flex flex-col items-center justify-center py-16 gap-4">
                      <Loader2 className="animate-spin text-purple-400" size={32} />
                      <p className="text-slate-400 text-sm">Gerando emails personalizados...</p>
                      <p className="text-slate-600 text-xs">A IA está analisando o gatilho e criando 3 variações</p>
                    </div>
                  ) : aiEmails.length === 0 ? (
                    <div className="text-center py-12 text-slate-500">
                      <Mail size={32} className="mx-auto mb-3 opacity-50" />
                      <p>Nenhum email gerado. Tente novamente.</p>
                    </div>
                  ) : (
                    aiEmails.map((email, idx) => (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.1 }}
                        className="rounded-xl border border-white/5 bg-slate-800/50 p-5"
                      >
                        <div className="flex items-center justify-between mb-3">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest border ${
                            email.tom === 'FORMAL' ? 'bg-blue-500/20 text-blue-400 border-blue-500/30' :
                            email.tom === 'CONSULTIVO' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' :
                            'bg-red-500/20 text-red-400 border-red-500/30'
                          }`}>
                            {email.tom}
                          </span>
                          <button
                            onClick={() => handleCopyEmail(idx, email)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-xs transition-colors"
                          >
                            <Copy size={12} />
                            {copiedIndex === idx ? 'Copiado!' : 'Copiar'}
                          </button>
                        </div>
                        <p className="text-sm font-bold text-slate-200 mb-2">
                          <Mail size={12} className="inline mr-1.5 text-slate-500" />
                          {email.assunto}
                        </p>
                        <p className="text-sm text-slate-400 whitespace-pre-wrap leading-relaxed">{email.corpo}</p>
                        {email.cta && (
                          <p className="mt-3 text-sm text-purple-400 font-medium italic">
                            ➡ {email.cta}
                          </p>
                        )}
                      </motion.div>
                    ))
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
        {/* Upgrade Modal (Decoy Effect) */}
        <AnimatePresence>
          {showUpgradeModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto"
              onClick={() => setShowUpgradeModal(false)}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="w-full max-w-5xl py-8"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="text-center mb-10">
                  <h3 className="font-bold text-3xl text-slate-50 mb-4 tracking-tight">Evolua sua Máquina de Vendas</h3>
                  <p className="text-slate-400 text-lg max-w-2xl mx-auto">
                    Você atingiu o limite do plano grátis. Escolha o plano ideal para liberar o verdadeiro poder da IA e faturar mais.
                  </p>
                </div>
                
                <div className="grid md:grid-cols-3 gap-6 items-center">
                  
                  {/* Plano Grátis */}
                  <div className="bg-slate-900 border border-white/5 rounded-3xl p-8 relative">
                    <h4 className="text-xl font-bold text-slate-300 mb-2">Starter (Grátis)</h4>
                    <div className="flex items-baseline gap-1 mb-6">
                      <span className="text-3xl font-bold text-slate-50">R$ 0</span>
                      <span className="text-slate-500 text-sm">/mês</span>
                    </div>
                    <div className="space-y-4 mb-8">
                      <div className="flex items-center gap-3 text-sm text-slate-400"><XCircle size={16} className="text-red-500/50"/> Limite de 10 Leads/mês</div>
                      <div className="flex items-center gap-3 text-sm text-slate-400"><XCircle size={16} className="text-red-500/50"/> Sem envio de WhatsApp</div>
                      <div className="flex items-center gap-3 text-sm text-slate-400"><XCircle size={16} className="text-red-500/50"/> Sem Webhooks de CRM</div>
                    </div>
                    <button 
                      onClick={() => setShowUpgradeModal(false)}
                      className="w-full py-3 rounded-xl border border-white/10 text-slate-400 hover:bg-white/5 transition-colors font-bold text-sm uppercase"
                    >
                      Continuar Limitado
                    </button>
                  </div>
                  
                  {/* Plano PRO (Recomendado) */}
                  <div className="bg-slate-800 border-2 border-purple-500 rounded-3xl p-8 relative transform md:scale-105 shadow-[0_0_50px_rgba(168,85,247,0.15)] z-10">
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white px-4 py-1 rounded-full text-xs font-bold uppercase tracking-widest shadow-lg">
                      Escolha Inteligente
                    </div>
                    <h4 className="text-2xl font-bold text-white mb-2 text-center">PRO</h4>
                    <div className="flex justify-center items-baseline gap-1 mb-6">
                      <span className="text-4xl font-bold text-white">R$ 497</span>
                      <span className="text-slate-400 text-sm">/mês</span>
                    </div>
                    <div className="space-y-4 mb-8">
                      <div className="flex items-center gap-3 text-sm text-slate-200"><CheckCircle2 size={18} className="text-green-400"/> Leads Ilimitados</div>
                      <div className="flex items-center gap-3 text-sm text-slate-200"><CheckCircle2 size={18} className="text-green-400"/> SDR IA de WhatsApp Ativo</div>
                      <div className="flex items-center gap-3 text-sm text-slate-200"><CheckCircle2 size={18} className="text-green-400"/> Automação de Cadência (Dia 3, 5)</div>
                      <div className="flex items-center gap-3 text-sm text-slate-200"><CheckCircle2 size={18} className="text-green-400"/> Webhooks e Analytics</div>
                    </div>
                    <button 
                      onClick={async () => {
                        toast.loading('Gerando checkout seguro...');
                        try {
                          const token = localStorage.getItem('dominus_token');
                          const res = await fetch(`${import.meta.env.VITE_API_URL || (import.meta.env.VITE_API_URL || 'http://localhost:8000')}/api/checkout`, {
                            method: 'POST',
                            headers: { 'Authorization': `Bearer ${token}` }
                          });
                          const data = await res.json();
                          if (data.url) {
                            window.location.href = data.url;
                          } else {
                            toast.dismiss();
                            toast.error("Erro ao gerar link de pagamento");
                          }
                        } catch(e) {
                          toast.dismiss();
                          toast.error("Erro ao conectar com o provedor de pagamentos");
                        }
                      }}
                      className="w-full py-4 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-sm uppercase tracking-wider shadow-[0_0_20px_rgba(168,85,247,0.4)] transition-all transform hover:scale-[1.02]"
                    >
                      Assinar Plano PRO
                    </button>
                  </div>
                  
                  {/* Plano Enterprise (Decoy) */}
                  <div className="bg-slate-900 border border-white/5 rounded-3xl p-8 relative">
                    <h4 className="text-xl font-bold text-slate-300 mb-2">MAX Enterprise</h4>
                    <div className="flex items-baseline gap-1 mb-6">
                      <span className="text-3xl font-bold text-slate-50">R$ 3.997</span>
                      <span className="text-slate-500 text-sm">/mês</span>
                    </div>
                    <div className="space-y-4 mb-8">
                      <div className="flex items-center gap-3 text-sm text-slate-400"><CheckCircle2 size={16} className="text-green-500/50"/> Tudo do plano PRO</div>
                      <div className="flex items-center gap-3 text-sm text-slate-400"><CheckCircle2 size={16} className="text-green-500/50"/> Servidor Dedicado AWS</div>
                      <div className="flex items-center gap-3 text-sm text-slate-400"><CheckCircle2 size={16} className="text-green-500/50"/> Suporte VIP 24/7</div>
                    </div>
                    <button 
                      onClick={() => {
                        toast.success('Entraremos em contato com você.');
                        setTimeout(() => setShowUpgradeModal(false), 2000);
                      }}
                      className="w-full py-3 rounded-xl border border-white/10 text-slate-400 hover:bg-white/5 transition-colors font-bold text-sm uppercase"
                    >
                      Falar com Vendas
                    </button>
                  </div>
                  
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* WhatsApp QR Modal */}
        <AnimatePresence>
          {showQRModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
              onClick={() => setShowQRModal(false)}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="bg-slate-900 border border-white/10 rounded-2xl p-8 max-w-sm w-full text-center"
                onClick={(e) => e.stopPropagation()}
              >
                <h3 className="font-bold text-xl text-slate-50 mb-2">Conectar WhatsApp</h3>
                <p className="text-sm text-slate-400 mb-6">Abra o WhatsApp no seu celular, vá em Aparelhos Conectados e aponte a câmera.</p>
                
                <div className="bg-white p-4 rounded-xl flex items-center justify-center min-h-[200px] mb-6">
                  {isQRFetching ? (
                    <div className="text-slate-800 flex flex-col items-center">
                      <Loader2 className="animate-spin mb-2" size={24} />
                      <span className="text-sm font-bold">Buscando QR Code...</span>
                    </div>
                  ) : whatsappQR ? (
                     <div className="text-center text-slate-900 text-xs font-bold break-all">
                       <p className="mb-2 text-red-500">QR Code Recebido!</p>
                       {/* Em produção, renderize isso usando uma lib como qrcode.react passando value={whatsappQR} */}
                       <p>Para o MVP, a string do QR Code é:</p>
                       <textarea readOnly value={whatsappQR} className="w-full h-24 text-[10px] mt-2 p-2 border rounded" />
                     </div>
                  ) : (
                    <div className="text-slate-500 text-sm">QR Code não disponível.<br/>Tente novamente em instantes.</div>
                  )}
                </div>
                
                <div className="flex gap-2">
                  <button onClick={handleFetchQR} className="flex-1 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm rounded-lg transition-colors">
                    Atualizar
                  </button>
                  <button onClick={() => setShowQRModal(false)} className="flex-1 py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold text-sm rounded-lg transition-colors">
                    Fechar
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
}
