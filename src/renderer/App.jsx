import React, { useState, useEffect } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { useSelector } from 'react-redux';

// Pages
import Login from './pages/Login.jsx';
import DailyTransactions from './pages/DailyTransactions.jsx';
import FixedExpenses from './pages/FixedExpenses.jsx';
import SavingsTracker from './pages/SavingsTracker.jsx';
import AnalysisAdvice from './pages/AnalysisAdvice.jsx';
import Settings from './pages/Settings.jsx';
import Debts from './pages/Debts.jsx';
import Home from './pages/Home.jsx';

// Components
import Sidebar from './components/Sidebar.jsx';
import PinLock from './components/PinLock.jsx';
import BottomNavbar from './components/BottomNavbar.jsx';

export default function App() {
  const { isAuthenticated, pinRequired, pinVerified } = useSelector(state => state.user);
  const { theme } = useSelector(state => state.settings);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-bs-theme', theme.includes('light') ? 'light' : 'dark');
  }, [theme]);

  // 0. Environment Gate (Ensure running inside Electron)
  if (!window.api) {
    const isElectron = navigator.userAgent.toLowerCase().includes('electron');
    return (
      <div className="d-flex align-items-center justify-content-center min-vh-100 px-3" style={{ backgroundColor: '#0f172a', color: '#f8fafc', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
        <div className="card text-center p-5 shadow-lg border-0" style={{ maxWidth: '500px', backgroundColor: '#1e293b', borderRadius: '16px' }}>
          <div className="d-inline-flex align-items-center justify-content-center bg-danger bg-opacity-10 text-danger p-4 rounded-circle mb-4" style={{ width: '80px', height: '80px', margin: '0 auto' }}>
            <i className="bi bi-window-x" style={{ fontSize: '2.5rem' }}></i>
          </div>
          {isElectron ? (
            <>
              <h3 className="fw-bold mb-3" style={{ color: '#f1f5f9' }}>Desktop Bridge Failed</h3>
              <p className="text-muted mb-4" style={{ fontSize: '0.95rem', lineHeight: '1.6' }}>
                You are running inside the Electron window, but the desktop bridge (preload script) failed to load.
              </p>
              <div className="text-start p-3 mb-4 rounded-3" style={{ backgroundColor: '#0f172a', fontSize: '0.85rem', color: '#cbd5e1', border: '1px solid #334155' }}>
                <div className="fw-bold text-danger mb-2"><i className="bi bi-bug-fill me-1"></i> Technical Details:</div>
                <ul className="mb-0 ps-3">
                  <li className="mb-1"><strong>Environment:</strong> Electron App</li>
                  <li className="mb-1"><strong>Error:</strong> <code>window.api</code> is undefined</li>
                  <li>Please check the DevTools Console (press F12 or Ctrl+Shift+I) for errors in <code>preload.js</code>.</li>
                </ul>
              </div>
            </>
          ) : (
            <>
              <h3 className="fw-bold mb-3" style={{ color: '#f1f5f9' }}>Desktop App Not Detected</h3>
              <p className="text-muted mb-4" style={{ fontSize: '0.95rem', lineHeight: '1.6' }}>
                This application is designed as a secure, offline-first <strong>Desktop Application</strong> and cannot run directly inside a standard web browser.
              </p>
              <div className="text-start p-3 mb-4 rounded-3" style={{ backgroundColor: '#0f172a', fontSize: '0.85rem', color: '#cbd5e1', border: '1px solid #334155' }}>
                <div className="fw-bold text-warning mb-2"><i className="bi bi-lightbulb-fill me-1"></i> How to run:</div>
                <ol className="mb-0 ps-3">
                  <li className="mb-1">Close this browser tab.</li>
                  <li className="mb-1">Go to the project folder on your Desktop: <br /><code className="text-info">Smart Budget</code></li>
                  <li>Double-click the <strong><code className="text-success">start.bat</code></strong> file to launch the application window.</li>
                </ol>
              </div>
            </>
          )}
          <p className="text-muted small mb-0">
            The developer server is running, but you must interact with the application through the Desktop window that automatically opens.
          </p>
        </div>
      </div>
    );
  }

  // 1. Authentication Gate
  if (!isAuthenticated) {
    return <Login />;
  }

  // 2. PIN Lock Verification Gate
  if (pinRequired && !pinVerified) {
    return <PinLock />;
  }

  return (
    <HashRouter>
      <div className="app-container">
        {/* App Sidebar Navigation */}
        <Sidebar collapsed={sidebarCollapsed} setCollapsed={setSidebarCollapsed} />
        
        {/* App Main Body Viewport */}
        <div className={`main-content ${sidebarCollapsed ? 'collapsed' : ''}`}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/daily" element={<DailyTransactions />} />
            <Route path="/fixed-expenses" element={<FixedExpenses />} />
            <Route path="/savings" element={<SavingsTracker />} />
            <Route path="/analysis-advice" element={<AnalysisAdvice />} />
            <Route path="/debts" element={<Debts />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
        </div>

        {/* Mobile Bottom Navigation Bar */}
        <BottomNavbar />
      </div>
    </HashRouter>
  );
}
