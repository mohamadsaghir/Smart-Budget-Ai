import React, { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { setSettings, updateTheme, updateCurrency } from '../store/slices/settingsSlice';

export default function Settings() {
  const dispatch = useDispatch();
  const { userId } = useSelector(state => state.user);
  
  // Local states matching Redux
  const [currencyVal, setCurrencyVal] = useState('USD');
  const [themeVal, setThemeVal] = useState('dark');
  const [openaiKeyVal, setOpenaiKeyVal] = useState('');
  const [showKey, setShowKey] = useState(false);

  // PIN settings state
  const [pinEnabledVal, setPinEnabledVal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');

  // Status indicators
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Notifications State
  const [notifications, setNotifications] = useState([]);

  const loadSettings = async () => {
    if (!userId) return;
    try {
      const res = await window.api.getSettings(userId);
      if (res.success) {
        const s = res.settings;
        setCurrencyVal(s.currency);
        setThemeVal(s.theme);
        setOpenaiKeyVal(s.openai_key || '');
        setPinEnabledVal(s.pin_enabled === 1);
        dispatch(setSettings(s));
      }
    } catch (e) {
      console.error('Failed to load settings:', e);
    }
  };

  const loadNotifications = async () => {
    if (!userId) return;
    try {
      const res = await window.api.getNotifications(userId);
      if (res.success) {
        setNotifications(res.notifications || []);
      }
    } catch (e) {
      console.error('Failed to load notifications in settings:', e);
    }
  };

  const handleMarkRead = async (id) => {
    try {
      const res = await window.api.markNotificationRead(id);
      if (res.success) {
        loadNotifications();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const unread = notifications.filter(n => n.is_read === 0);
      for (const n of unread) {
        await window.api.markNotificationRead(n.id);
      }
      loadNotifications();
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadSettings();
    loadNotifications();
  }, [userId]);

  const handleSaveGeneralSettings = async (e) => {
    e.preventDefault();
    setLoading(true);
    setSuccessMsg('');
    setErrorMsg('');

    try {
      const res = await window.api.updateSettings(userId, {
        currency: currencyVal,
        theme: themeVal,
        openai_key: openaiKeyVal
      });

      if (res.success) {
        dispatch(updateCurrency(currencyVal));
        dispatch(updateTheme(themeVal));
        setSuccessMsg('Settings successfully updated!');
      } else {
        setErrorMsg(res.error || 'Failed to update settings.');
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleTogglePin = async () => {
    // If turning off:
    if (pinEnabledVal) {
      if (confirm('Are you sure you want to disable PIN lock?')) {
        try {
          const res = await window.api.setPin(userId, '', false);
          if (res.success) {
            setPinEnabledVal(false);
            setPinInput('');
            setConfirmPinInput('');
            setSuccessMsg('PIN lock disabled.');
          }
        } catch (e) {
          setErrorMsg(e.message);
        }
      }
    } else {
      // If turning on, we need PIN entry
      if (pinInput.length !== 4 || isNaN(pinInput)) {
        setErrorMsg('PIN must be exactly 4 digits.');
        return;
      }
      if (pinInput !== confirmPinInput) {
        setErrorMsg('PINs do not match.');
        return;
      }

      try {
        const res = await window.api.setPin(userId, pinInput, true);
        if (res.success) {
          setPinEnabledVal(true);
          setPinInput('');
          setConfirmPinInput('');
          setSuccessMsg('PIN lock enabled successfully!');
          setErrorMsg('');
        }
      } catch (e) {
        setErrorMsg(e.message);
      }
    }
  };

  const handleExportBackup = async () => {
    setSuccessMsg('');
    setErrorMsg('');
    try {
      const res = await window.api.exportBackup(userId);
      if (res.success) {
        setSuccessMsg(`Backup exported successfully to: ${res.filePath}`);
      } else if (res.error !== 'Export canceled by user.') {
        setErrorMsg(res.error);
      }
    } catch (e) {
      setErrorMsg('Backup failed: ' + e.message);
    }
  };

  const handleImportBackup = async () => {
    setSuccessMsg('');
    setErrorMsg('');
    if (confirm('Importing data will OVERWRITE all your current transactions, savings, and settings. Are you sure you want to proceed?')) {
      try {
        const res = await window.api.importBackup(userId);
        if (res.success) {
          setSuccessMsg('Backup imported successfully! Reloading...');
          setTimeout(() => {
            window.location.reload();
          }, 1500);
        } else if (res.error !== 'Import canceled by user.') {
          setErrorMsg(res.error);
        }
      } catch (e) {
        setErrorMsg('Import failed: ' + e.message);
      }
    }
  };

  const handleResetDatabase = async () => {
    setSuccessMsg('');
    setErrorMsg('');
    if (confirm('CRITICAL: This will permanently delete all your incomes, expenses, budgets, debts, and goals. This action CANNOT be undone. Are you absolutely sure?')) {
      const doubleCheck = prompt('To confirm deletion, please type "DELETE" below:');
      if (doubleCheck === 'DELETE') {
        try {
          const res = await window.api.resetDatabase(userId);
          if (res.success) {
            setSuccessMsg('Database cleared successfully! Reloading application...');
            setTimeout(() => {
              window.location.reload();
            }, 1500);
          }
        } catch (e) {
          setErrorMsg('Reset failed: ' + e.message);
        }
      } else {
        setErrorMsg('Reset cancelled. Confirmation phrase did not match.');
      }
    }
  };

  return (
    <div className="container-fluid animate-fade-in p-0">
      {/* Header Panel */}
      <div className="mb-4">
        <h1 className="fw-extrabold text-white mb-0" style={{ fontFamily: 'var(--font-display)' }}>App Settings</h1>
        <p className="text-muted mb-0">Configure regional preferences, security PINs, backups, and AI connections</p>
      </div>

      {successMsg && (
        <div className="alert alert-success py-2.5 px-3 border-0 text-center mb-4" style={{ borderRadius: 'var(--radius-sm)' }}>
          <i className="bi bi-check-circle-fill me-2"></i>
          {successMsg}
        </div>
      )}

      {errorMsg && (
        <div className="alert alert-danger py-2.5 px-3 border-0 text-center mb-4" style={{ borderRadius: 'var(--radius-sm)' }}>
          <i className="bi bi-exclamation-triangle-fill me-2"></i>
          {errorMsg}
        </div>
      )}

      <div className="row g-4">
        {/* Left Side: General Settings Form */}
        <div className="col-12 col-lg-7">
          <div className="finance-card">
            <h5 className="fw-bold mb-3 text-info"><i className="bi bi-sliders me-2"></i>General Preferences</h5>
            <form onSubmit={handleSaveGeneralSettings}>
              
              <div className="row mb-3">
                <div className="col-6">
                  <label className="form-label small text-muted fw-bold text-uppercase">Currency</label>
                  <select 
                    className="form-select"
                    value={currencyVal}
                    onChange={(e) => setCurrencyVal(e.target.value)}
                  >
                    <option value="USD">USD ($)</option>
                    <option value="LBP">LBP (ل.ل)</option>
                  </select>
                </div>
                <div className="col-6">
                  <label className="form-label small text-muted fw-bold text-uppercase">App Theme</label>
                  <select 
                    className="form-select"
                    value={themeVal}
                    onChange={(e) => setThemeVal(e.target.value)}
                  >
                    <option value="dark">Dark Slate (Teal)</option>
                    <option value="purple-dark">Amethyst (Purple)</option>
                    <option value="emerald-dark">Emerald (Green)</option>
                    <option value="blue-dark">Sapphire (Blue)</option>
                    <option value="sunset-dark">Sunset (Orange)</option>
                    <option value="light">Crisp Light</option>
                  </select>
                </div>
              </div>

              <div className="mb-4">
                <label className="form-label small text-muted fw-bold text-uppercase">OpenAI API Key</label>
                <div className="input-group">
                  <span className="input-group-text bg-secondary border-0 text-muted"><i className="bi bi-key-fill"></i></span>
                  <input 
                    type={showKey ? 'text' : 'password'}
                    className="form-control"
                    placeholder="sk-..."
                    value={openaiKeyVal}
                    onChange={(e) => setOpenaiKeyVal(e.target.value)}
                  />
                  <button 
                    type="button" 
                    className="btn btn-secondary border-0"
                    onClick={() => setShowKey(!showKey)}
                  >
                    <i className={`bi ${showKey ? 'bi-eye-slash-fill' : 'bi-eye-fill'}`}></i>
                  </button>
                </div>
                <span className="text-muted small mt-1 d-block" style={{ fontSize: '0.8rem' }}>
                  <i className="bi bi-info-circle me-1 text-info"></i>
                  Used exclusively locally to connect to OpenAI's completion servers.
                </span>
              </div>

              <button type="submit" disabled={loading} className="btn btn-gradient px-4">
                {loading ? 'Saving Preferences...' : 'Save General Settings'}
              </button>
            </form>
          </div>
        </div>

        {/* Right Side: Security & Backups */}
        <div className="col-12 col-lg-5">
          <div className="d-flex flex-column gap-4">
            
            {/* PIN Security Panel */}
            <div className="finance-card">
              <h5 className="fw-bold mb-3 text-info"><i className="bi bi-shield-lock me-2"></i>Security PIN Lock</h5>
              
              {pinEnabledVal ? (
                <div>
                  <div className="d-flex align-items-center gap-2 mb-3">
                    <span className="badge bg-success rounded-circle p-1"><i className="bi bi-check"></i></span>
                    <span className="small text-white">PIN lock is currently active.</span>
                  </div>
                  <button onClick={handleTogglePin} className="btn btn-sm btn-outline-danger">
                    <i className="bi bi-shield-x me-1"></i> Disable PIN Lock
                  </button>
                </div>
              ) : (
                <div>
                  <p className="text-muted small mb-3">Enable a local 4-digit passcode lock to restrict application access on startup.</p>
                  
                  <div className="row g-2 mb-3">
                    <div className="col">
                      <input 
                        type="password"
                        pattern="[0-9]*"
                        inputMode="numeric"
                        maxLength="4"
                        className="form-control text-center py-2"
                        placeholder="Enter 4-digit PIN"
                        value={pinInput}
                        onChange={(e) => setPinInput(e.target.value.replace(/\D/g,''))}
                      />
                    </div>
                    <div className="col">
                      <input 
                        type="password"
                        pattern="[0-9]*"
                        inputMode="numeric"
                        maxLength="4"
                        className="form-control text-center py-2"
                        placeholder="Confirm PIN"
                        value={confirmPinInput}
                        onChange={(e) => setConfirmPinInput(e.target.value.replace(/\D/g,''))}
                      />
                    </div>
                  </div>

                  <button 
                    onClick={handleTogglePin} 
                    disabled={pinInput.length !== 4 || confirmPinInput.length !== 4} 
                    className="btn btn-sm btn-gradient w-100 py-2"
                  >
                    Enable PIN Lock
                  </button>
                </div>
              )}
            </div>

            {/* Backups Panel */}
            <div className="finance-card">
              <h5 className="fw-bold mb-3 text-info"><i className="bi bi-database me-2"></i>Backup & Maintenance</h5>
              <p className="text-muted small mb-3">Export/import JSON copies of your local SQLite database or wipe files.</p>
              
              <div className="d-flex flex-column gap-2">
                <button onClick={handleExportBackup} className="btn btn-sm btn-outline-info text-start px-3 py-2">
                  <i className="bi bi-cloud-arrow-down me-2 fs-6"></i>
                  Export Database Backup (.json)
                </button>
                
                <button onClick={handleImportBackup} className="btn btn-sm btn-outline-info text-start px-3 py-2">
                  <i className="bi bi-cloud-arrow-up me-2 fs-6"></i>
                  Import Database Backup (.json)
                </button>

                <hr className="my-2" style={{ borderColor: 'var(--border-color)' }} />
                
                <button onClick={handleResetDatabase} className="btn btn-sm btn-outline-danger text-start px-3 py-2">
                  <i className="bi bi-trash3 me-2 fs-6"></i>
                  Reset Database (Wipe All Records)
                </button>
              </div>
            </div>

            {/* Notifications Panel */}
            <div className="finance-card" style={{ direction: 'rtl', textAlign: 'right' }}>
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold mb-0 text-info"><i className="bi bi-bell-fill ms-2"></i>الإشعارات والتنبيهات</h5>
                {notifications.some(n => n.is_read === 0) && (
                  <button onClick={handleMarkAllRead} className="btn btn-sm btn-link text-info p-0 text-decoration-none small">
                    تحديد الكل كمقروء
                  </button>
                )}
              </div>
              
              {notifications.length === 0 ? (
                <p className="text-muted small mb-0 text-center py-3">لا توجد إشعارات حالياً.</p>
              ) : (
                <div className="d-flex flex-column gap-2" style={{ maxHeight: '250px', overflowY: 'auto' }}>
                  {notifications.map(n => (
                    <div 
                      key={n.id} 
                      className={`p-2.5 rounded-3 border-start border-3 small d-flex justify-content-between align-items-start gap-2 ${
                        n.is_read === 1 ? 'bg-secondary bg-opacity-10 border-secondary text-muted' : 'bg-danger bg-opacity-10 border-danger'
                      }`}
                      style={{ borderRight: '0 !important' }}
                    >
                      <div className="flex-grow-1">
                        <div className="fw-bold text-white mb-1">
                          {n.type === 'total_budget_exceeded' || n.type === 'budget_exceeded' ? '⚠️ تجاوز الميزانية' : 'ℹ️ تنبيه'}
                        </div>
                        <div style={{ fontSize: '0.85rem' }}>{n.message}</div>
                        <div className="text-muted mt-1" style={{ fontSize: '0.75rem', opacity: 0.6 }}>
                          {new Date(n.created_at).toLocaleString('ar-EG')}
                        </div>
                      </div>
                      {n.is_read === 0 && (
                        <button 
                          onClick={() => handleMarkRead(n.id)} 
                          className="btn btn-sm btn-outline-light border-0 p-0 text-white"
                          title="تحديد كمقروء"
                          style={{ fontSize: '1rem', background: 'none' }}
                        >
                          <i className="bi bi-check-lg"></i>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
