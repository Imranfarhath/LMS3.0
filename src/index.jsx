import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import ErrorBoundary from './Components/ErrorBoundary';
import reportWebVitals from './reportWebVitals';

// Show errors that happen before React mounts (e.g. during import)
window.addEventListener('error', (e) => {
  const root = document.getElementById('root');
  if (root && root.innerHTML === '') {
    root.innerHTML = `
      <div style="padding:2rem;font-family:system-ui,sans-serif;max-width:600px;margin:2rem auto;background:#fff5f5;border:1px solid #feb2b2;border-radius:8px;">
        <h1 style="color:#c53030;">Failed to load app</h1>
        <p><strong>${e.message || 'Unknown error'}</strong></p>
        <p style="font-size:12px;color:#666;">Check the browser console (F12) for details.</p>
      </div>
    `;
  }
});

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
reportWebVitals();
