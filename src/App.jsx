import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import LoginPage from './Components/LoginPage';
import "./index.css";

const Dashboard = lazy(() => import('./Components/DashBoard'));

const App = () => {
  return (
    <Router>
      <Suspense fallback={
        <div style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'Poppins, sans-serif',
          background: 'linear-gradient(135deg, #fce4ec 0%, #fff3e0 100%)',
        }}>
          <div>Loading...</div>
        </div>
      }>
        <Routes>
          <Route path="/" element={<LoginPage />} />
          <Route path="/dashboard" element={<Dashboard />} />
        </Routes>
      </Suspense>
    </Router>
  );
};

export default App;

