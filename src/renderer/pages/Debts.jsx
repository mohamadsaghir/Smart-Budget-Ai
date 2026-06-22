import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';

export default function Debts() {
  const { userId } = useSelector(state => state.user);
  const { currency } = useSelector(state => state.settings);

  // Tab State: 'lend' (أقرضت - حدا ادين مني) or 'borrow' (اقترضت - ادينت من حدا)
  const [tab, setTab] = useState('lend');
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(false);
  
  // KPI stats
  const [totalLend, setTotalLend] = useState(0);
  const [totalBorrow, setTotalBorrow] = useState(0);

  // Form Modal State
  const [showModal, setShowModal] = useState(false);
  const [personName, setPersonName] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(new Date().toISOString().substring(0, 10));
  const [debtType, setDebtType] = useState('lend');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const fetchDebts = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const res = await window.api.getDebts(userId);
      if (res.success) {
        setList(res.debts || []);
        // Calculate totals for active/unpaid debts
        const unpaidLend = res.debts
          .filter(d => d.type === 'lend' && d.status === 'unpaid')
          .reduce((acc, curr) => acc + curr.amount, 0);
        
        const unpaidBorrow = res.debts
          .filter(d => d.type === 'borrow' && d.status === 'unpaid')
          .reduce((acc, curr) => acc + curr.amount, 0);
          
        setTotalLend(unpaidLend);
        setTotalBorrow(unpaidBorrow);
      }
    } catch (e) {
      console.error('Failed to load debts:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDebts();
  }, [userId]);

  const handleOpenAddModal = () => {
    setPersonName('');
    setAmount('');
    setDueDate(new Date().toISOString().substring(0, 10));
    setDebtType(tab);
    setNotes('');
    setFormError('');
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!personName.trim() || !amount || !dueDate) {
      setFormError('يرجى ملء جميع الحقول المطلوبة.');
      return;
    }

    if (parseFloat(amount) <= 0) {
      setFormError('يجب أن يكون المبلغ رقماً موجباً.');
      return;
    }

    const payload = {
      person_name: personName.trim(),
      amount: parseFloat(amount),
      due_date: dueDate,
      type: debtType,
      notes: notes.trim()
    };

    try {
      const res = await window.api.addDebt(userId, payload);
      if (res.success) {
        setShowModal(false);
        fetchDebts();
      } else {
        setFormError(res.error || 'فشلت عملية الحفظ.');
      }
    } catch (err) {
      setFormError(err.message);
    }
  };

  const handleMarkPaid = async (id) => {
    if (!confirm('هل متأكد من تسوية هذا الدين وإعلان سداده بالكامل؟')) return;
    try {
      const res = await window.api.markDebtPaid(id);
      if (res.success) {
        fetchDebts();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('هل أنت متأكد من حذف سجل الدين هذا نهائياً؟')) return;
    try {
      const res = await window.api.deleteDebt(id);
      if (res.success) {
        fetchDebts();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  // Filter list by selected tab
  const filteredList = list.filter(d => d.type === tab);
  const totalTabSum = filteredList.reduce((acc, curr) => acc + curr.amount, 0);
  const unpaidTabSum = filteredList.filter(d => d.status === 'unpaid').reduce((acc, curr) => acc + curr.amount, 0);

  const fmt = (val) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency
    }).format(val);
  };

  // Check if debt is overdue
  const isOverdue = (dateStr, status) => {
    if (status === 'paid') return false;
    const today = new Date().toISOString().substring(0, 10);
    return dateStr < today;
  };

  const netBalance = totalLend - totalBorrow;

  return (
    <div className="container-fluid animate-fade-in p-0" style={{ direction: 'rtl', textAlign: 'right' }}>
      
      {/* Header Panel */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h1 className="fw-extrabold text-white mb-0" style={{ fontFamily: 'var(--font-display)' }}>إدارة الديون الحالية</h1>
          <p className="text-muted mb-0">تابع المبالغ المستحقة لك لدى الآخرين والديون المترتبة عليك للآخرين بسهولة</p>
        </div>
        <button className="btn btn-gradient px-4 py-2" onClick={handleOpenAddModal}>
          <i className="bi bi-plus-lg ms-2"></i>
          إضافة دين جديد
        </button>
      </div>

      {/* KPI Cards */}
      <div className="row g-3 mb-4">
        {/* Lend summary card */}
        <div className="col-12 col-md-4">
          <div className="finance-card p-3 border-success border-2" style={{ background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.08) 0%, rgba(15, 23, 42, 0.6) 100%)' }}>
            <span className="text-muted small fw-bold d-block mb-1">
              <i className="bi bi-arrow-down-left-circle-fill text-success ms-1"></i> ديون لي (حدا ادين مني)
            </span>
            <h3 className="fw-extrabold text-success mb-0">{fmt(totalLend)}</h3>
            <span className="text-muted small" style={{ fontSize: '0.75rem' }}>إجمالي الديون المعلقة غير المسددة</span>
          </div>
        </div>

        {/* Borrow summary card */}
        <div className="col-12 col-md-4">
          <div className="finance-card p-3 border-danger border-2" style={{ background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.08) 0%, rgba(15, 23, 42, 0.6) 100%)' }}>
            <span className="text-muted small fw-bold d-block mb-1">
              <i className="bi bi-arrow-up-right-circle-fill text-danger ms-1"></i> ديون علي (ادينت من حدا)
            </span>
            <h3 className="fw-extrabold text-danger mb-0">{fmt(totalBorrow)}</h3>
            <span className="text-muted small" style={{ fontSize: '0.75rem' }}>إجمالي التزاماتك المالية للآخرين</span>
          </div>
        </div>

        {/* Net summary card */}
        <div className="col-12 col-md-4">
          <div className="finance-card p-3" style={{ border: '1px solid var(--border-color)' }}>
            <span className="text-muted small fw-bold d-block mb-1">الرصيد الصافي للديون</span>
            <h3 className={`fw-extrabold mb-0 ${netBalance >= 0 ? 'text-info' : 'text-warning'}`}>
              {netBalance >= 0 ? '+' : ''}{fmt(netBalance)}
            </h3>
            <span className="text-muted small" style={{ fontSize: '0.75rem' }}>
              {netBalance >= 0 ? 'الآخرون يطالبونك بأقل مما تطلبهم' : 'التزاماتك المالية تفوق مطالباتك للآخرين'}
            </span>
          </div>
        </div>
      </div>

      {/* Tab Switcher Cards */}
      <div className="row g-3 mb-4">
        {/* Lend Tab Card */}
        <div className="col-6">
          <div 
            onClick={() => setTab('lend')}
            className="finance-card p-3 text-center cursor-pointer d-flex flex-column align-items-center justify-content-center gap-2"
            style={{
              cursor: 'pointer',
              border: tab === 'lend' ? '2px solid var(--accent-success, #10b981)' : '1px solid var(--border-color)',
              background: tab === 'lend' 
                ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.12) 0%, rgba(15, 23, 42, 0.6) 100%)' 
                : 'var(--bg-card)',
              boxShadow: tab === 'lend' ? '0 0 15px rgba(16, 185, 129, 0.12)' : 'none',
              transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              borderRadius: 'var(--radius-md)'
            }}
          >
            <div className={`rounded-circle d-flex align-items-center justify-content-center ${tab === 'lend' ? 'bg-success text-white' : 'bg-secondary bg-opacity-10 text-success'}`} style={{ width: '48px', height: '48px' }}>
              <i className="bi bi-person-fill-up fs-4"></i>
            </div>
            <div>
              <h5 className={`fw-extrabold mb-0 ${tab === 'lend' ? 'text-white' : 'text-muted'}`}>ديون لي (حدا ادين مني)</h5>
              <span className="small text-muted" style={{ fontSize: '0.75rem' }}>أطالب الآخرين بها 🟢</span>
            </div>
          </div>
        </div>

        {/* Borrow Tab Card */}
        <div className="col-6">
          <div 
            onClick={() => setTab('borrow')}
            className="finance-card p-3 text-center cursor-pointer d-flex flex-column align-items-center justify-content-center gap-2"
            style={{
              cursor: 'pointer',
              border: tab === 'borrow' ? '2px solid var(--accent-danger, #ef4444)' : '1px solid var(--border-color)',
              background: tab === 'borrow' 
                ? 'linear-gradient(135deg, rgba(239, 68, 68, 0.12) 0%, rgba(15, 23, 42, 0.6) 100%)' 
                : 'var(--bg-card)',
              boxShadow: tab === 'borrow' ? '0 0 15px rgba(239, 68, 68, 0.12)' : 'none',
              transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              borderRadius: 'var(--radius-md)'
            }}
          >
            <div className={`rounded-circle d-flex align-items-center justify-content-center ${tab === 'borrow' ? 'bg-danger text-white' : 'bg-secondary bg-opacity-10 text-danger'}`} style={{ width: '48px', height: '48px' }}>
              <i className="bi bi-person-fill-down fs-4"></i>
            </div>
            <div>
              <h5 className={`fw-extrabold mb-0 ${tab === 'borrow' ? 'text-white' : 'text-muted'}`}>ديون علي (ادينت من حدا)</h5>
              <span className="small text-muted" style={{ fontSize: '0.75rem' }}>أنا مدين للآخرين بها 🔴</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tab Sum Banner */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 p-3 rounded-3" style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)' }}>
        <span className="text-muted small fw-bold">إجمالي معلقات هذا القسم:</span>
        <span className={`fw-extrabold fs-4 ${tab === 'borrow' ? 'text-danger' : 'text-success'}`}>
          {fmt(unpaidTabSum)} <span className="text-muted fs-6 fw-normal"> / إجمالي السجلات: {fmt(totalTabSum)}</span>
        </span>
      </div>

      {/* Debts List */}
      <div className="d-flex flex-column gap-3 mb-4">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-info" role="status">
              <span className="visually-hidden">جاري التحميل...</span>
            </div>
          </div>
        ) : filteredList.length === 0 ? (
          <div className="card border-0 shadow-sm p-5 text-center text-muted" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-md)' }}>
            <i className="bi bi-journal-bookmark fs-1 d-block mb-3 opacity-40"></i>
            <span>لا توجد ديون مسجلة في هذا التبويب حالياً.</span>
          </div>
        ) : (
          filteredList.map((item) => {
            const overdue = isOverdue(item.due_date, item.status);
            return (
              <div 
                key={item.id} 
                className="finance-card p-3 d-flex justify-content-between align-items-center gap-3"
                style={{ 
                  transition: 'all 0.2s ease',
                  border: overdue 
                    ? '2px solid rgba(245, 158, 11, 0.6)' 
                    : item.status === 'paid'
                      ? '1px solid rgba(16, 185, 129, 0.15)'
                      : '1px solid var(--border-color)',
                  boxShadow: overdue ? '0 0 10px rgba(245, 158, 11, 0.15)' : 'none'
                }}
              >
                {/* Person details */}
                <div className="d-flex align-items-center gap-3 text-truncate">
                  <div className={`rounded-circle d-flex align-items-center justify-content-center ${item.status === 'paid' ? 'bg-success bg-opacity-15 text-success' : tab === 'borrow' ? 'bg-danger bg-opacity-15 text-danger' : 'bg-success bg-opacity-15 text-success'}`} style={{ width: '48px', height: '48px', minWidth: '48px' }}>
                    <i className={`bi ${item.status === 'paid' ? 'bi-check2-circle' : tab === 'borrow' ? 'bi-arrow-up-right' : 'bi-arrow-down-left'}`} style={{ fontSize: '1.4rem' }}></i>
                  </div>
                  <div className="text-truncate">
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <h6 className="fw-bold text-white mb-0 text-truncate">{item.person_name}</h6>
                      <span className={`badge rounded-pill px-2 py-0.5 ${item.status === 'paid' ? 'bg-success bg-opacity-20 text-success border border-success border-opacity-35' : 'bg-warning bg-opacity-20 text-warning border border-warning border-opacity-35'}`} style={{ fontSize: '0.65rem' }}>
                        {item.status === 'paid' ? 'تم السداد كامل 🟢' : 'غير مسدد 🟡'}
                      </span>
                      {overdue && (
                        <span className="badge rounded-pill bg-danger text-white px-2 py-0.5" style={{ fontSize: '0.65rem' }}>
                          متأخر عن السداد ⚠️
                        </span>
                      )}
                    </div>
                    <span className="text-muted small d-block" style={{ fontSize: '0.75rem' }}>
                      تاريخ الاستحقاق المتوقع: <strong className={overdue ? 'text-warning' : 'text-info'}>{item.due_date}</strong>
                    </span>
                    {item.notes && (
                      <span className="text-muted small text-truncate d-block mt-0.5" style={{ fontSize: '0.75rem', maxWidth: '300px' }}>
                        الملاحظات: {item.notes}
                      </span>
                    )}
                  </div>
                </div>

                {/* Amount and Action buttons */}
                <div className="d-flex align-items-center gap-3">
                  <div className={`fw-extrabold fs-5 ${item.status === 'paid' ? 'text-success text-decoration-line-through opacity-60' : tab === 'borrow' ? 'text-danger' : 'text-success'}`} style={{ whiteSpace: 'nowrap' }}>
                    {fmt(item.amount)}
                  </div>
                  <div className="d-flex gap-1 border-start ps-2">
                    {item.status === 'unpaid' && (
                      <button className="btn btn-sm btn-outline-success border-0 p-1.5" onClick={() => handleMarkPaid(item.id)} title="تسجيل تم السداد">
                        <i className="bi bi-check-circle fs-5"></i>
                      </button>
                    )}
                    <button className="btn btn-sm btn-outline-danger border-0 p-1.5" onClick={() => handleDelete(item.id)} title="حذف السجل">
                      <i className="bi bi-trash fs-5"></i>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Modal */}
      {showModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1050 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0" style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)', borderRadius: 'var(--radius-lg)' }}>
              <div className="modal-header border-0 pb-0 justify-content-between">
                <h5 className="modal-title fw-bold">إضافة سجل دين جديد</h5>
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

                  <div className="mb-3">
                    <label className="form-label small text-muted fw-bold text-uppercase">اسم الشخص</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="أدخل اسم الشخص المطالب بالدين..."
                      value={personName}
                      onChange={(e) => setPersonName(e.target.value)}
                    />
                  </div>

                  <div className="row mb-3">
                    <div className="col-6">
                      <label className="form-label small text-muted fw-bold text-uppercase">المبلغ</label>
                      <input 
                        type="number" 
                        step="0.01"
                        className="form-control" 
                        placeholder="0.00"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small text-muted fw-bold text-uppercase">نوع الدين</label>
                      <select 
                        className="form-select"
                        value={debtType}
                        onChange={(e) => setDebtType(e.target.value)}
                      >
                        <option value="lend">أقرضت (حدا ادين مني)</option>
                        <option value="borrow">اقترضت (ادينت من حدا)</option>
                      </select>
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label small text-muted fw-bold text-uppercase">تاريخ استحقاق السداد المتوقع</label>
                    <input 
                      type="date" 
                      className="form-control" 
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label small text-muted fw-bold text-uppercase">تفاصيل أو ملاحظات (اختياري)</label>
                    <textarea 
                      className="form-control" 
                      rows="3" 
                      placeholder="أدخل أي تفاصيل مثل شروط الدفع..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    ></textarea>
                  </div>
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
