import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 flex items-center justify-center bg-[#060608] text-[#ece5d8] p-6">
          <div className="max-w-md w-full bg-[#110e0c] border border-[#3d3127] rounded-lg p-6 text-center">
            <h1 className="font-display text-2xl font-bold mb-2">
              Hollow Manor — Session Interrupted
            </h1>
            <p className="text-xs text-[#a89f91] mb-5 break-words">
              {this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium bg-[#8b1e1e] hover:bg-[#a12525] text-white rounded-md cursor-pointer"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
