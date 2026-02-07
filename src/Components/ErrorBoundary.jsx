import React from 'react';

class ErrorBoundary extends React.Component {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('App error:', error, errorInfo);
  }
        
  render() {
    if (this.state.hasError) {
      const err = this.state.error;
      return (
        <div style={{
          padding: '2rem',
          fontFamily: 'system-ui, sans-serif',
          maxWidth: '600px',
          margin: '2rem auto',
          background: '#fff5f5',
          border: '1px solid #feb2b2',
          borderRadius: '8px',
        }}>
          <h1 style={{ color: '#c53030', marginBottom: '1rem' }}>Something went wrong</h1>
          <p style={{ color: '#742a2a', marginBottom: '0.5rem' }}>
            <strong>{err?.name || 'Error'}:</strong> {err?.message || String(err)}
          </p>
          {err?.stack && (
            <pre style={{
              fontSize: '12px',
              overflow: 'auto',
              padding: '1rem',
              background: '#fff',
              border: '1px solid #e2e8f0',
              borderRadius: '4px',
              marginTop: '1rem',
            }}>
              {err.stack}
            </pre>
          )}
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, error: null })}
            style={{
              marginTop: '1rem',
              padding: '0.5rem 1rem',
              background: '#E91E63',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
            }}
          >
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
