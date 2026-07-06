import { motion } from 'motion/react';
import { useState, useEffect } from 'react';
import { CheckCircle2, ChevronRight, AlertTriangle, Loader2 } from 'lucide-react';
import { IntentModal } from './IntentModal';
import { TiltCard } from './TiltCard';

export function Pricing() {
  const [isHovering, setIsHovering] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [isStarting, setIsStarting] = useState(false);

  const handleStartGarimpo = async () => {
    setIsStarting(true);
    try {
      await fetch(`${import.meta.env.VITE_API_URL || (import.meta.env.VITE_API_URL || 'http://localhost:8000')}/api/garimpo/start`, {
        method: 'POST'
      });
      // Optionally handle success
    } catch (error) {
      console.error("Erro ao iniciar garimpo", error);
    }
  };

  // Behavioral Tracker: Cursor Hesitation
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isHovering && !showModal) {
      // Se ficar 4s com o mouse parado e não clicar, abre modal
      timer = setTimeout(() => {
        setShowModal(true);
      }, 4000);
    }
    return () => clearTimeout(timer);
  }, [isHovering, showModal]);

  return (
    <section className="px-6 py-24 max-w-7xl mx-auto relative z-20">
      <div className="text-center mb-16">
        <h2 className="font-display text-4xl md:text-5xl font-bold text-slate-50 mb-4 uppercase tracking-tight">Matriz de Ancoragem</h2>
        <p className="text-slate-400 max-w-2xl mx-auto font-light text-lg font-sans">
          Uma decisão racional não considera o custo, considera o capital sangrado por inércia.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
        {/* Painel de Ancoragem (Aversão à Perda) */}
        <motion.div 
          initial={{ opacity: 0, x: -40 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          className="rounded-2xl border border-red-500/20 bg-gradient-to-br from-slate-900 to-red-950/20 p-8 relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-red-500/5 rounded-full blur-3xl pointer-events-none" />
          <div className="flex items-center gap-3 mb-6">
            <AlertTriangle className="text-red-500" size={24} />
            <h3 className="font-display text-xl font-bold text-red-400 uppercase tracking-wide">Capital em Jogo (Mensal)</h3>
          </div>
          
          <div className="mb-8">
            <p className="text-slate-400 text-sm mb-2 uppercase tracking-wider font-semibold">Prejuízo Estimado por Ineficiência</p>
            <div className="font-display text-6xl font-bold text-slate-100 tracking-tighter drop-shadow-[0_0_15px_rgba(239,68,68,0.3)]">
              R$ 152.400
            </div>
            <p className="text-slate-500 mt-2 text-sm">Baseado na média de churn e gargalos do seu setor.</p>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-3 text-slate-300">
              <div className="w-1.5 h-1.5 rounded-full bg-red-500" />
              <span>Custo de Aquisição (CAC) inflando 14% a.a.</span>
            </div>
            <div className="flex items-center gap-3 text-slate-300">
              <div className="w-1.5 h-1.5 rounded-full bg-red-500" />
              <span>Taxa de abandono de carrinho (Bounce) em 68%</span>
            </div>
          </div>
        </motion.div>

        {/* Pricing Card (Nosso Preço) */}
        <TiltCard className="rounded-2xl border border-emerald-500/30 bg-slate-900/80 backdrop-blur-md p-1 group">
          <div 
            className="rounded-xl bg-slate-950 p-8 relative overflow-hidden h-full"
            onMouseEnter={() => setIsHovering(true)}
            onMouseLeave={() => setIsHovering(false)}
          >
            <div className="absolute top-0 right-0 p-4">
               <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-widest">
                 ROI Garantido
               </span>
            </div>
            
            <h3 className="font-display text-2xl font-bold text-slate-100 mb-2 uppercase tracking-wide">Protocolo Dominus</h3>
            <p className="text-slate-400 mb-6 text-sm">Resgate sua operação instantaneamente.</p>
            
            <div className="mb-8">
              <div className="flex items-end gap-2">
                <span className="font-display text-5xl font-bold text-slate-50">R$ 5.000</span>
                <span className="text-slate-500 mb-1">/ implantação</span>
              </div>
            </div>

            <ul className="space-y-4 mb-8">
              {['Mapeamento Neurológico da Interface', 'Eliminação de Gargalos Cognitivos', 'Automação de Captura B2B', 'Relatório de Previsão de Lucro AI'].map((item, i) => (
                <li key={i} className="flex items-start gap-3">
                  <CheckCircle2 className="text-emerald-500 shrink-0" size={20} />
                  <span className="text-slate-300 text-sm">{item}</span>
                </li>
              ))}
            </ul>

            <button 
              onClick={handleStartGarimpo}
              disabled={isStarting}
              className="w-full relative group/btn overflow-hidden rounded-lg bg-gradient-to-r from-emerald-500 to-emerald-600 px-8 py-4 text-lg font-bold text-white transition-all hover:shadow-[0_0_30px_rgba(16,185,129,0.3)] flex items-center justify-center gap-2 uppercase tracking-wide disabled:opacity-70 disabled:cursor-not-allowed"
            >
              <span className="relative z-10">
                {isStarting ? 'PROCESSANDO...' : 'Neutralizar Perdas Agora'}
              </span>
              {isStarting ? (
                <Loader2 className="relative z-10 animate-spin" />
              ) : (
                <ChevronRight className="relative z-10 group-hover/btn:translate-x-1 transition-transform" />
              )}
            </button>
            <p className="text-center text-xs text-slate-500 mt-4 uppercase tracking-widest">Garantia Incondicional de 30 Dias</p>
          </div>
        </TiltCard>
      </div>

      <IntentModal isOpen={showModal} onClose={() => setShowModal(false)} />
    </section>
  );
}
