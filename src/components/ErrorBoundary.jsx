import React from 'react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected error occurred.' };
  }

  componentDidCatch(error) {
    // Keep minimal diagnostic output without leaking secrets
    console.error('Q Planner runtime boundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            background: 'var(--bg)',
          }}
        >
          <div className="card" style={{ maxWidth: 460, textAlign: 'center', padding: 32 }}>
            <h1 style={{ fontSize: 32, marginBottom: 10 }}>Something went quietly wrong</h1>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 20, fontSize: 14 }}>
              {this.state.message}
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => window.location.reload()}
            >
              Reload Q Planner
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
