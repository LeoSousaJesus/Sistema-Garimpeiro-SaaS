import { motion } from 'motion/react';
import { TrendingUp, Users, Activity, Lock } from 'lucide-react';
import { useState, useEffect } from 'react';
import { TiltCard } from './TiltCard';
import { NumberTicker } from './NumberTicker';

export function DashboardPreview() {
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState({
    total: 0,
    qualificados: 0,
    descartados: 0,
    pendentes: 0
  });

  // Fetch real data from the API + polling every 15s for live updates
  useEffect(() => {
    const fetchData = async () => {
      try {
        // Mock data for the landing page preview
        setStats({
          total: 1420,
          qualificados: 312,
          descartados: 85,
          pendentes: 1023
        });
      } catch (error) {
        // Silently fail — keep previous data
      }
    };

    fetchData();
    const timer = setTimeout(() => setLoading(false), 1800);

    // Polling: refresh stats every 15 seconds
    const interval = setInterval(fetchData, 15000);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, []);

  const metrics = [
    { title: "Total de Leads", value: stats.total, prefix: "", suffix: "", change: "Ativo", icon: TrendingUp, color: "text-blue-400" },
    { title: "Leads Qualificados", value: stats.qualificados, prefix: "", suffix: "", change: "Alta Intenção", icon: Users, color: "text-emerald-400" },
    { title: "Leads Descartados", value: stats.descartados, prefix: "", suffix: "", decimals: 0, change: "Filtro Automático", icon: Activity, color: "text-slate-400" },
  ];

  return (
    <section className="px-6 py-12 max-w-6xl mx-auto" style={{ perspective: '1000px' }}>
      <TiltCard className="rounded-2xl border border-white/10 bg-slate-900/40 backdrop-blur-xl p-8 shadow-[0_20px_50px_rgba(0,0,0,0.5)] group">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-emerald-500 opacity-80" />
        
        <div className="flex items-center justify-between mb-8 relative z-10" style={{ transform: 'translateZ(20px)' }}>
          <div className="flex items-center gap-3">
            <Lock className="text-slate-500" size={20} />
            <h2 className="font-display text-xl font-bold text-slate-100 tracking-wide uppercase">HUD Operacional</h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-emerald-400 uppercase tracking-widest hidden sm:inline-block">Sistema Online</span>
            <div className="w-3 h-3 rounded-full bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.8)] animate-pulse" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10" style={{ transform: 'translateZ(30px)' }}>
          {metrics.map((metric, idx) => (
            <div key={idx} className="rounded-xl border border-white/5 bg-slate-950/50 p-6 backdrop-blur-sm transition-all duration-300 hover:border-emerald-500/30 group/card relative overflow-hidden">
               <div className="absolute inset-0 bg-emerald-500/5 opacity-0 group-hover/card:opacity-100 transition-opacity" />
              <div className="flex items-center justify-between mb-4">
                <span className="text-slate-400 text-sm font-medium uppercase tracking-wider font-sans">{metric.title}</span>
                <metric.icon className={`${metric.color} drop-shadow-[0_0_8px_rgba(16,185,129,0.4)]`} size={20} />
              </div>
              {loading ? (
                <div className="space-y-3 mt-2">
                  <div className="h-10 w-40 bg-slate-800/80 rounded animate-pulse" />
                  <div className="h-4 w-20 bg-slate-800/80 rounded animate-pulse" />
                </div>
              ) : (
                <motion.div 
                  initial={{ opacity: 0, filter: "blur(4px)" }} 
                  animate={{ opacity: 1, filter: "blur(0px)" }}
                  transition={{ duration: 0.4 }}
                >
                  <div className="font-display text-4xl font-bold text-slate-50 mb-1 drop-shadow-md">
                    <NumberTicker value={metric.value} prefix={metric.prefix} suffix={metric.suffix} decimals={metric.decimals} />
                  </div>
                  <div className="text-sm font-bold text-emerald-400 flex items-center gap-1 drop-shadow-[0_0_5px_rgba(16,185,129,0.3)]">
                    <TrendingUp size={14} />
                    {metric.change} Hoje
                  </div>
                </motion.div>
              )}
            </div>
          ))}
        </div>
      </TiltCard>
    </section>
  );
}
