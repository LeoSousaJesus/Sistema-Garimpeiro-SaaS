import { motion } from 'motion/react';
import { Brain, ShieldCheck, Zap } from 'lucide-react';
import { TiltCard } from './TiltCard';

export function Features() {
  const features = [
    {
      title: "Confiança Lógica",
      description: "Âncoras visuais em azul cobalto que reduzem a frequência cardíaca e induzem decisões racionais automáticas.",
      icon: ShieldCheck,
      color: "text-blue-500",
      bg: "bg-blue-500/10",
      border: "border-blue-500/20"
    },
    {
      title: "Urgência Iminente",
      description: "CTAs em espectro de fogo (laranja/vermelho) que contornam o córtex pré-frontal e disparam gatilhos reptilianos.",
      icon: Zap,
      color: "text-orange-500",
      bg: "bg-orange-500/10",
      border: "border-orange-500/20"
    },
    {
      title: "IA e Resolução",
      description: "Interfaces violetas e de vidro que sinalizam automação avançada, reduzindo a percepção de esforço cognitivo a zero.",
      icon: Brain,
      color: "text-purple-500",
      bg: "bg-purple-500/10",
      border: "border-purple-500/20"
    }
  ];

  return (
    <section className="px-6 py-24 max-w-7xl mx-auto relative z-20 bg-slate-950/80 backdrop-blur-sm mt-10 rounded-t-[3rem] border-t border-white/5 shadow-[0_-20px_40px_rgba(0,0,0,0.5)]" style={{ perspective: '1000px' }}>
      <div className="text-center mb-20">
        <h2 className="font-display text-4xl md:text-5xl font-bold text-slate-50 mb-6 uppercase tracking-tight">Arquitetura Psicológica</h2>
        <p className="text-slate-400 max-w-2xl mx-auto font-light text-lg font-sans">
          Cada componente é forjado com base em respostas biológicas. Nenhuma cor, margem ou animação está aqui para "enfeitar".
        </p>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {features.map((feature, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 0.6, delay: idx * 0.15, ease: "easeOut" }}
          >
            <TiltCard className={`rounded-2xl border ${feature.border} bg-slate-900/60 p-8 transition-colors h-full`}>
              <div className={`w-14 h-14 rounded-xl ${feature.bg} flex items-center justify-center mb-6 shadow-inner`}>
                <feature.icon className={`${feature.color} drop-shadow-md`} size={28} />
              </div>
              <h3 className="font-display text-2xl font-bold text-slate-100 mb-4 uppercase tracking-wide">{feature.title}</h3>
              <p className="text-slate-300 leading-relaxed font-light font-sans">
                {feature.description}
              </p>
            </TiltCard>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
