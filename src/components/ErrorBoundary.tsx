import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'Terjadi gangguan pada aplikasi.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed.error) {
        readable = `Akses data ditolak atau gagal (${parsed.operationType ?? 'operasi'} pada ${parsed.path ?? 'dokumen'}): ${parsed.error}`;
      }
    } catch {
      // keep original message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error) {
    console.error('MOVE ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F7FC] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E8E4F3] rounded-2xl p-8">
            <p className="text-xs font-medium text-violet-800 mb-2">Pemulihan Sistem MOVE</p>
            <h1 className="text-xl font-bold text-[#171326] mb-3">
              Terjadi kendala saat memproses data
            </h1>
            <p className="text-sm text-[#57506B] leading-relaxed mb-6 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="px-4 py-2.5 bg-[#5B21B6] text-white text-sm font-medium rounded-lg hover:bg-[#4C1D95] transition-colors cursor-pointer"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
