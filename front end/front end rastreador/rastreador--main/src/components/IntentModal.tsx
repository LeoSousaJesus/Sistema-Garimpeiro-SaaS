import { motion, AnimatePresence } from 'motion/react';
import { X, ShieldAlert } from 'lucide-react';
import { useState } from 'react';

export function IntentModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isStarting, setIsStarting] = useState(false);

  const handleStartGarimpo = async () => {
    setIsStarting(true);
    try {
      await fetch(`${import.meta.env.VITE_API_URL || (import.meta.env.VITE_API_URL || 'http://localhost:8000')}/api/garimpo/start`, {
        method: 'POST'
      });
      setSubmitted(true);
    } catch (error) {
      console.error("Erro ao iniciar garimpo", error);
      setSubmitted(true);
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-slate-900 shadow-[0_0_80px_rgba(0,0,0,0.8)]"
          >
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-orange-500 to-red-600" />
            
            <button 
              onClick={onClose}
              className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
            >
              <X size={20} />
            </button>

            <div className="p-8">
              {!submitted ? (
                <>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-full bg-orange-500/20 flex items-center justify-center">
                      <ShieldAlert className="text-orange-500" size={20} />
                    </div>
                    <h3 className="font-display text-xl font-bold text-slate-50 uppercase tracking-wide">
                      Identificamos uma Hesitação
                    </h3>
                  </div>
                  
                  <p className="text-slate-300 mb-6 font-sans leading-relaxed">
                    Sabemos que grandes decisões exigem dados concretos. Não invista agora. 
                    Insira seu e-mail corporativo e receba um <strong className="text-white">Relatório de Auditoria de Vulnerabilidades Gratuito</strong> nas próximas 2 horas.
                  </p>

                  <div className="flex flex-col gap-3">
                    <input 
                      type="email" 
                      placeholder="seu@emailcorporativo.com.br" 
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-slate-950 border border-white/10 rounded-lg px-4 py-3 text-slate-200 focus:outline-none focus:border-orange-500/50 focus:ring-1 focus:ring-orange-500/50 transition-all font-sans"
                    />
                    <button 
                      onClick={handleStartGarimpo}
                      disabled={isStarting || !email}
                      className="w-full bg-gradient-to-r from-orange-500 to-red-600 text-white font-bold uppercase tracking-wider py-3 rounded-lg hover:shadow-[0_0_20px_rgba(249,115,22,0.4)] transition-all disabled:opacity-50"
                    >
                      {isStarting ? 'Iniciando...' : 'Solicitar Auditoria Tática'}
                    </button>
                  </div>
                </>
              ) : (
                <motion.div 
                  initial={{ opacity: 0 }} 
                  animate={{ opacity: 1 }}
                  className="text-center py-8"
                >
                  <div className="w-16 h-16 rounded-full bg-emerald-500/20 flex items-center justify-center mx-auto mb-4">
                    <ShieldAlert className="text-emerald-400" size={32} />
                  </div>
                  <h3 className="font-display text-2xl font-bold text-slate-50 mb-2 uppercase">Protocolo Iniciado</h3>
                  <p className="text-slate-300">Nossa IA está escaneando sua infraestrutura. O relatório chegará em breve.</p>
                </motion.div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
