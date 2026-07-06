import React, { useState, useEffect, useRef } from 'react';
import { Terminal, RefreshCw, AlertCircle } from 'lucide-react';

import { authFetch, API_BASE } from '../lib/api';

export function SystemLogs() {
  const [logs, setLogs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await authFetch(`${API_BASE}/api/logs?lines=100`);
      const data = await res.json();
      setLogs(data.logs || []);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchLogs();
    
    let interval: ReturnType<typeof setInterval>;
    if (autoRefresh) {
      interval = setInterval(fetchLogs, 5000);
    }
    return () => clearInterval(interval);
  }, [autoRefresh]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="bg-slate-900 border border-slate-700/50 rounded-2xl p-6 shadow-2xl flex flex-col h-[500px]">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
          <Terminal className="text-blue-400" />
          Logs do Sistema (Live)
        </h2>
        
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-slate-400 cursor-pointer">
            <input 
              type="checkbox" 
              checked={autoRefresh} 
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded bg-slate-800 border-slate-600 text-blue-500 focus:ring-blue-500/50"
            />
            Auto-refresh
          </label>
          <button 
            onClick={fetchLogs}
            disabled={loading}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors"
          >
            <RefreshCw size={18} className={loading && !autoRefresh ? "animate-spin text-blue-400" : ""} />
          </button>
        </div>
      </div>
      
      <div 
        ref={scrollRef}
        className="flex-1 bg-[#0f172a] rounded-xl border border-slate-800 p-4 font-mono text-xs overflow-y-auto"
      >
        {logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-2">
            <AlertCircle />
            <span>Nenhum log encontrado ou arquivo vazio.</span>
          </div>
        ) : (
          logs.map((log, i) => {
            let colorClass = "text-slate-300";
            if (log.includes("ERROR")) colorClass = "text-red-400";
            if (log.includes("WARNING")) colorClass = "text-yellow-400";
            if (log.includes("INFO")) colorClass = "text-blue-300";
            if (log.includes("HOT LEAD")) colorClass = "text-red-500 font-bold bg-red-500/10 inline-block px-1 rounded";
            if (log.includes("✅")) colorClass = "text-green-400";
            if (log.includes("❌")) colorClass = "text-red-400";

            return (
              <div key={i} className={`mb-1 whitespace-pre-wrap ${colorClass}`}>
                {log}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
