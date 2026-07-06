import React from 'react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6 text-slate-50 font-sans">
          <div className="bg-red-900/20 border border-red-500/30 p-8 rounded-xl max-w-2xl w-full">
            <h1 className="text-2xl font-bold text-red-400 mb-4 uppercase flex items-center gap-2">
              ⚠️ Falha Crítica na Interface
            </h1>
            <p className="mb-4 text-slate-300">
              O sistema encontrou um erro inesperado. Por favor, tire um print desta tela e envie para o suporte.
            </p>
            <pre className="bg-slate-950 p-4 rounded-lg overflow-x-auto text-xs font-mono text-red-300 border border-red-500/10">
              {this.state.error?.message}
              {'\n\n'}
              {this.state.error?.stack}
            </pre>
            <button 
              onClick={() => window.location.reload()} 
              className="mt-6 px-6 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg font-bold"
            >
              Reiniciar Sistema
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
