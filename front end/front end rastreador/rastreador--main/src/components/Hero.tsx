import { motion } from 'motion/react';
import { ChevronRight, Zap, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { MagneticButton } from './MagneticButton';
import { useScraperData } from '../hooks/useScraperData';

export function Hero() {
  const { pain } = useScraperData();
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

  // Dynamic Copywriting via URL
  let headline = (
    <>
      DOMINE A RETENÇÃO.<br /> ESCALE O LUCRO.
    </>
  );
  let subhead = "Engenharia de frontend guiada por neuromarketing. Arquitetura desenhada para converter atenção em resultados absolutos em milissegundos.";

  if (pain === 'tax') {
    headline = (
      <>
        NEUTRALIZAMOS SEU<br /> PASSIVO TRIBUTÁRIO.
      </>
    );
    subhead = "Auditoria reversa e reestruturação fiscal em 30 dias. Pare de sangrar o caixa da sua operação por inércia.";
  } else if (pain === 'scale') {
    headline = (
      <>
        ESCALAMOS SUA OPERAÇÃO<br /> SEM AUMENTAR O CUSTO.
      </>
    );
    subhead = "Arquitetura invisível de alta performance. Reduza atrito B2B a zero e converta contatos em contratos em milissegundos.";
  }

  return (
    <section className="relative pt-32 pb-20 px-6 max-w-7xl mx-auto flex flex-col items-center text-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      >
        <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-purple-500/10 text-purple-400 text-sm font-medium border border-purple-500/20 mb-8 shadow-[0_0_20px_rgba(168,85,247,0.2)] tracking-wide uppercase font-display">
          <Zap size={16} className="animate-pulse" /> SISTEMA NEURAL ATIVADO
        </span>
        <h1 className="font-display text-6xl md:text-8xl font-bold tracking-tighter mb-6 text-transparent bg-clip-text bg-gradient-to-br from-slate-100 via-slate-300 to-slate-600 leading-tight drop-shadow-lg">
          {headline}
        </h1>
        <p className="text-lg md:text-xl text-slate-300 max-w-2xl mx-auto mb-12 font-sans font-light leading-relaxed">
          {subhead}
        </p>
        
        <div className="flex flex-col sm:flex-row items-center justify-center gap-6 mt-8 mx-auto w-full max-w-2xl">
          <MagneticButton 
            onClick={handleStartGarimpo}
            className="rounded-lg bg-gradient-to-r from-orange-500 to-red-600 px-10 py-5 text-xl font-bold text-white shadow-[0_0_40px_rgba(249,115,22,0.4)] transition-all hover:shadow-[0_0_60px_rgba(249,115,22,0.6)] flex items-center gap-3 uppercase tracking-wider disabled:opacity-70 disabled:cursor-not-allowed w-full sm:w-auto justify-center"
            disabled={isStarting}
          >
            <span className="relative z-10 font-display">
              {isStarting ? 'PROTOCOLO EM ANDAMENTO' : 'INICIAR PROTOCOLO'}
            </span>
            {isStarting ? (
              <Loader2 className="relative z-10 animate-spin" />
            ) : (
              <ChevronRight className="relative z-10 group-hover:translate-x-1 transition-transform" />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-orange-600 to-red-700 opacity-0 group-hover:opacity-100 transition-opacity z-0" />
          </MagneticButton>

          <a 
            href="/painel" 
            className="px-8 py-5 text-sm font-bold uppercase tracking-wider text-slate-300 hover:text-white border border-white/10 hover:border-purple-500/50 bg-slate-900/50 hover:bg-slate-800/80 rounded-lg transition-all shadow-lg flex items-center gap-2 w-full sm:w-auto justify-center"
          >
            Acessar Painel
            <ChevronRight size={16} />
          </a>
        </div>
      </motion.div>
    </section>
  );
}
