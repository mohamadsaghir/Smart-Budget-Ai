import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';

export default function Budgets() {
  const { userId } = useSelector(state => state.user);
  const { currency } = useSelector(state => state.settings);

  const [month, setMonth] = useState(new Date().toISOString().substring(0, 7)); // YYYY-MM
  const [budgets, setBudgets] = useState([]);
  const [expensesSummary, setExpensesSummary] = useState([]);
  const [loading, setLoading] = useState(false);

  // Edit Budget modal/popup state
  const [showModal, setShowModal] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [limitAmount, setLimitAmount] = useState('');
  const [modalError, setModalError] = useState('');

  const categories = ['Food', 'Transport', 'Shopping', 'Bills', 'Internet', 'Education', 'Entertainment', 'Health', 'Other'];

  const fetchBudgetData = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      // 1. Get budgets for the selected month
      const budgetsRes = await window.api.getBudgets(userId, month);
      const activeBudgets = budgetsRes.success ? budgetsRes.budgets : [];
      setBudgets(activeBudgets);

      // 2. Get category expense sums for the selected month
      const expensesRes = await window.api.getCategorySplit(userId, month);
      const split = expensesRes.success ? expensesRes.categories : [];
      setExpensesSummary(split);

    } catch (e) {
      console.error('Failed to load budgets:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBudgetData();
  }, [userId, month]);

  const handleOpenSetBudget = (cat, currentLimit) => {
    setSelectedCategory(cat);
    setLimitAmount(currentLimit ? currentLimit.toString() : '');
    setModalError('');
    setShowModal(true);
  };

  const handleSaveBudget = async (e) => {
    e.preventDefault();
    if (!limitAmount || parseFloat(limitAmount) <= 0) {
      setModalError('Please enter a valid positive budget limit.');
      return;
    }

    try {
      const res = await window.api.setBudget(userId, selectedCategory, parseFloat(limitAmount), month);
      if (res.success) {
        setShowModal(false);
        fetchBudgetData();
      } else {
        setModalError(res.error || 'Failed to save budget.');
      }
    } catch (err) {
      setModalError(err.message);
    }
  };

  const fmt = (val) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency
    }).format(val);
  };

  // Build a consolidated list mapping categories -> budget limit, spent amount, progress percentage
  const budgetList = categories.map(cat => {
    const budget = budgets.find(b => b.category === cat);
    const spentRow = expensesSummary.find(e => e.category === cat);
    
    const limit = budget ? budget.limit_amount : 0;
    const spent = spentRow ? spentRow.amount : 0;
    
    const progress = limit > 0 ? (spent / limit) * 100 : 0;

    return {
      category: cat,
      limit,
      spent,
      progress
    };
  });

  // Calculate overall budget vs spent
  const totalBudgetLimit = budgetList.reduce((acc, c) => acc + c.limit, 0);
  const totalBudgetSpent = budgetList.reduce((acc, c) => acc + c.spent, 0);
  const overallProgress = totalBudgetLimit > 0 ? (totalBudgetSpent / totalBudgetLimit) * 100 : 0;

  // Progress Bar color selection
  const getProgressBarColor = (progress) => {
    if (progress >= 100) return 'bg-danger';
    if (progress >= 80) return 'bg-warning';
    return 'bg-success';
  };

  // Get icon for categories
  const getCategoryIcon = (cat) => {
    switch (cat) {
      case 'Food': return 'bi-egg-fried';
      case 'Transport': return 'bi-car-front-fill';
      case 'Shopping': return 'bi-bag-check-fill';
      case 'Bills': return 'bi-receipt';
      case 'Internet': return 'bi-wifi';
      case 'Education': return 'bi-book-half';
      case 'Entertainment': return 'bi-joystick';
      case 'Health': return 'bi-heart-pulse-fill';
      default: return 'bi-tag-fill';
    }
  };

  return (
    <div className="container-fluid animate-fade-in p-0">
      {/* Header Panel */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h1 className="fw-extrabold text-white mb-0" style={{ fontFamily: 'var(--font-display)' }}>Budget Planner</h1>
          <p className="text-muted mb-0">Define spending thresholds per category and track compliance</p>
        </div>
        <div className="d-flex align-items-center gap-2">
          <label className="text-muted small fw-bold text-uppercase me-2 mb-0">Select Month:</label>
          <input 
            type="month" 
            className="form-control py-1 px-2 border-0 shadow-sm" 
            style={{ width: '160px', backgroundColor: 'var(--bg-card)' }}
            value={month} 
            onChange={(e) => setMonth(e.target.value)} 
          />
        </div>
      </div>

      {/* Overall Budget compliance card */}
      {totalBudgetLimit > 0 && (
        <div className="card border-0 mb-4 shadow-sm" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-md)' }}>
          <div className="card-body p-4">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="fw-bold">Monthly Budget Progress (Overall)</span>
              <span className="small text-muted">{fmt(totalBudgetSpent)} / {fmt(totalBudgetLimit)} ({overallProgress.toFixed(0)}%)</span>
            </div>
            <div className="progress" style={{ height: '12px', borderRadius: '50px', backgroundColor: 'var(--bg-secondary)' }}>
              <div 
                className={`progress-bar ${getProgressBarColor(overallProgress)}`} 
                role="progressbar" 
                style={{ width: `${Math.min(100, overallProgress)}%`, borderRadius: '50px' }}
                aria-valuenow={overallProgress} 
                aria-valuemin="0" 
                aria-valuemax="100"
              ></div>
            </div>
            {overallProgress >= 100 && (
              <div className="text-danger small mt-2 fw-medium">
                <i className="bi bi-exclamation-triangle-fill me-1"></i>
                Alert: Your cumulative expenses have exceeded your total monthly budget allocation!
              </div>
            )}
          </div>
        </div>
      )}

      {/* Budget Grid */}
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-info" role="status"></div>
          <p className="text-muted mt-2 small">Loading budget targets...</p>
        </div>
      ) : (
        <div className="row g-4">
          {budgetList.map(item => {
            const hasLimit = item.limit > 0;
            return (
              <div key={item.category} className="col-12 col-md-6 col-lg-4">
                <div className={`finance-card h-100 ${hasLimit && item.progress >= 100 ? 'border-danger border-opacity-50' : ''}`}>
                  <div className="d-flex justify-content-between align-items-start mb-3">
                    <div className="d-flex align-items-center gap-2">
                      <div className="bg-secondary bg-opacity-25 p-2 rounded text-info d-flex align-items-center justify-content-center" style={{ width: '40px', height: '40px' }}>
                        <i className={`bi ${getCategoryIcon(item.category)} fs-5`}></i>
                      </div>
                      <div>
                        <h6 className="fw-bold mb-0">{item.category}</h6>
                        <span className="small text-muted">
                          {hasLimit ? `${item.progress.toFixed(0)}% Spent` : 'No budget set'}
                        </span>
                      </div>
                    </div>
                    <button 
                      className="btn btn-sm btn-outline-secondary border-0"
                      onClick={() => handleOpenSetBudget(item.category, item.limit)}
                      title="Set Budget Limit"
                    >
                      <i className="bi bi-pencil-square fs-5"></i>
                    </button>
                  </div>

                  <div className="d-flex justify-content-between small text-muted mb-1 mt-auto">
                    <span>Spent: <strong>{fmt(item.spent)}</strong></span>
                    <span>Limit: <strong>{hasLimit ? fmt(item.limit) : '∞'}</strong></span>
                  </div>

                  {hasLimit ? (
                    <div className="progress" style={{ height: '8px', borderRadius: '50px', backgroundColor: 'var(--bg-secondary)' }}>
                      <div 
                        className={`progress-bar ${getProgressBarColor(item.progress)}`} 
                        role="progressbar" 
                        style={{ width: `${Math.min(100, item.progress)}%`, borderRadius: '50px' }}
                      ></div>
                    </div>
                  ) : (
                    <div className="text-muted small italic" style={{ fontSize: '0.82rem' }}>
                      Spend tracking active. Click pencil icon to set a cap.
                    </div>
                  )}

                  {hasLimit && item.progress >= 100 && (
                    <div className="text-danger small mt-2 fw-medium" style={{ fontSize: '0.8rem' }}>
                      <i className="bi bi-exclamation-octagon me-1"></i>
                      Budget limit exceeded!
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Set Budget Modal */}
      {showModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(5px)' }} tabIndex="-1">
          <div className="modal-dialog modal-dialog-centered modal-sm">
            <div className="modal-content border-0 shadow-lg" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-lg)' }}>
              <div className="modal-header border-0 pb-0">
                <h5 className="modal-title fw-bold text-white">Set Budget</h5>
                <button type="button" className="btn-close btn-close-white" onClick={() => setShowModal(false)}></button>
              </div>
              
              <form onSubmit={handleSaveBudget}>
                <div className="modal-body">
                  <p className="text-muted small mb-3">
                    Configure the monthly spending limit for <strong>{selectedCategory}</strong> in <strong>{month}</strong>.
                  </p>

                  {modalError && (
                    <div className="alert alert-danger py-2 px-3 small border-0 text-center" style={{ borderRadius: 'var(--radius-sm)' }}>
                      {modalError}
                    </div>
                  )}

                  <div className="mb-2">
                    <label className="form-label small text-muted fw-bold text-uppercase">Budget Limit ({currency}) *</label>
                    <input 
                      type="number" 
                      step="0.01" 
                      className="form-control" 
                      placeholder="0.00" 
                      value={limitAmount} 
                      onChange={(e) => setLimitAmount(e.target.value)}
                      required 
                      autoFocus
                    />
                  </div>
                </div>

                <div className="modal-footer border-0 pt-0">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-gradient px-3">Apply Limit</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
