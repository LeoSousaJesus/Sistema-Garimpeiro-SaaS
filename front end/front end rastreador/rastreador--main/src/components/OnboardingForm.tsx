import { motion, AnimatePresence } from 'motion/react';
import React, { useState } from 'react';
import { Building2, Mail, CheckCircle, ArrowRight } from 'lucide-react';

export function OnboardingForm() {
  const [step, setStep] = useState(1);
  const [cnpj, setCnpj] = useState('');
  const [loading, setLoading] = useState(false);
  const [companyData, setCompanyData] = useState<{ razao_social?: string; fantasia?: string } | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const formatCNPJ = (value: string) => {
    return value
      .replace(/\D/g, '')
      .replace(/^(\d{2})(\d)/, '$1.$2')
      .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1/$2')
      .replace(/(\d{4})(\d)/, '$1-$2')
      .slice(0, 18);
  };

  const handleCnpjChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCnpj(formatCNPJ(e.target.value));
  };

  const [errorMsg, setErrorMsg] = useState('');

  const validarCNPJ = (cnpj: string) => {
    cnpj = cnpj.replace(/[^\d]+/g, '');
    if (cnpj.length !== 14) return false;
    if (/^(\d)\1+$/.test(cnpj)) return false;
    
    let tamanho = cnpj.length - 2;
    let numeros = cnpj.substring(0, tamanho);
    let digitos = cnpj.substring(tamanho);
    let soma = 0;
    let pos = tamanho - 7;
    
    for (let i = tamanho; i >= 1; i--) {
      soma += parseInt(numeros.charAt(tamanho - i)) * pos--;
      if (pos < 2) pos = 9;
    }
    
    let resultado = soma % 11 < 2 ? 0 : 11 - (soma % 11);
    if (resultado !== parseInt(digitos.charAt(0))) return false;
    
    tamanho = tamanho + 1;
    numeros = cnpj.substring(0, tamanho);
    soma = 0;
    pos = tamanho - 7;
    
    for (let i = tamanho; i >= 1; i--) {
      soma += parseInt(numeros.charAt(tamanho - i)) * pos--;
      if (pos < 2) pos = 9;
    }
    
    resultado = soma % 11 < 2 ? 0 : 11 - (soma % 11);
    if (resultado !== parseInt(digitos.charAt(1))) return false;
    
    return true;
  };

  const fetchCompanyData = async () => {
    const rawCnpj = cnpj.replace(/\D/g, '');
    if (rawCnpj.length !== 14) return;
    
    if (!validarCNPJ(rawCnpj)) {
      setErrorMsg('O CNPJ digitado é inválido. Verifique os números.');
      return;
    }
    
    setLoading(true);
    setErrorMsg('');
    try {
      // Usando API do MinhaReceita que é mais estável e não bloqueia requisições (evitando o Erro 403)
      const res = await fetch(`https://minhareceita.org/${rawCnpj}`);
      
      if (!res.ok) {
        throw new Error('CNPJ não encontrado na Receita Federal.');
      }
      
      const data = await res.json();
      if (data && data.razao_social) {
        setCompanyData(data);
        // IMPORTANTE: Não alteramos o 'loading' para false aqui.
        // Se mudarmos, o React tentará re-renderizar o botão da Etapa 1 enquanto 
        // a biblioteca de animação (Framer Motion) está removendo ele da tela.
        // Isso causava a "Tela Vermelha de Falha" (NotFoundError: removeChild).
        setStep(2);
        return; 
      } else {
        throw new Error('Dados da empresa não encontrados.');
      }
    } catch (error: any) {
      setErrorMsg(error.message || 'Erro ao conectar à internet para buscar o CNPJ.');
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      fetchCompanyData();
    } else if (step === 2) {
      setLoading(true);
      try {
        // Register the user
        const resReg = await fetch(`${import.meta.env.VITE_API_URL || (import.meta.env.VITE_API_URL || 'http://localhost:8000')}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: email, password: password })
        });
        
        if (!resReg.ok) {
           const err = await resReg.json();
           throw new Error(err.detail || 'Erro ao registrar');
        }

        // Login the user to get token
        const formData = new URLSearchParams();
        formData.append('username', email);
        formData.append('password', password);
        const resToken = await fetch(`${import.meta.env.VITE_API_URL || (import.meta.env.VITE_API_URL || 'http://localhost:8000')}/api/auth/token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: formData
        });
        
        if (!resToken.ok) throw new Error('Erro ao fazer login após registro');
        const data = await resToken.json();
        localStorage.setItem('dominus_token', data.access_token);
        
        setStep(3); // Success!
        setTimeout(() => {
           window.location.href = '/painel';
        }, 2000);
      } catch (error: any) {
        setErrorMsg(error.message || 'Ocorreu um erro.');
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <section className="px-6 py-24 max-w-3xl mx-auto relative z-20">
      <div className="rounded-3xl border border-white/5 bg-slate-900/60 backdrop-blur-xl p-8 md:p-12 shadow-[0_0_50px_rgba(0,0,0,0.5)]">
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="text-center"
            >
              <div className="w-16 h-16 rounded-full bg-blue-500/10 flex items-center justify-center mx-auto mb-6">
                <Building2 className="text-blue-500" size={32} />
              </div>
              <h2 className="font-display text-3xl font-bold text-slate-50 mb-2 tracking-tight uppercase">Diagnóstico Corporativo</h2>
              <p className="text-slate-400 mb-8 font-sans">Insira o CNPJ da sua empresa para análise do algoritmo.</p>
              
              <form onSubmit={handleSubmit} className="max-w-md mx-auto relative">
                <input 
                  type="text" 
                  value={cnpj}
                  onChange={handleCnpjChange}
                  placeholder="00.000.000/0000-00"
                  className="w-full bg-slate-950 border border-white/10 rounded-xl px-6 py-4 text-center text-xl text-slate-100 font-mono focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all placeholder:text-slate-700"
                  required
                />
                <button 
                  type="submit"
                  disabled={loading || cnpj.length < 18}
                  className="mt-6 w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-4 rounded-xl transition-colors flex items-center justify-center gap-2 uppercase tracking-widest disabled:opacity-50 min-h-[56px]"
                >
                  <div className={loading ? "block" : "hidden"}>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  </div>
                  <div className={loading ? "hidden" : "flex items-center justify-center gap-2"}>
                    Prosseguir <ArrowRight size={18} />
                  </div>
                </button>
                <p className={`text-sm font-bold mt-4 animate-pulse ${errorMsg ? 'text-red-400' : 'opacity-0 select-none'}`}>
                  {errorMsg || '_'}
                </p>
              </form>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="text-center"
            >
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500/10 border border-emerald-500/20 mb-6">
                <CheckCircle className="text-emerald-500" size={16} />
                <span className="text-emerald-400 text-sm font-bold uppercase tracking-wider font-mono">Dados Encontrados</span>
              </div>
              
              <h2 className="font-display text-2xl font-bold text-slate-50 mb-2">{companyData?.fantasia || companyData?.razao_social || "Sua Empresa"}</h2>
              <p className="text-slate-400 mb-8 font-sans">Para onde devemos enviar a proposta de neutralização de perdas?</p>
              
              <form onSubmit={handleSubmit} className="max-w-md mx-auto space-y-4">
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={20} />
                  <input 
                    type="email" 
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu@emailcorporativo.com.br"
                    className="w-full bg-slate-950 border border-white/10 rounded-xl pl-12 pr-6 py-4 text-slate-100 font-sans focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 transition-all"
                    required
                  />
                </div>
                <div className="relative">
                  <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={20} />
                  <input 
                    type="password" 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Crie uma senha forte"
                    className="w-full bg-slate-950 border border-white/10 rounded-xl pl-12 pr-6 py-4 text-slate-100 font-sans focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 transition-all"
                    required
                  />
                </div>
                <button 
                  type="submit"
                  disabled={loading}
                  className="mt-6 w-full bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-bold py-4 rounded-xl shadow-[0_0_20px_rgba(16,185,129,0.3)] hover:shadow-[0_0_40px_rgba(16,185,129,0.5)] transition-all flex items-center justify-center gap-2 uppercase tracking-widest disabled:opacity-50"
                >
                  {loading ? 'Criando Conta...' : 'Criar Conta e Acessar Painel'}
                </button>
                <p className={`text-sm font-bold mt-4 animate-pulse ${errorMsg ? 'text-red-400' : 'opacity-0 select-none'}`}>
                  {errorMsg || '_'}
                </p>
              </form>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-8"
            >
              <div className="w-20 h-20 rounded-full bg-emerald-500/20 flex items-center justify-center mx-auto mb-6">
                <CheckCircle className="text-emerald-500" size={40} />
              </div>
              <h2 className="font-display text-3xl font-bold text-slate-50 mb-4 uppercase">Acesso Liberado</h2>
              <p className="text-slate-400 font-sans">
                Conta criada com sucesso para <strong>{email}</strong>. 
                Redirecionando para o seu Painel Dominus...
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
