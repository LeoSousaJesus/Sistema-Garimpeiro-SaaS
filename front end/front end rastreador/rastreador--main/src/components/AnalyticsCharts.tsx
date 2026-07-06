import React from 'react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Legend
} from 'recharts';
import { TiltCard } from './TiltCard';
import { TrendingUp, Activity, PieChart } from 'lucide-react';

const mockFunnelData = [
  { name: 'Novos', leads: 400 },
  { name: 'Enriquecidos', leads: 300 },
  { name: 'Contato Feito', leads: 200 },
  { name: 'Em Conversa', leads: 150 },
  { name: 'Reunião', leads: 80 },
  { name: 'Proposta', leads: 40 },
  { name: 'Fechado', leads: 20 },
];

const mockGrowthData = [
  { name: 'Seg', leads: 40, qualificados: 24 },
  { name: 'Ter', leads: 30, qualificados: 13 },
  { name: 'Qua', leads: 55, qualificados: 38 },
  { name: 'Qui', leads: 45, qualificados: 28 },
  { name: 'Sex', leads: 60, qualificados: 43 },
  { name: 'Sab', leads: 20, qualificados: 5 },
  { name: 'Dom', leads: 10, qualificados: 2 },
];

export function AnalyticsCharts() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Gráfico de Crescimento (Área) */}
        <TiltCard className="rounded-2xl border border-white/5 bg-slate-900/60 backdrop-blur-xl p-6 shadow-xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-blue-500/20 rounded-lg">
              <TrendingUp className="text-blue-400" size={20} />
            </div>
            <h3 className="text-lg font-bold text-slate-100 uppercase tracking-wide">Crescimento Semanal</h3>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={mockGrowthData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorLeads" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorQuali" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="name" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f8fafc', borderRadius: '8px' }}
                  itemStyle={{ color: '#e2e8f0' }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '20px' }} />
                <Area type="monotone" dataKey="leads" name="Total Capturado" stroke="#3b82f6" fillOpacity={1} fill="url(#colorLeads)" />
                <Area type="monotone" dataKey="qualificados" name="Qualificados" stroke="#10b981" fillOpacity={1} fill="url(#colorQuali)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </TiltCard>

        {/* Gráfico de Funil (Barra Horizontal) */}
        <TiltCard className="rounded-2xl border border-white/5 bg-slate-900/60 backdrop-blur-xl p-6 shadow-xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-purple-500/20 rounded-lg">
              <Activity className="text-purple-400" size={20} />
            </div>
            <h3 className="text-lg font-bold text-slate-100 uppercase tracking-wide">Conversão do Funil</h3>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={mockFunnelData} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                <XAxis type="number" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis dataKey="name" type="category" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} width={100} />
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={true} vertical={false} />
                <Tooltip 
                  cursor={{fill: '#1e293b'}} 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f8fafc', borderRadius: '8px' }}
                />
                <Bar dataKey="leads" fill="#a855f7" name="Qtd Leads" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </TiltCard>
      </div>
      
      {/* Cards de Métricas Adicionais */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
         <div className="bg-gradient-to-br from-indigo-900/50 to-slate-900/50 border border-indigo-500/30 p-6 rounded-2xl flex items-center gap-4">
            <div className="p-4 bg-indigo-500/20 rounded-xl text-indigo-400"><PieChart size={32} /></div>
            <div>
               <p className="text-indigo-300/70 text-xs font-bold uppercase tracking-wider mb-1">Custo de Aquisição (CAC)</p>
               <h4 className="text-2xl font-bold text-white">R$ 0,00</h4>
               <p className="text-xs text-emerald-400 mt-1">100% Orgânico Autônomo</p>
            </div>
         </div>
         <div className="bg-gradient-to-br from-emerald-900/50 to-slate-900/50 border border-emerald-500/30 p-6 rounded-2xl flex items-center gap-4">
            <div className="p-4 bg-emerald-500/20 rounded-xl text-emerald-400"><TrendingUp size={32} /></div>
            <div>
               <p className="text-emerald-300/70 text-xs font-bold uppercase tracking-wider mb-1">Valor do Pipeline</p>
               <h4 className="text-2xl font-bold text-white">R$ 2.450.000</h4>
               <p className="text-xs text-emerald-400 mt-1">Baseado no capital social mapeado</p>
            </div>
         </div>
         <div className="bg-gradient-to-br from-amber-900/50 to-slate-900/50 border border-amber-500/30 p-6 rounded-2xl flex items-center gap-4">
            <div className="p-4 bg-amber-500/20 rounded-xl text-amber-400"><Activity size={32} /></div>
            <div>
               <p className="text-amber-300/70 text-xs font-bold uppercase tracking-wider mb-1">Tempo Médio Resposta IA</p>
               <h4 className="text-2xl font-bold text-white">4.2s</h4>
               <p className="text-xs text-amber-400 mt-1">Tempo real de negociação no WhatsApp</p>
            </div>
         </div>
      </div>
    </div>
  );
}
