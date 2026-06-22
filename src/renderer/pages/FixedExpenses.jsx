import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';

export default function FixedExpenses() {
  const { userId } = useSelector(state => state.user);
  const { currency } = useSelector(state => state.settings);

  // States
  const [list, setList] = useState([]);
  const [month, setMonth] = useState(new Date().toISOString().substring(0, 7));
  const [categoryFilter, setCategoryFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);

  // Total Budget Limit states
  const [totalBudget, setTotalBudget] = useState(0);
  const [budgetInput, setBudgetInput] = useState('');
  const [budgetSaving, setBudgetSaving] = useState(false);
  const [budgetMsg, setBudgetMsg] = useState('');

  // Form State
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [date, setDate] = useState(new Date().toISOString().substring(0, 10));
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const fixedExpenseCategories = ['إيجار المحل', 'كهرباء', 'إنترنت', 'مصاريف ثابتة أخرى'];
  const allFixedCategories = [...fixedExpenseCategories, 'Rent', 'Electricity', 'Internet', 'Bills', 'Other Fixed'];

  const fetchFixedExpenses = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const res = await window.api.getExpenses(userId, { month });
      if (res.success) {
        const rawList = res.expenses || [];
        // Filter: only show fixed expenses
        const filtered = rawList.filter(item => allFixedCategories.includes(item.category));
        setList(filtered);
      }

      // Fetch the Total budget for this month
      const budgetRes = await window.api.getBudgets(userId, month);
      if (budgetRes.success) {
        const totalB = budgetRes.budgets.find(b => b.category === 'Total');
        if (totalB) {
          setTotalBudget(totalB.limit_amount);
          setBudgetInput(totalB.limit_amount.toString());
        } else {
          setTotalBudget(0);
          setBudgetInput('');
        }
      }
    } catch (e) {
      console.error('Failed to load fixed expenses:', e);
    } finally {
      setLoading(false);
    }
  };

  // State to calculate all monthly expenses (both daily and fixed) to compare against total budget
  const [allExpensesSum, setAllExpensesSum] = useState(0);
  const fetchAllExpensesSum = async () => {
    if (!userId) return;
    try {
      const res = await window.api.getExpenses(userId, { month });
      if (res.success) {
        const sum = res.expenses.reduce((acc, curr) => acc + curr.amount, 0);
        setAllExpensesSum(sum);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchFixedExpenses();
    fetchAllExpensesSum();
    setBudgetMsg('');
  }, [userId, month]);

  const handleSaveBudget = async () => {
    if (!userId) return;
    const limit = parseFloat(budgetInput);
    if (isNaN(limit) || limit < 0) {
      setBudgetMsg('يرجى إدخال مبلغ ميزانية صحيح.');
      return;
    }
    setBudgetSaving(true);
    setBudgetMsg('');
    try {
      const res = await window.api.setBudget(userId, 'Total', limit, month);
      if (res.success) {
        setTotalBudget(limit);
        setBudgetMsg('تم حفظ الميزانية الشهرية بنجاح!');
        // Refresh calculations
        fetchAllExpensesSum();
      } else {
        setBudgetMsg('فشل حفظ الميزانية.');
      }
    } catch (e) {
      setBudgetMsg(e.message);
    } finally {
      setBudgetSaving(false);
    }
  };

  const handleOpenAddModal = () => {
    setIsEditing(false);
    setSelectedId(null);
    setTitle('');
    setAmount('');
    setCategory('إيجار المحل');
    setDate(new Date().toISOString().substring(0, 10));
    setNotes('');
    setFormError('');
    setShowModal(true);
  };

  const handleQuickAdd = (cat) => {
    setIsEditing(false);
    setSelectedId(null);
    setTitle(`${cat} - ${month}`);
    setAmount('');
    setCategory(cat);
    // Use the first day of the selected month or today's date
    const today = new Date().toISOString().substring(0, 10);
    const selectedMonthDay = today.startsWith(month) ? today : `${month}-01`;
    setDate(selectedMonthDay);
    setNotes('');
    setFormError('');
    setShowModal(true);
  };

  const handleOpenEditModal = (item) => {
    setIsEditing(true);
    setSelectedId(item.id);
    setTitle(item.title);
    setAmount(item.amount.toString());
    setCategory(item.category);
    setDate(item.date);
    setNotes(item.notes || '');
    setFormError('');
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!title.trim() || !amount || !category || !date) {
      setFormError('يرجى ملء جميع الحقول المطلوبة.');
      return;
    }

    if (parseFloat(amount) <= 0) {
      setFormError('يجب أن يكون المبلغ رقماً موجباً.');
      return;
    }

    const payload = {
      title: title.trim(),
      amount: parseFloat(amount),
      category,
      date,
      notes
    };

    try {
      let res;
      if (isEditing) {
        res = await window.api.editExpense(selectedId, payload);
      } else {
        res = await window.api.addExpense(userId, payload);
      }

      if (res.success) {
        setShowModal(false);
        fetchFixedExpenses();
        fetchAllExpensesSum();
      } else {
        setFormError(res.error || 'فشلت عملية الحفظ.');
      }
    } catch (err) {
      setFormError(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('هل أنت متأكد من حذف هذه المعاملة؟')) return;
    try {
      const res = await window.api.deleteExpense(id);
      if (res.success) {
        fetchFixedExpenses();
        fetchAllExpensesSum();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const rentItem = list.find(item => item.category === 'إيجار المحل' || item.category === 'Rent');
  const electricityItem = list.find(item => item.category === 'كهرباء' || item.category === 'Electricity');
  const internetItem = list.find(item => item.category === 'إنترنت' || item.category === 'Internet');

  const filteredList = list.filter(item => {
    const matchesCategory = categoryFilter === '' || item.category === categoryFilter;
    const matchesSearch = item.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (item.notes && item.notes.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const otherFixedList = filteredList.filter(item => 
    item.category !== 'إيجار المحل' && item.category !== 'Rent' &&
    item.category !== 'كهرباء' && item.category !== 'Electricity' &&
    item.category !== 'إنترنت' && item.category !== 'Internet'
  );

  const fixedSum = filteredList.reduce((acc, curr) => acc + curr.amount, 0);

  const fmt = (val) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency
    }).format(val);
  };

  // Percentage spent
  const percentSpent = totalBudget > 0 ? Math.min(100, Math.round((allExpensesSum / totalBudget) * 100)) : 0;
  const isBudgetExceeded = totalBudget > 0 && allExpensesSum > totalBudget;

  return (
    <div className="container-fluid animate-fade-in p-0" style={{ direction: 'rtl', textAlign: 'right' }}>
      {/* Header Panel */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h1 className="fw-extrabold text-white mb-0" style={{ fontFamily: 'var(--font-display)' }}>المصاريف الشهرية الثابتة</h1>
          <p className="text-muted mb-0">تتبع مصاريفك الدورية الثابتة مثل إيجار المحل، فواتير الكهرباء، والإنترنت</p>
        </div>
        <button className="btn btn-gradient px-4 py-2" onClick={handleOpenAddModal}>
          <i className="bi bi-plus-lg ms-2"></i>
          إضافة مصروف ثابت
        </button>
      </div>

      <div className="row g-4 mb-4">
        {/* Left column: Expenses list */}
        <div className="col-12 col-lg-8">
          
          {/* Core Basic Expenses Grid */}
          <div className="row g-3 mb-4">
            {/* Shop Rent Card */}
            <div className="col-12 col-md-4">
              <div className="finance-card card-primary h-100 d-flex flex-column justify-content-between">
                <div>
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="badge bg-primary bg-opacity-15 text-primary px-2.5 py-1 rounded small">أساسي ثابت</span>
                    <i className="bi bi-shop fs-4 text-info"></i>
                  </div>
                  <h6 className="fw-bold text-white mb-1">إيجار المحل</h6>
                  <p className="text-muted small mb-3" style={{ fontSize: '0.8rem' }}>إيجار المحل الشهري</p>
                </div>
                <div>
                  {rentItem ? (
                    <>
                      <div className="fw-extrabold text-white fs-3 mb-1">{fmt(rentItem.amount)}</div>
                      <div className="text-muted small text-truncate mb-3" style={{ fontSize: '0.75rem' }}>{rentItem.notes || 'تم الدفع'}</div>
                      <div className="d-flex gap-2">
                        <button className="btn btn-sm btn-outline-info flex-grow-1" onClick={() => handleOpenEditModal(rentItem)}>تعديل</button>
                        <button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(rentItem.id)}><i className="bi bi-trash"></i></button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-danger small fw-bold mb-3" style={{ fontSize: '0.8rem' }}><i className="bi bi-exclamation-circle-fill ms-1"></i>لم يسجل بعد</div>
                      <button className="btn btn-sm btn-gradient w-100" onClick={() => handleQuickAdd('إيجار المحل')}>تسجيل القيمة</button>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Electricity Card */}
            <div className="col-12 col-md-4">
              <div className="finance-card card-warning h-100 d-flex flex-column justify-content-between">
                <div>
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="badge bg-warning bg-opacity-15 text-warning px-2.5 py-1 rounded small">أساسي ثابت</span>
                    <i className="bi bi-lightning-charge fs-4 text-warning"></i>
                  </div>
                  <h6 className="fw-bold text-white mb-1">الكهرباء</h6>
                  <p className="text-muted small mb-3" style={{ fontSize: '0.8rem' }}>فاتورة المولد والاشتراك</p>
                </div>
                <div>
                  {electricityItem ? (
                    <>
                      <div className="fw-extrabold text-white fs-3 mb-1">{fmt(electricityItem.amount)}</div>
                      <div className="text-muted small text-truncate mb-3" style={{ fontSize: '0.75rem' }}>{electricityItem.notes || 'تم الدفع'}</div>
                      <div className="d-flex gap-2">
                        <button className="btn btn-sm btn-outline-info flex-grow-1" onClick={() => handleOpenEditModal(electricityItem)}>تعديل</button>
                        <button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(electricityItem.id)}><i className="bi bi-trash"></i></button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-danger small fw-bold mb-3" style={{ fontSize: '0.8rem' }}><i className="bi bi-exclamation-circle-fill ms-1"></i>لم يسجل بعد</div>
                      <button className="btn btn-sm btn-gradient w-100" onClick={() => handleQuickAdd('كهرباء')}>تسجيل القيمة</button>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Internet Card */}
            <div className="col-12 col-md-4">
              <div className="finance-card card-info h-100 d-flex flex-column justify-content-between">
                <div>
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="badge bg-info bg-opacity-15 text-info px-2.5 py-1 rounded small">أساسي ثابت</span>
                    <i className="bi bi-wifi fs-4 text-info"></i>
                  </div>
                  <h6 className="fw-bold text-white mb-1">الإنترنت</h6>
                  <p className="text-muted small mb-3" style={{ fontSize: '0.8rem' }}>فاتورة اشتراك الإنترنت</p>
                </div>
                <div>
                  {internetItem ? (
                    <>
                      <div className="fw-extrabold text-white fs-3 mb-1">{fmt(internetItem.amount)}</div>
                      <div className="text-muted small text-truncate mb-3" style={{ fontSize: '0.75rem' }}>{internetItem.notes || 'تم الدفع'}</div>
                      <div className="d-flex gap-2">
                        <button className="btn btn-sm btn-outline-info flex-grow-1" onClick={() => handleOpenEditModal(internetItem)}>تعديل</button>
                        <button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(internetItem.id)}><i className="bi bi-trash"></i></button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-danger small fw-bold mb-3" style={{ fontSize: '0.8rem' }}><i className="bi bi-exclamation-circle-fill ms-1"></i>لم يسجل بعد</div>
                      <button className="btn btn-sm btn-gradient w-100" onClick={() => handleQuickAdd('إنترنت')}>تسجيل القيمة</button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Filters Card */}
          <div className="card border-0 mb-4 shadow-sm" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-md)' }}>
            <div className="card-body p-3">
              <div className="row g-3">
                <div className="col-12 col-md-5">
                  <div className="input-group">
                    <span className="input-group-text bg-secondary border-0 text-muted"><i className="bi bi-search"></i></span>
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="ابحث في المصاريف الثابتة الإضافية..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                </div>

                <div className="col-12 col-sm-6 col-md-4">
                  <select 
                    className="form-select"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                  >
                    <option value="">جميع الفئات الثابتة</option>
                    {fixedExpenseCategories.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div className="col-12 col-sm-6 col-md-3">
                  <input 
                    type="month" 
                    className="form-control" 
                    value={month} 
                    onChange={(e) => setMonth(e.target.value)} 
                  />
                </div>
              </div>
            </div>
          </div>

          {/* List Card */}
          <div className="card border-0 shadow-sm" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-md)' }}>
            <div className="card-body p-0">
              {loading ? (
                <div className="text-center py-5">
                  <div className="spinner-border text-info" role="status">
                    <span className="visually-hidden">جاري التحميل...</span>
                  </div>
                </div>
              ) : otherFixedList.length === 0 ? (
                <div className="text-center py-5 text-muted">
                  <i className="bi bi-inbox fs-1 d-block mb-3 opacity-50"></i>
                  <span>لا توجد مصاريف ثابتة إضافية مسجلة لهذا الشهر.</span>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0" style={{ color: 'var(--text-primary)' }}>
                    <thead className="table-dark" style={{ backgroundColor: 'var(--bg-secondary)' }}>
                      <tr>
                        <th className="ps-4 text-end">العنوان</th>
                        <th className="text-end">المبلغ</th>
                        <th className="text-end">الفئة</th>
                        <th className="text-end">التاريخ</th>
                        <th className="text-end">ملاحظات</th>
                        <th className="pe-4 text-center">خيارات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {otherFixedList.map((item) => (
                        <tr key={item.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                          <td className="ps-4 fw-bold text-end">{item.title}</td>
                          <td className="text-danger fw-bold text-end">-{fmt(item.amount)}</td>
                          <td className="text-end">
                            <span className="badge px-2.5 py-1.5 rounded-pill small bg-danger-subtle text-danger border border-danger-subtle">
                              {item.category}
                            </span>
                          </td>
                          <td className="text-end">{item.date}</td>
                          <td className="text-muted small text-truncate text-end" style={{ maxWidth: '150px' }}>{item.notes || '-'}</td>
                          <td className="pe-4 text-center">
                            <div className="d-inline-flex gap-2">
                              <button className="btn btn-sm btn-outline-info border-0" onClick={() => handleOpenEditModal(item)} title="تعديل">
                                <i className="bi bi-pencil-square"></i>
                              </button>
                              <button className="btn btn-sm btn-outline-danger border-0" onClick={() => handleDelete(item.id)} title="حذف">
                                <i className="bi bi-trash"></i>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right column: Budget manager */}
        <div className="col-12 col-lg-4">
          {/* Budget Setting Card */}
          <div className="card border-0 mb-4 shadow-sm p-4" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-md)' }}>
            <h5 className="fw-bold mb-3 text-info"><i className="bi bi-bell-fill ms-2"></i>تحديد ميزانية الشهر</h5>
            <p className="text-muted small mb-4">حدد الميزانية الشهرية الإجمالية لتلقي إشعارات تنبيهية تلقائية عند تجاوزها.</p>
            
            {budgetMsg && (
              <div className={`alert py-2 px-3 small border-0 text-center rounded-3 mb-3 ${budgetMsg.includes('بنجاح') ? 'alert-success' : 'alert-danger'}`}>
                {budgetMsg}
              </div>
            )}

            <div className="mb-3">
              <label className="form-label small text-muted fw-bold">الحد الأقصى للمصاريف ({currency}):</label>
              <div className="input-group">
                <input 
                  type="number" 
                  className="form-control" 
                  placeholder="حدد الحد الأقصى"
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                />
                <button 
                  className="btn btn-gradient px-3" 
                  onClick={handleSaveBudget}
                  disabled={budgetSaving}
                >
                  {budgetSaving ? 'جاري الحفظ...' : 'حفظ'}
                </button>
              </div>
            </div>
          </div>

          {/* Budget status card */}
          <div className="card border-0 shadow-sm p-4 text-center" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-md)' }}>
            <h5 className="fw-bold mb-3 text-white">حالة الإنفاق والميزانية</h5>
            
            {totalBudget === 0 ? (
              <div className="py-4 text-muted">
                <i className="bi bi-info-circle fs-3 d-block mb-2 text-warning"></i>
                <span>لم تقم بتحديد ميزانية إجمالية لهذا الشهر بعد.</span>
              </div>
            ) : (
              <div className="py-3">
                <div className="mb-2 text-muted small">إجمالي ما صرفته هذا الشهر (ثابت ويومي):</div>
                <h3 className={`fw-extrabold mb-1 ${isBudgetExceeded ? 'text-danger' : 'text-success'}`}>{fmt(allExpensesSum)}</h3>
                <div className="text-muted small mb-4">من أصل ميزانية مسموحة: <strong>{fmt(totalBudget)}</strong></div>

                {/* Progress bar */}
                <div className="progress mb-3" style={{ height: '14px', backgroundColor: 'var(--bg-secondary)', borderRadius: '8px' }}>
                  <div 
                    className={`progress-bar rounded-pill ${isBudgetExceeded ? 'bg-danger' : 'bg-info'}`} 
                    role="progressbar" 
                    style={{ width: `${percentSpent}%` }} 
                    aria-valuenow={percentSpent} 
                    aria-valuemin="0" 
                    aria-valuemax="100"
                  ></div>
                </div>

                <div className="d-flex justify-content-between small text-muted mb-4">
                  <span>تم استهلاك {percentSpent}%</span>
                  <span>المتبقي: {fmt(Math.max(0, totalBudget - allExpensesSum))}</span>
                </div>

                {isBudgetExceeded ? (
                  <div className="alert alert-danger border-0 p-3 rounded-3 text-start small mb-0">
                    <div className="fw-bold mb-1"><i className="bi bi-exclamation-octagon-fill ms-1"></i> ميزانيتك في خطر!</div>
                    لقد تجاوزت ميزانيتك الشهرية المخصصة بمقدار <strong>{fmt(allExpensesSum - totalBudget)}</strong>. يرجى مراجعة الواجهة الرابعة للحصول على نصائح لتقليل المصاريف.
                  </div>
                ) : (
                  <div className="alert alert-success border-0 p-3 rounded-3 text-start small mb-0">
                    <div className="fw-bold mb-1"><i className="bi bi-check-circle-fill ms-1"></i> الميزانية ممتازة!</div>
                    وضعك المالي مستقر وتحت ميزانيتك المحددة لهذا الشهر. واصل الإنفاق الذكي!
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Save Modal */}
      {showModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1050 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0" style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)', borderRadius: 'var(--radius-lg)' }}>
              <div className="modal-header border-0 pb-0 justify-content-between">
                <h5 className="modal-title fw-bold">{isEditing ? 'تعديل المصروف الثابت' : 'إضافة مصروف ثابت جديد'}</h5>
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
                    <label className="form-label small text-muted fw-bold text-uppercase">الوصف (مثال: إيجار المحل لشهر يونيو، فاتورة كهرباء المولد)</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="العنوان"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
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
                      <label className="form-label small text-muted fw-bold text-uppercase">الفئة</label>
                      <select 
                        className="form-select"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                      >
                        {fixedExpenseCategories.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label small text-muted fw-bold text-uppercase">التاريخ</label>
                    <input 
                      type="date" 
                      className="form-control" 
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label small text-muted fw-bold text-uppercase">ملاحظات (اختياري)</label>
                    <textarea 
                      className="form-control" 
                      rows="3" 
                      placeholder="أي تفاصيل إضافية عن الفاتورة..."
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
