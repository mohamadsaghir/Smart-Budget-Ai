import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';

export default function SavingsTracker() {
  const { userId } = useSelector(state => state.user);
  const { currency } = useSelector(state => state.settings);

  // States
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(false);

  // Form State
  const [showModal, setShowModal] = useState(false);
  const [isEditingAmount, setIsEditingAmount] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState(null);
  
  const [goalName, setGoalName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [savedAmount, setSavedAmount] = useState('');
  const [deadline, setDeadline] = useState(new Date().toISOString().substring(0, 10));
  const [formError, setFormError] = useState('');

  // Single Quick-Update Saved Amount State
  const [quickUpdateAmount, setQuickUpdateAmount] = useState('');

  const fetchSavings = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const res = await window.api.getSavings(userId);
      if (res.success) {
        setGoals(res.savings || []);
      }
    } catch (e) {
      console.error('Failed to load savings:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSavings();
  }, [userId]);

  const handleOpenAddModal = () => {
    setIsEditingAmount(false);
    setSelectedGoal(null);
    setGoalName('');
    setTargetAmount('');
    setSavedAmount('0');
    setDeadline(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString().substring(0, 10));
    setFormError('');
    setShowModal(true);
  };

  const handleOpenQuickUpdate = (goal) => {
    setIsEditingAmount(true);
    setSelectedGoal(goal);
    setQuickUpdateAmount(goal.saved_amount.toString());
    setFormError('');
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();

    if (isEditingAmount) {
      // Just update the saved amount
      const newSaved = parseFloat(quickUpdateAmount);
      if (isNaN(newSaved) || newSaved < 0) {
        setFormError('المبلغ المدخر يجب أن يكون رقماً صحيحاً وموجباً.');
        return;
      }
      try {
        const res = await window.api.updateSavingAmount(selectedGoal.id, newSaved);
        if (res.success) {
          setShowModal(false);
          fetchSavings();
        } else {
          setFormError(res.error || 'فشل تحديث المبلغ.');
        }
      } catch (err) {
        setFormError(err.message);
      }
    } else {
      // Create new goal
      if (!goalName.trim() || !targetAmount || !deadline) {
        setFormError('يرجى ملء جميع الحقول المطلوبة.');
        return;
      }
      const target = parseFloat(targetAmount);
      const saved = parseFloat(savedAmount) || 0;
      if (target <= 0) {
        setFormError('المبلغ المستهدف يجب أن يكون أكبر من الصفر.');
        return;
      }
      if (saved < 0) {
        setFormError('المبلغ المدخر الأولي لا يمكن أن يكون سالباً.');
        return;
      }

      try {
        const res = await window.api.addSaving(userId, {
          goal_name: goalName.trim(),
          target_amount: target,
          saved_amount: saved,
          deadline
        });

        if (res.success) {
          setShowModal(false);
          fetchSavings();
        } else {
          setFormError(res.error || 'فشل إضافة هدف الادخار.');
        }
      } catch (err) {
        setFormError(err.message);
      }
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('هل أنت متأكد من حذف هدف الادخار هذا؟')) return;
    try {
      const res = await window.api.deleteSaving(id);
      if (res.success) {
        fetchSavings();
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

  const getPercent = (saved, target) => {
    if (target <= 0) return 0;
    return Math.min(100, Math.round((saved / target) * 100));
  };

  return (
    <div className="container-fluid animate-fade-in p-0" style={{ direction: 'rtl', textAlign: 'right' }}>
      {/* Header Panel */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h1 className="fw-extrabold text-white mb-0" style={{ fontFamily: 'var(--font-display)' }}>الادخار الشهري</h1>
          <p className="text-muted mb-0">خطط لأهدافك المستقبلية وحدد المبالغ التي ترغب في ادخارها وتجميعها شهرياً</p>
        </div>
        <button className="btn btn-gradient px-4 py-2" onClick={handleOpenAddModal}>
          <i className="bi bi-plus-lg ms-2"></i>
          إنشاء هدف ادخار جديد
        </button>
      </div>

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-info" role="status">
            <span className="visually-hidden">جاري التحميل...</span>
          </div>
        </div>
      ) : goals.length === 0 ? (
        <div className="card border-0 shadow-sm p-5 text-center text-muted" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-md)' }}>
          <i className="bi bi-piggy-bank fs-1 d-block mb-3 text-info opacity-70"></i>
          <h4 className="text-white mb-2 fw-bold">لا توجد أهداف ادخار مسجلة</h4>
          <p className="mb-4">إنشاء أهداف الادخار يساعدك على ضبط مصروفاتك والاحتفاظ بجزء من أموالك للمستقبل.</p>
          <button className="btn btn-gradient px-4 py-2 mx-auto" onClick={handleOpenAddModal}>
            ابدأ الآن بإنشاء أول هدف
          </button>
        </div>
      ) : (
        <div className="row g-4">
          {goals.map((goal) => {
            const percent = getPercent(goal.saved_amount, goal.target_amount);
            const isCompleted = percent >= 100;
            return (
              <div key={goal.id} className="col-12 col-md-6 col-xl-4">
                <div className="card border-0 shadow-sm p-4 h-100" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-md)' }}>
                  <div className="d-flex justify-content-between align-items-start mb-3">
                    <div>
                      <span className={`badge px-2 py-1 rounded mb-2 small ${isCompleted ? 'bg-success' : 'bg-info bg-opacity-20 text-info'}`}>
                        {isCompleted ? 'مكتمل 🎉' : 'قيد التقدم ⏳'}
                      </span>
                      <h4 className="fw-extrabold text-white mb-0">{goal.goal_name}</h4>
                    </div>
                    <div className="d-inline-flex gap-1">
                      <button className="btn btn-sm btn-outline-info border-0 p-1" onClick={() => handleOpenQuickUpdate(goal)} title="تحديث المبلغ المدخر">
                        <i className="bi bi-plus-slash-minus fs-5"></i>
                      </button>
                      <button className="btn btn-sm btn-outline-danger border-0 p-1" onClick={() => handleDelete(goal.id)} title="حذف">
                        <i className="bi bi-trash fs-5"></i>
                      </button>
                    </div>
                  </div>

                  <div className="py-2">
                    <div className="d-flex justify-content-between text-muted small mb-2">
                      <span>إجمالي المدخر:</span>
                      <span className="fw-bold text-white">{fmt(goal.saved_amount)}</span>
                    </div>
                    <div className="d-flex justify-content-between text-muted small mb-3">
                      <span>المبلغ المستهدف:</span>
                      <span className="fw-bold text-white">{fmt(goal.target_amount)}</span>
                    </div>

                    {/* Progress Bar */}
                    <div className="progress mb-2" style={{ height: '10px', backgroundColor: 'var(--bg-secondary)', borderRadius: '8px' }}>
                      <div 
                        className={`progress-bar rounded-pill ${isCompleted ? 'bg-success' : 'bg-info'}`} 
                        role="progressbar" 
                        style={{ width: `${percent}%` }} 
                        aria-valuenow={percent} 
                        aria-valuemin="0" 
                        aria-valuemax="100"
                      ></div>
                    </div>

                    <div className="d-flex justify-content-between small">
                      <span className="text-info fw-bold">{percent}% مكتمل</span>
                      <span className="text-muted">الموعد النهائي: {goal.deadline}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Save / Update Modal */}
      {showModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1050 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0" style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)', borderRadius: 'var(--radius-lg)' }}>
              <div className="modal-header border-0 pb-0 justify-content-between">
                <h5 className="modal-title fw-bold">{isEditingAmount ? 'تحديث المبلغ المدخر' : 'إنشاء هدف ادخار جديد'}</h5>
                <button type="button" className="btn-close btn-close-white ms-0" onClick={() => setShowModal(false)}></button>
              </div>
              <form onSubmit={handleSave}>
                <div className="modal-body">
                  {formError && (
                    <div className="alert alert-danger py-2 px-3 small border-0 text-center rounded-3 mb-3">
                      <i className="bi bi-exclamation-triangle-fill me-2"></i>
                      {formError}
                    </div>
                  )}

                  {isEditingAmount ? (
                    <div className="mb-3">
                      <label className="form-label small text-muted fw-bold">المبلغ الإجمالي المجمّع حالياً ({goalName}):</label>
                      <input 
                        type="number" 
                        step="0.01"
                        className="form-control" 
                        value={quickUpdateAmount}
                        onChange={(e) => setQuickUpdateAmount(e.target.value)}
                        placeholder="أدخل إجمالي المبلغ المدخر"
                      />
                      <span className="text-muted small mt-2 d-block">سجل قيمة المدخرات الإجمالية الجديدة لهذا الهدف.</span>
                    </div>
                  ) : (
                    <>
                      <div className="mb-3">
                        <label className="form-label small text-muted fw-bold text-uppercase">اسم هدف الادخار (الادخار الشهري)</label>
                        <input 
                          type="text" 
                          className="form-control" 
                          placeholder="مثال: شراء لابتوب، ادخار للطوارئ، سفر"
                          value={goalName}
                          onChange={(e) => setGoalName(e.target.value)}
                        />
                      </div>

                      <div className="row mb-3">
                        <div className="col-6">
                          <label className="form-label small text-muted fw-bold text-uppercase">المبلغ المستهدف</label>
                          <input 
                            type="number" 
                            className="form-control" 
                            placeholder="0.00"
                            value={targetAmount}
                            onChange={(e) => setTargetAmount(e.target.value)}
                          />
                        </div>
                        <div className="col-6">
                          <label className="form-label small text-muted fw-bold text-uppercase">المبلغ المدخر حالياً (أولي)</label>
                          <input 
                            type="number" 
                            className="form-control" 
                            placeholder="0"
                            value={savedAmount}
                            onChange={(e) => setSavedAmount(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="mb-3">
                        <label className="form-label small text-muted fw-bold text-uppercase">تاريخ الموعد النهائي</label>
                        <input 
                          type="date" 
                          className="form-control" 
                          value={deadline}
                          onChange={(e) => setDeadline(e.target.value)}
                        />
                      </div>
                    </>
                  )}
                </div>
                <div className="modal-footer border-0 pt-0">
                  <button type="button" className="btn btn-secondary px-3" onClick={() => setShowModal(false)}>إلغاء</button>
                  <button type="submit" className="btn btn-gradient px-4">حفظ</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
