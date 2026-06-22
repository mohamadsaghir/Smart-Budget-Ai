import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { setPinVerified } from '../store/slices/userSlice';

export default function PinLock() {
  const dispatch = useDispatch();
  const { userId, username } = useSelector(state => state.user);
  
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);

  const handleNumberClick = async (num) => {
    if (pin.length >= 4) return;
    const newPin = pin + num;
    setPin(newPin);
    setError('');

    if (newPin.length === 4) {
      // Automatical verify when 4 digits are input
      try {
        const res = await window.api.verifyPin(userId, newPin);
        if (res.success) {
          dispatch(setPinVerified(true));
        } else {
          // Trigger shake animation and reset
          setShake(true);
          setError('Incorrect PIN. Please try again.');
          setPin('');
          setTimeout(() => setShake(false), 500);
        }
      } catch (e) {
        setError('Error verifying PIN: ' + e.message);
        setPin('');
      }
    }
  };

  const handleBackspace = () => {
    setPin(pin.slice(0, -1));
    setError('');
  };

  const handleClear = () => {
    setPin('');
    setError('');
  };

  return (
    <div className="pin-overlay">
      <div className="text-center animate-fade-in" style={{ maxWidth: '350px' }}>
        <i className="bi bi-shield-lock-fill text-info" style={{ fontSize: '3.5rem' }}></i>
        <h2 className="mt-3 fw-bold">App Locked</h2>
        <p className="text-muted">Hello, {username}. Please enter your 4-digit PIN to access your finance dashboard.</p>

        <div className={`pin-dots ${shake ? 'shake' : ''}`}>
          {[...Array(4)].map((_, i) => (
            <div key={i} className={`pin-dot ${i < pin.length ? 'active' : ''}`}></div>
          ))}
        </div>

        {error && <div className="text-danger small mt-3 fw-medium">{error}</div>}

        <div className="pin-keypad mx-auto">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
            <button key={num} type="button" className="pin-btn" onClick={() => handleNumberClick(num.toString())}>
              {num}
            </button>
          ))}
          <button type="button" className="pin-btn text-danger" style={{ fontSize: '1rem' }} onClick={handleClear}>
            CLEAR
          </button>
          <button type="button" className="pin-btn" onClick={() => handleNumberClick('0')}>
            0
          </button>
          <button type="button" className="pin-btn" onClick={handleBackspace}>
            <i className="bi bi-backspace"></i>
          </button>
        </div>
      </div>

      <style>{`
        .shake {
          animation: shakeKeyframe 0.4s ease-in-out;
        }
        @keyframes shakeKeyframe {
          0%, 100% { transform: translateX(0); }
          20%, 60% { transform: translateX(-8px); }
          40%, 80% { transform: translateX(8px); }
        }
        .pin-overlay {
          background-color: var(--bg-primary);
          color: var(--text-primary);
        }
      `}</style>
    </div>
  );
}
