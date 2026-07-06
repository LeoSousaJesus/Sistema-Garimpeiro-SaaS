import React, { useState } from 'react';
import { Shield, Loader2, Lock, UserPlus, LogIn } from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000');

type LoginModalProps = {
  onSuccess: (token: string) => void;
};

export function LoginModal({ onSuccess }: LoginModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === 'login') {
        const formData = new URLSearchParams();
        formData.append('username', username);
        formData.append('password', password);

        const res = await fetch(`${API_BASE}/api/auth/token`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: formData.toString()
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.detail || 'Falha na autenticação');
        }
        
        toast.success('Acesso liberado!');
        onSuccess(data.access_token);
      } else {
        const res = await fetch(`${API_BASE}/api/auth/register`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ username, password })
        });
        
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.detail || 'Falha ao registrar');
        }
        toast.success('Conta criada com sucesso! Faça login para entrar.');
        setMode('login');
        setPassword('');
      }
    } catch (e: any) {
      toast.error(e.message || 'Senha ou usuário inválidos');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-8"
      >
        <div className="flex flex-col items-center mb-8">
          <div className="p-4 bg-purple-500/20 rounded-full mb-4">
            {mode === 'login' ? (
              <Shield size={32} className="text-purple-400" />
            ) : (
              <UserPlus size={32} className="text-purple-400" />
            )}
          </div>
          <h2 className="text-2xl font-bold text-slate-100 tracking-tight uppercase">
            {mode === 'login' ? 'Acesso Restrito' : 'Criar Conta'}
          </h2>
          <p className="text-slate-400 text-sm mt-2 text-center">
            {mode === 'login' 
              ? 'Digite suas credenciais para acessar o painel de comando do Garimpeiro.'
              : 'Registre um novo tenant no sistema Garimpeiro.'}
          </p>
        </div>

        <div className="flex justify-center gap-4 mb-6">
          <button 
            type="button" 
            onClick={() => { setMode('login'); setPassword(''); }}
            className={`text-sm font-semibold transition-colors pb-1 border-b-2 ${mode === 'login' ? 'text-purple-400 border-purple-400' : 'text-slate-500 border-transparent hover:text-slate-300'}`}
          >
            Fazer Login
          </button>
          <button 
            type="button" 
            onClick={() => { setMode('register'); setPassword(''); }}
            className={`text-sm font-semibold transition-colors pb-1 border-b-2 ${mode === 'register' ? 'text-purple-400 border-purple-400' : 'text-slate-500 border-transparent hover:text-slate-300'}`}
          >
            Criar Conta
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Usuário</label>
            <input 
              type="text" 
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-slate-100 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Senha</label>
            <div className="relative">
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-slate-100 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all"
                required
              />
              <Lock size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500" />
            </div>
          </div>
          
          <button 
            type="submit" 
            disabled={loading}
            className="w-full bg-purple-600 hover:bg-purple-500 text-white font-bold py-3 rounded-xl mt-4 flex items-center justify-center gap-2 transition-colors disabled:opacity-50 shadow-lg shadow-purple-600/20"
          >
            {loading ? <Loader2 size={20} className="animate-spin" /> : mode === 'login' ? (
              <><LogIn size={20} /> Entrar no Sistema</>
            ) : (
              <><UserPlus size={20} /> Registrar Conta</>
            )}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
