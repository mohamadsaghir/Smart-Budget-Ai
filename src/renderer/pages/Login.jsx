import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import { setUser } from '../store/slices/userSlice';
import { setSettings } from '../store/slices/settingsSlice';

export default function Login() {
  const dispatch = useDispatch();
  const [isRegistering, setIsRegistering] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const resetForm = () => {
    setUsername('');
    setPassword('');
    setConfirmPassword('');
    setError('');
    setSuccessMsg('');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Please fill in all fields.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await window.api.login(username.trim(), password);
      if (res.success) {
        // Load settings immediately on login
        const settingsRes = await window.api.getSettings(res.userId);
        if (settingsRes.success) {
          dispatch(setSettings(settingsRes.settings));
        }
        dispatch(setUser({
          userId: res.userId,
          username: res.username,
          pinRequired: res.pinRequired
        }));
      } else {
        setError(res.error || 'Invalid credentials.');
      }
    } catch (err) {
      setError('Login connection failed: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password || !confirmPassword) {
      setError('Please fill in all fields.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 4) {
      setError('Password must be at least 4 characters long.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await window.api.register(username.trim(), password);
      if (res.success) {
        setSuccessMsg('Registration successful! Logging you in...');
        setTimeout(async () => {
          const settingsRes = await window.api.getSettings(res.userId);
          if (settingsRes.success) {
            dispatch(setSettings(settingsRes.settings));
          }
          dispatch(setUser({
            userId: res.userId,
            username: res.username,
            pinRequired: false
          }));
        }, 1200);
      } else {
        setError(res.error || 'Registration failed.');
      }
    } catch (err) {
      setError('Registration connection failed: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="d-flex align-items-center justify-content-center min-vh-100" style={{ backgroundColor: 'var(--bg-primary)' }}>
      <div className="card shadow-lg border-0 p-4 animate-fade-in" style={{ width: '420px', backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-lg)' }}>
        <div className="text-center mb-4">
          <div className="d-inline-flex align-items-center justify-content-center bg-info bg-opacity-10 text-info p-3 rounded-circle mb-3">
            <i className="bi bi-wallet2" style={{ fontSize: '2.5rem' }}></i>
          </div>
          <h2 className="fw-extrabold" style={{ fontFamily: 'var(--font-display)' }}>Smart Budget AI</h2>
          <p className="text-muted small">Your Offline-First Personal Finance Manager</p>
        </div>

        {error && (
          <div className="alert alert-danger py-2 px-3 small border-0 text-center" style={{ borderRadius: 'var(--radius-sm)' }}>
            <i className="bi bi-exclamation-triangle-fill me-2"></i>
            {error}
          </div>
        )}

        {successMsg && (
          <div className="alert alert-success py-2 px-3 small border-0 text-center" style={{ borderRadius: 'var(--radius-sm)' }}>
            <i className="bi bi-check-circle-fill me-2"></i>
            {successMsg}
          </div>
        )}

        {!isRegistering ? (
          <form onSubmit={handleLogin}>
            <div className="mb-3">
              <label className="form-label small text-muted fw-bold text-uppercase">Username</label>
              <div className="input-group">
                <span className="input-group-text bg-secondary border-0"><i className="bi bi-person text-muted"></i></span>
                <input 
                  type="text" 
                  className="form-control" 
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username" 
                  disabled={loading}
                />
              </div>
            </div>

            <div className="mb-4">
              <label className="form-label small text-muted fw-bold text-uppercase">Password</label>
              <div className="input-group">
                <span className="input-group-text bg-secondary border-0"><i className="bi bi-lock text-muted"></i></span>
                <input 
                  type="password" 
                  className="form-control" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password" 
                  disabled={loading}
                />
              </div>
            </div>

            <button type="submit" className="btn btn-gradient w-100 py-2.5 fw-bold" style={{ borderRadius: 'var(--radius-sm)' }} disabled={loading}>
              {loading ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                  Signing in...
                </>
              ) : 'Sign In'}
            </button>

            <div className="text-center mt-4">
              <span className="text-muted small">Don't have an account? </span>
              <button 
                type="button" 
                className="btn btn-link text-info p-0 small fw-bold text-decoration-none"
                onClick={() => { setIsRegistering(true); resetForm(); }}
                disabled={loading}
              >
                Create Account
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleRegister}>
            <div className="mb-3">
              <label className="form-label small text-muted fw-bold text-uppercase">Username</label>
              <div className="input-group">
                <span className="input-group-text bg-secondary border-0"><i className="bi bi-person text-muted"></i></span>
                <input 
                  type="text" 
                  className="form-control" 
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Create username" 
                  disabled={loading}
                />
              </div>
            </div>

            <div className="mb-3">
              <label className="form-label small text-muted fw-bold text-uppercase">Password</label>
              <div className="input-group">
                <span className="input-group-text bg-secondary border-0"><i className="bi bi-lock text-muted"></i></span>
                <input 
                  type="password" 
                  className="form-control" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create password" 
                  disabled={loading}
                />
              </div>
            </div>

            <div className="mb-4">
              <label className="form-label small text-muted fw-bold text-uppercase">Confirm Password</label>
              <div className="input-group">
                <span className="input-group-text bg-secondary border-0"><i className="bi bi-shield-check text-muted"></i></span>
                <input 
                  type="password" 
                  className="form-control" 
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm password" 
                  disabled={loading}
                />
              </div>
            </div>

            <button type="submit" className="btn btn-gradient w-100 py-2.5 fw-bold" style={{ borderRadius: 'var(--radius-sm)' }} disabled={loading}>
              {loading ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                  Registering...
                </>
              ) : 'Register'}
            </button>

            <div className="text-center mt-4">
              <span className="text-muted small">Already have an account? </span>
              <button 
                type="button" 
                className="btn btn-link text-info p-0 small fw-bold text-decoration-none"
                onClick={() => { setIsRegistering(false); resetForm(); }}
                disabled={loading}
              >
                Sign In
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
