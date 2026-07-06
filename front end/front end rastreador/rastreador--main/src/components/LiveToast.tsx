import { motion, AnimatePresence } from 'motion/react';
import { useEffect, useState } from 'react';
import { Zap, DollarSign, UserCheck } from 'lucide-react';

const messages = [
  { text: "Nova conversão otimizada...", icon: Zap, color: "text-purple-400" },
  { text: "Usuário C-Level ativou o protocolo", icon: UserCheck, color: "text-blue-400" },
  { text: "Fluxo de caixa atualizado", icon: DollarSign, color: "text-emerald-400" },
];

export function LiveToast() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    let active = true;
    const cycle = async () => {
      while (active) {
        // Wait 10-15s before showing
        await new Promise(resolve => setTimeout(resolve, 10000 + Math.random() * 5000));
        if (!active) break;
        
        // Try to fetch latest lead from API
        try {
          const res = await fetch(`${import.meta.env.VITE_API_URL || (import.meta.env.VITE_API_URL || 'http://localhost:8000')}/api/leads/latest`);
          if (res.ok) {
            const lead = await res.json();
            if (lead && lead.razao_social) {
              messages[0] = { 
                text: `Nova oportunidade: ${lead.razao_social.substring(0, 15)}...`, 
                icon: Zap, 
                color: "text-purple-400" 
              };
            }
          }
        } catch (e) {
          // ignore network errors for the toast
        }
        
        setCurrentIndex(prev => (prev + 1) % messages.length);
        setIsVisible(true);
        
        // Stay for 4s
        await new Promise(resolve => setTimeout(resolve, 4000));
        if (!active) break;
        
        setIsVisible(false);
      }
    };
    cycle();
    
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="fixed bottom-6 left-6 z-50 pointer-events-none">
      <AnimatePresence>
        {isVisible && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9, filter: "blur(10px)" }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.9, y: 20, filter: "blur(10px)" }}
            transition={{ type: "spring", stiffness: 200, damping: 20 }}
            className="flex items-center gap-3 bg-slate-900/80 backdrop-blur-md border border-white/10 px-5 py-4 rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.5)]"
          >
            {(() => {
              const MsgIcon = messages[currentIndex].icon;
              return <MsgIcon className={`${messages[currentIndex].color} drop-shadow-md`} size={20} />;
            })()}
            <span className="text-sm font-sans font-medium text-slate-200 tracking-wide">{messages[currentIndex].text}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
