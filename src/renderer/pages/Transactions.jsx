import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';

export default function Transactions() {
  const { userId } = useSelector(state => state.user);
  const { currency } = useSelector(state => state.settings);

  // Tab State: 'expenses' or 'incomes'
  const [tab, setTab] = useState('expenses');
  const [list, setList] = useState([]);
  const [month, setMonth] = useState(new Date().toISOString().substring(0, 7));
  const [categoryFilter, setCategoryFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);

  // Form State (Add / Edit Modal)
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [date, setDate] = useState(new Date().toISOString().substring(0, 10));
  const [notes, setNotes] = useState('');
  
  const [formError, setFormError] = useState('');

  const expenseCategories = ['Food', 'Transport', 'Shopping', 'Bills', 'Internet', 'Education', 'Entertainment', 'Health', 'Other'];
  const incomeCategories = ['Salary', 'Freelance', 'Investments', 'Gifts', 'Other'];

  const fetchTransactions = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      let res;
      if (tab === 'expenses') {
        res = await window.api.getExpenses(userId, { month });
      } else {
        res = await window.api.getIncomes(userId, { month });
      }

      if (res.success) {
        setList(res.expenses || res.incomes || []);
      }
    } catch (e) {
      console.error('Failed to load transactions:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, [userId, tab, month]);

  const handleOpenAddModal = () => {
    setIsEditing(false);
    setSelectedId(null);
    setTitle('');
    setAmount('');
    setCategory(tab === 'expenses' ? 'Food' : 'Salary');
    setDate(new Date().toISOString().substring(0, 10));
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
      setFormError('Please fill in all required fields.');
      return;
    }

    if (parseFloat(amount) <= 0) {
      setFormError('Amount must be a positive number.');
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
        if (tab === 'expenses') {
          res = await window.api.editExpense(selectedId, payload);
        } else {
          res = await window.api.editIncome(selectedId, payload);
        }
      } else {
        if (tab === 'expenses') {
          res = await window.api.addExpense(userId, payload);
        } else {
          res = await window.api.addIncome(userId, payload);
        }
      }

      if (res.success) {
        setShowModal(false);
        fetchTransactions();
      } else {
        setFormError(res.error || 'Failed to save transaction.');
      }
    } catch (err) {
      setFormError(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this transaction?')) return;
    try {
      let res;
      if (tab === 'expenses') {
        res = await window.api.deleteExpense(id);
      } else {
        res = await window.api.deleteIncome(id);
      }
      if (res.success) {
        fetchTransactions();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  // Filter lists in memory
  const filteredList = list.filter(item => {
    const matchesCategory = categoryFilter === '' || item.category === categoryFilter;
    const matchesSearch = item.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (item.notes && item.notes.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const totalSum = filteredList.reduce((acc, curr) => acc + curr.amount, 0);

  const fmt = (val) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency
    }).format(val);
  };

  // Badge coloring helpers
  const getCategoryBadgeClass = (cat) => {
    const dangerCats = ['Food', 'Bills', 'Health'];
    const warningCats = ['Transport', 'Shopping', 'Internet'];
    const infoCats = ['Entertainment', 'Education', 'Salary', 'Freelance'];
    
    if (dangerCats.includes(cat)) return 'bg-danger-subtle text-danger border border-danger-subtle';
    if (warningCats.includes(cat)) return 'bg-warning-subtle text-warning border border-warning-subtle';
    if (infoCats.includes(cat)) return 'bg-info-subtle text-info border border-info-subtle';
    return 'bg-secondary-subtle text-secondary border border-secondary-subtle';
  };

  return (
    <div className="container-fluid animate-fade-in p-0">
      {/* Header Panel */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h1 className="fw-extrabold text-white mb-0" style={{ fontFamily: 'var(--font-display)' }}>Transactions Manager</h1>
          <p className="text-muted mb-0">Record and classify all your incomes and expenses</p>
        </div>
        <button className="btn btn-gradient px-4 py-2" onClick={handleOpenAddModal}>
          <i className="bi bi-plus-lg me-2"></i>
          Add {tab === 'expenses' ? 'Expense' : 'Income'}
        </button>
      </div>

      {/* Tabs bar */}
      <div className="card border-0 mb-4 shadow-sm" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-md)' }}>
        <div className="card-body p-2 d-flex gap-2">
          <button 
            className={`btn flex-grow-1 py-2 fw-semibold border-0 ${tab === 'expenses' ? 'btn-gradient' : 'text-secondary btn-link text-decoration-none'}`} 
            onClick={() => { setTab('expenses'); setCategoryFilter(''); }}
          >
            <i className="bi bi-dash-circle-dotted me-2"></i>Expenses
          </button>
          <button 
            className={`btn flex-grow-1 py-2 fw-semibold border-0 ${tab === 'incomes' ? 'btn-gradient' : 'text-secondary btn-link text-decoration-none'}`} 
            onClick={() => { setTab('incomes'); setCategoryFilter(''); }}
          >
            <i className="bi bi-plus-circle-dotted me-2"></i>Incomes
          </button>
        </div>
      </div>

      {/* Filters Card */}
      <div className="card border-0 mb-4 shadow-sm" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-md)' }}>
        <div className="card-body p-3">
          <div className="row g-3">
            {/* Search Input */}
            <div className="col-12 col-md-4">
              <div className="input-group">
                <span className="input-group-text bg-secondary border-0 text-muted"><i className="bi bi-search"></i></span>
                <input 
                  type="text" 
                  className="form-control" 
                  placeholder="Search transactions..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            {/* Category Filter */}
            <div className="col-12 col-sm-6 col-md-4">
              <select 
                className="form-select"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="">All Categories</option>
                {tab === 'expenses' 
                  ? expenseCategories.map(c => <option key={c} value={c}>{c}</option>)
                  : incomeCategories.map(c => <option key={c} value={c}>{c}</option>)
                }
              </select>
            </div>

            {/* Month Filter */}
            <div className="col-12 col-sm-6 col-md-4">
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

      {/* Transactions Summary Header */}
      <div className="card border-0 mb-4 bg-secondary bg-opacity-25" style={{ borderRadius: 'var(--radius-sm)' }}>
        <div className="card-body d-flex justify-content-between align-items-center py-2 px-3">
          <span className="small text-muted fw-bold text-uppercase">
            Total Filtered {tab === 'expenses' ? 'Expenses' : 'Incomes'}
          </span>
          <span className={`fw-extrabold fs-5 ${tab === 'expenses' ? 'text-danger' : 'text-success'}`}>
            {fmt(totalSum)}
          </span>
        </div>
      </div>

      {/* Transactions Table/List */}
      <div className="card border-0 shadow-sm" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-md)' }}>
        <div className="card-body p-0">
          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-info" role="status"></div>
              <p className="text-muted mt-2 small">Syncing database entries...</p>
            </div>
          ) : filteredList.length > 0 ? (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0" style={{ color: 'var(--text-primary)' }}>
                <thead className="table-secondary text-uppercase small" style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <tr>
                    <th className="py-3 px-4" style={{ backgroundColor: 'transparent', color: 'var(--text-muted)' }}>Date</th>
                    <th className="py-3" style={{ backgroundColor: 'transparent', color: 'var(--text-muted)' }}>Title</th>
                    <th className="py-3" style={{ backgroundColor: 'transparent', color: 'var(--text-muted)' }}>Category</th>
                    <th className="py-3" style={{ backgroundColor: 'transparent', color: 'var(--text-muted)' }}>Notes</th>
                    <th className="py-3 text-end" style={{ backgroundColor: 'transparent', color: 'var(--text-muted)' }}>Amount</th>
                    <th className="py-3 text-center" style={{ width: '120px', backgroundColor: 'transparent', color: 'var(--text-muted)' }}>Actions</th>
                  </tr>
                </thead>
                <tbody style={{ borderBottom: 'none' }}>
                  {filteredList.map(item => (
                    <tr key={item.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td className="py-3 px-4 fw-medium text-muted" style={{ fontSize: '0.88rem' }}>{item.date}</td>
                      <td className="py-3 fw-bold">{item.title}</td>
                      <td className="py-3">
                        <span className={`badge badge-category ${getCategoryBadgeClass(item.category)}`}>
                          {item.category}
                        </span>
                      </td>
                      <td className="py-3 text-muted text-truncate small" style={{ maxWidth: '200px' }} title={item.notes}>
                        {item.notes || <span className="text-opacity-25">-</span>}
                      </td>
                      <td className={`py-3 text-end fw-extrabold ${tab === 'expenses' ? 'text-danger' : 'text-success'}`}>
                        {fmt(item.amount)}
                      </td>
                      <td className="py-3 text-center">
                        <div className="d-flex justify-content-center gap-2">
                          <button 
                            className="btn btn-sm btn-outline-info border-0"
                            onClick={() => handleOpenEditModal(item)}
                            title="Edit"
                          >
                            <i className="bi bi-pencil"></i>
                          </button>
                          <button 
                            className="btn btn-sm btn-outline-danger border-0"
                            onClick={() => handleDelete(item.id)}
                            title="Delete"
                          >
                            <i className="bi bi-trash"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-5 text-muted">
              <i className="bi bi-inboxes fs-1 mb-3 d-block text-muted text-opacity-50"></i>
              No transactions recorded for this criteria.
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(5px)' }} tabIndex="-1">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-lg)' }}>
              <div className="modal-header border-0 pb-0">
                <h5 className="modal-title fw-bold text-white">
                  {isEditing ? 'Edit' : 'Add'} {tab === 'expenses' ? 'Expense' : 'Income'}
                </h5>
                <button type="button" className="btn-close btn-close-white" onClick={() => setShowModal(false)} aria-label="Close"></button>
              </div>
              
              <form onSubmit={handleSave}>
                <div className="modal-body">
                  {formError && (
                    <div className="alert alert-danger py-2 px-3 small border-0 text-center" style={{ borderRadius: 'var(--radius-sm)' }}>
                      {formError}
                    </div>
                  )}

                  <div className="mb-3">
                    <label className="form-label small text-muted fw-bold text-uppercase">Title *</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="e.g. Grocery shopping, Salary payment" 
                      value={title} 
                      onChange={(e) => setTitle(e.target.value)}
                      required 
                    />
                  </div>

                  <div className="row mb-3">
                    <div className="col">
                      <label className="form-label small text-muted fw-bold text-uppercase">Amount *</label>
                      <input 
                        type="number" 
                        step="0.01" 
                        className="form-control" 
                        placeholder="0.00" 
                        value={amount} 
                        onChange={(e) => setAmount(e.target.value)}
                        required 
                      />
                    </div>
                    <div className="col">
                      <label className="form-label small text-muted fw-bold text-uppercase">Category *</label>
                      <select 
                        className="form-select" 
                        value={category} 
                        onChange={(e) => setCategory(e.target.value)}
                        required
                      >
                        {tab === 'expenses' 
                          ? expenseCategories.map(c => <option key={c} value={c}>{c}</option>)
                          : incomeCategories.map(c => <option key={c} value={c}>{c}</option>)
                        }
                      </select>
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label small text-muted fw-bold text-uppercase">Date *</label>
                    <input 
                      type="date" 
                      className="form-control" 
                      value={date} 
                      onChange={(e) => setDate(e.target.value)}
                      required 
                    />
                  </div>

                  <div className="mb-2">
                    <label className="form-label small text-muted fw-bold text-uppercase">Notes</label>
                    <textarea 
                      className="form-control" 
                      rows="3" 
                      placeholder="Optional details..." 
                      value={notes} 
                      onChange={(e) => setNotes(e.target.value)}
                    ></textarea>
                  </div>
                </div>

                <div className="modal-footer border-0 pt-0">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-gradient px-4">Save Changes</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
