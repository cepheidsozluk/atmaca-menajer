import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Beklenmeyen bir hata oluştu.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary:', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen bg-[#06130e] text-[#eef7f2] flex items-center justify-center p-6">
        <div className="game-panel rounded-3xl p-6 max-w-md w-full text-center space-y-4">
          <h2 className="font-display text-[34px] leading-none text-[#ffd24a] m-0">
            Bir Sorun Oluştu
          </h2>
          <p className="text-xs text-[#8fb0a0] break-words m-0">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="game-btn-gold font-bold text-xs px-5 py-2.5 rounded-full"
          >
            Sayfayı Yenile
          </button>
        </div>
      </div>
    );
  }
}
