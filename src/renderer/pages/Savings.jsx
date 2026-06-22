import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';

export default function Savings() {
  const { userId } = useSelector(state => state.user);
  const { currency } = useSelector(state => state.settings);

  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(false);

  // Modals state
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  
  // Goal Form state
  const [goalName, setGoalName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [deadline, setDeadline] = useState('');
  const [savedAmount, setSavedAmount] = useState('0');
  const [errorMsg, setErrorMsg] = useState('');

  // Fund Update Form state
  const [selectedGoal, setSelectedGoal] = useState(null);
  const [fundAmount, setFundAmount] = useState('');
  const [fundAction, setFundAction] = useState('add'); // 'add' or 'set'
  const [updateError, setUpdateError] = useState('');

  const fetchSavingsGoals = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const res = await window.api.getSavings(userId);
      if (res.success) {
        setGoals(res.savings);
      }
    } catch (e) {
      console.error('Failed to load savings goals:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSavingsGoals();
  }, [userId]);

  const handleOpenAddGoal = () => {
    setGoalName('');
    setTargetAmount('');
    setDeadline(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10)); // Default 30 days out
    setSavedAmount('0');
    setErrorMsg('');
    setShowGoalModal(true);
  };

  const handleCreateGoal = async (e) => {
    e.preventDefault();
    if (!goalName.trim() || !targetAmount || !deadline) {
      setErrorMsg('Please fill in all required fields.');
      return;
    }
    if (parseFloat(targetAmount) <= 0) {
      setErrorMsg('Target amount must be greater than zero.');
      return;
    }

    try {
      const res = await window.api.addSaving(userId, {
        goal_name: goalName.trim(),
        target_amount: parseFloat(targetAmount),
        saved_amount: parseFloat(savedAmount || 0),
        deadline
      });

      if (res.success) {
        setShowGoalModal(false);
        fetchSavingsGoals();
      } else {
        setErrorMsg(res.error || 'Failed to add savings goal.');
      }
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleOpenUpdateSaved = (goal) => {
    setSelectedGoal(goal);
    setFundAmount('');
    setFundAction('add');
    setUpdateError('');
    setShowUpdateModal(true);
  };

  const handleSaveFunds = async (e) => {
    e.preventDefault();
    if (!fundAmount || parseFloat(fundAmount) < 0) {
      setUpdateError('Please enter a valid positive amount.');
      return;
    }

    let finalAmount = 0;
    if (fundAction === 'add') {
      finalAmount = selectedGoal.saved_amount + parseFloat(fundAmount);
    } else {
      finalAmount = parseFloat(fundAmount);
    }

    try {
      const res = await window.api.updateSavingAmount(selectedGoal.id, finalAmount);
      if (res.success) {
        setShowUpdateModal(false);
        fetchSavingsGoals();
      } else {
        setUpdateError(res.error || 'Failed to update goal funds.');
      }
    } catch (err) {
      setUpdateError(err.message);
    }
  };

  const handleDeleteGoal = async (id) => {
    if (!confirm('Are you sure you want to delete this savings goal?')) return;
    try {
      const res = await window.api.deleteSaving(id);
      if (res.success) {
        fetchSavingsGoals();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const fmt = (val) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency
    }).format(val);
  };

  // Days remaining calculation helper
  const getDaysRemaining = (deadlineStr) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const end = new Date(deadlineStr);
    end.setHours(0, 0, 0, 0);
    
    const diffTime = end.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays < 0) return 'Overdue';
    if (diffDays === 0) return 'Due today';
    return `${diffDays} days left`;
  };

  return (
    <div className="container-fluid animate-fade-in p-0">
      {/* Header Panel */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h1 className="fw-extrabold text-white mb-0" style={{ fontFamily: 'var(--font-display)' }}>Savings Goals</h1>
          <p className="text-muted mb-0">Create specific financial milestones and monitor your savings progress</p>
        </div>
        <button className="btn btn-gradient px-4 py-2" onClick={handleOpenAddGoal}>
          <i className="bi bi-plus-lg me-2"></i>
          Create Savings Goal
        </button>
      </div>

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-info" role="status"></div>
          <p className="text-muted mt-2 small">Loading savings targets...</p>
        </div>
      ) : goals.length > 0 ? (
        <div className="row g-4">
          {goals.map(goal => {
            const progress = (goal.saved_amount / goal.target_amount) * 100;
            const completed = progress >= 100;
            const daysLeftStr = getDaysRemaining(goal.deadline);

            return (
              <div key={goal.id} className="col-12 col-md-6">
                <div className={`finance-card h-100 ${completed ? 'border-success border-opacity-50' : ''}`}>
                  
                  <div className="d-flex justify-content-between align-items-start mb-2">
                    <div>
                      <h5 className="fw-bold mb-1">{goal.goal_name}</h5>
                      <span className={`badge px-2.5 py-1 ${
                        daysLeftStr === 'Overdue' ? 'bg-danger-subtle text-danger' : 
                        daysLeftStr === 'Due today' ? 'bg-warning-subtle text-warning' : 'bg-secondary bg-opacity-25 text-secondary'
                      }`} style={{ fontSize: '0.78rem' }}>
                        <i className="bi bi-calendar-event me-1"></i> {daysLeftStr}
                      </span>
                    </div>

                    <div className="d-flex gap-1">
                      <button 
                        className="btn btn-sm btn-gradient px-2 py-1"
                        style={{ fontSize: '0.8rem' }}
                        onClick={() => handleOpenUpdateSaved(goal)}
                      >
                        <i className="bi bi-plus-circle me-1"></i> Add Funds
                      </button>
                      <button 
                        className="btn btn-sm btn-outline-danger border-0 p-1"
                        onClick={() => handleDeleteGoal(goal.id)}
                        title="Delete Goal"
                      >
                        <i className="bi bi-trash fs-5"></i>
                      </button>
                    </div>
                  </div>

                  <div className="d-flex justify-content-between text-muted small mt-3 mb-1">
                    <span>Saved: <strong>{fmt(goal.saved_amount)}</strong></span>
                    <span>Target: <strong>{fmt(goal.target_amount)}</strong></span>
                  </div>

                  <div className="progress mb-2" style={{ height: '10px', borderRadius: '50px', backgroundColor: 'var(--bg-secondary)' }}>
                    <div 
                      className={`progress-bar ${completed ? 'bg-success' : 'bg-info'}`}
                      role="progressbar"
                      style={{ 
                        width: `${Math.min(100, progress)}%`, 
                        borderRadius: '50px',
                        boxShadow: completed ? '0 0 10px rgba(16, 185, 129, 0.4)' : 'none'
                      }}
                    ></div>
                  </div>

                  <div className="d-flex justify-content-between align-items-center mt-2">
                    <span className="small text-muted">Deadline: {goal.deadline}</span>
                    <span className={`small fw-bold ${completed ? 'text-success' : 'text-info'}`}>
                      {progress.toFixed(0)}% Complete
                    </span>
                  </div>

                  {completed && (
                    <div className="alert alert-success border-0 py-1.5 px-3 mt-3 mb-0 text-center small fw-semibold" style={{ borderRadius: 'var(--radius-sm)' }}>
                      <i className="bi bi-trophy-fill me-2 text-warning"></i>
                      Goal Met! Milestone successfully achieved.
                    </div>
                  )}

                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-5 text-muted bg-card shadow-sm border rounded" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)', borderRadius: 'var(--radius-md)' }}>
          <i className="bi bi-piggy-bank fs-1 mb-3 d-block text-muted text-opacity-50"></i>
          No active savings goals found. Start by saving for a vacation, emergency fund, or a new purchase!
        </div>
      )}

      {/* Create Goal Modal */}
      {showGoalModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(5px)' }} tabIndex="-1">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-lg)' }}>
              <div className="modal-header border-0 pb-0">
                <h5 className="modal-title fw-bold text-white">Create Savings Goal</h5>
                <button type="button" className="btn-close btn-close-white" onClick={() => setShowGoalModal(false)}></button>
              </div>

              <form onSubmit={handleCreateGoal}>
                <div className="modal-body">
                  {errorMsg && (
                    <div className="alert alert-danger py-2 px-3 small border-0 text-center" style={{ borderRadius: 'var(--radius-sm)' }}>
                      {errorMsg}
                    </div>
                  )}

                  <div className="mb-3">
                    <label className="form-label small text-muted fw-bold text-uppercase">Goal Name *</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="e.g. Emergency Fund, New Laptop, Europe Trip"
                      value={goalName}
                      onChange={(e) => setGoalName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="row mb-3">
                    <div className="col">
                      <label className="form-label small text-muted fw-bold text-uppercase">Target Amount ({currency}) *</label>
                      <input 
                        type="number" 
                        step="0.01" 
                        className="form-control" 
                        placeholder="0.00"
                        value={targetAmount}
                        onChange={(e) => setTargetAmount(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col">
                      <label className="form-label small text-muted fw-bold text-uppercase">Already Saved ({currency})</label>
                      <input 
                        type="number" 
                        step="0.01" 
                        className="form-control" 
                        value={savedAmount}
                        onChange={(e) => setSavedAmount(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="mb-2">
                    <label className="form-label small text-muted fw-bold text-uppercase">Target Deadline *</label>
                    <input 
                      type="date" 
                      className="form-control" 
                      value={deadline}
                      onChange={(e) => setDeadline(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="modal-footer border-0 pt-0">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setShowGoalModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-gradient px-4">Create Goal</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Update Saved Funds Modal */}
      {showUpdateModal && selectedGoal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(5px)' }} tabIndex="-1">
          <div className="modal-dialog modal-dialog-centered modal-sm">
            <div className="modal-content border-0 shadow-lg" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-lg)' }}>
              <div className="modal-header border-0 pb-0">
                <h5 className="modal-title fw-bold text-white">Adjust Saved Funds</h5>
                <button type="button" className="btn-close btn-close-white" onClick={() => setShowUpdateModal(false)}></button>
              </div>

              <form onSubmit={handleSaveFunds}>
                <div className="modal-body">
                  <p className="text-muted small mb-3">
                    Update funds for <strong>{selectedGoal.goal_name}</strong> (Target: {fmt(selectedGoal.target_amount)}).
                  </p>

                  {updateError && (
                    <div className="alert alert-danger py-2 px-3 small border-0 text-center" style={{ borderRadius: 'var(--radius-sm)' }}>
                      {updateError}
                    </div>
                  )}

                  <div className="mb-3">
                    <label className="form-label small text-muted fw-bold text-uppercase">Action Type</label>
                    <div className="d-flex gap-2">
                      <button 
                        type="button" 
                        className={`btn btn-sm flex-grow-1 ${fundAction === 'add' ? 'btn-gradient' : 'btn-outline-secondary'}`}
                        onClick={() => setFundAction('add')}
                      >
                        Add to Saved
                      </button>
                      <button 
                        type="button" 
                        className={`btn btn-sm flex-grow-1 ${fundAction === 'set' ? 'btn-gradient' : 'btn-outline-secondary'}`}
                        onClick={() => setFundAction('set')}
                      >
                        Override Total
                      </button>
                    </div>
                  </div>

                  <div className="mb-2">
                    <label className="form-label small text-muted fw-bold text-uppercase">Amount ({currency}) *</label>
                    <input 
                      type="number" 
                      step="0.01" 
                      className="form-control" 
                      placeholder="0.00"
                      value={fundAmount}
                      onChange={(e) => setFundAmount(e.target.value)}
                      required
                      autoFocus
                    />
                  </div>
                </div>

                <div className="modal-footer border-0 pt-0">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setShowUpdateModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-gradient px-3">Confirm</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
