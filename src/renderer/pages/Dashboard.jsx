import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { jsPDF } from 'jspdf';

export default function Dashboard() {
  const { userId } = useSelector(state => state.user);
  const { currency } = useSelector(state => state.settings);
  
  const [month, setMonth] = useState(new Date().toISOString().substring(0, 7)); // YYYY-MM
  const [summary, setSummary] = useState({
    totalIncome: 0,
    totalExpenses: 0,
    totalSavings: 0,
    remainingBalance: 0,
    totalBorrowed: 0,
    totalLent: 0,
    healthScore: 50
  });
  const [monthlyTrends, setMonthlyTrends] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      // 1. Get financial summary for selected month
      const sumRes = await window.api.getSummary(userId, month);
      if (sumRes.success) {
        setSummary(sumRes.summary);
      }

      // 2. Get 6-month historical trends
      const trendRes = await window.api.getMonthlyTrends(userId);
      if (trendRes.success) {
        setMonthlyTrends(trendRes.trends);
      }

      // 3. Get notifications
      const notifRes = await window.api.getNotifications(userId);
      if (notifRes.success) {
        setNotifications(notifRes.notifications.filter(n => n.is_read === 0).slice(0, 4));
      }
    } catch (e) {
      console.error('Failed to load dashboard data:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [userId, month]);

  const handleDismissNotification = async (id) => {
    try {
      const res = await window.api.markNotificationRead(id);
      if (res.success) {
        setNotifications(prev => prev.filter(n => n.id !== id));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleExportPDF = async () => {
    if (!userId) return;
    try {
      // 1. Fetch all detailed transaction lists for the month
      const incRes = await window.api.getIncomes(userId, { month });
      const expRes = await window.api.getExpenses(userId, { month });
      const budgetRes = await window.api.getBudgets(userId, month);
      const savingsRes = await window.api.getSavings(userId);
      const debtRes = await window.api.getDebts(userId);

      const incomes = incRes.success ? incRes.incomes : [];
      const expenses = expRes.success ? expRes.expenses : [];
      const budgets = budgetRes.success ? budgetRes.budgets : [];
      const savingsGoals = savingsRes.success ? savingsRes.savings : [];
      const debts = debtRes.success ? debtRes.debts : [];

      // Initialize PDF document
      const doc = new jsPDF();
      let y = 20;

      // Title & Branding
      doc.setFillColor(15, 23, 42); // slate-900 color
      doc.rect(0, 0, 210, 35, 'F');
      
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(22);
      doc.text('Smart Budget AI Statement', 15, 23);
      
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(`Report Month: ${month}   |   Exported: ${new Date().toLocaleDateString()}`, 15, 30);

      // KPI Summary Block
      y = 50;
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('Monthly Cashflow Summary', 15, y);
      
      y += 8;
      doc.setDrawColor(226, 232, 240);
      doc.line(15, y, 195, y);
      
      y += 10;
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('Total Income:', 15, y);
      doc.setFont('helvetica', 'normal');
      doc.text(fmt(summary.totalIncome), 60, y);

      doc.setFont('helvetica', 'bold');
      doc.text('Total Expenses:', 110, y);
      doc.setFont('helvetica', 'normal');
      doc.text(fmt(summary.totalExpenses), 150, y);

      y += 8;
      doc.setFont('helvetica', 'bold');
      doc.text('Net Balance:', 15, y);
      doc.setFont('helvetica', 'normal');
      doc.text(fmt(summary.remainingBalance), 60, y);

      doc.setFont('helvetica', 'bold');
      doc.text('Financial Health Score:', 110, y);
      doc.setFont('helvetica', 'normal');
      doc.text(`${summary.healthScore} / 100`, 150, y);

      // Category Budget Breakdown
      y += 20;
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('Category Budget Performance', 15, y);
      y += 8;
      doc.line(15, y, 195, y);

      y += 10;
      doc.setFontSize(10);
      // Header for budget breakdown table
      doc.setFont('helvetica', 'bold');
      doc.text('Category', 15, y);
      doc.text('Spent Amount', 80, y);
      doc.text('Budget Limit', 140, y);
      y += 6;

      doc.setFont('helvetica', 'normal');
      const categoriesList = ['Food', 'Transport', 'Shopping', 'Bills', 'Internet', 'Education', 'Entertainment', 'Health', 'Other'];
      categoriesList.forEach(cat => {
        const budget = budgets.find(b => b.category === cat);
        const spentVal = expenses.filter(e => e.category === cat).reduce((sum, e) => sum + e.amount, 0);
        
        if (budget || spentVal > 0) {
          doc.text(cat, 15, y);
          doc.text(fmt(spentVal), 80, y);
          doc.text(budget ? fmt(budget.limit_amount) : 'No Limit', 140, y);
          y += 7;
          
          if (y > 270) {
            doc.addPage();
            y = 20;
          }
        }
      });

      // Detailed Expenses list
      y += 15;
      if (y > 250) { doc.addPage(); y = 20; }
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('Detailed Expenses List', 15, y);
      y += 8;
      doc.line(15, y, 195, y);
      y += 10;

      // Table headers for transactions
      doc.setFont('helvetica', 'bold');
      doc.text('Date', 15, y);
      doc.text('Title', 45, y);
      doc.text('Category', 110, y);
      doc.text('Amount', 170, y);
      y += 6;

      doc.setFont('helvetica', 'normal');
      expenses.forEach(exp => {
        doc.text(exp.date, 15, y);
        doc.text(exp.title.substring(0, 30), 45, y);
        doc.text(exp.category, 110, y);
        doc.text(fmt(exp.amount), 170, y);
        y += 7;
        
        if (y > 275) {
          doc.addPage();
          y = 20;
        }
      });

      // Savings Milestones
      if (savingsGoals.length > 0) {
        y += 15;
        if (y > 250) { doc.addPage(); y = 20; }
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text('Savings Goals Progress', 15, y);
        y += 8;
        doc.line(15, y, 195, y);
        y += 10;

        doc.setFont('helvetica', 'bold');
        doc.text('Goal Name', 15, y);
        doc.text('Saved Amount', 80, y);
        doc.text('Target Amount', 140, y);
        y += 6;

        doc.setFont('helvetica', 'normal');
        savingsGoals.forEach(g => {
          doc.text(g.goal_name, 15, y);
          doc.text(fmt(g.saved_amount), 80, y);
          doc.text(fmt(g.target_amount), 140, y);
          y += 7;
          
          if (y > 275) {
            doc.addPage();
            y = 20;
          }
        });
      }

      // Save PDF statement
      doc.save(`smart-budget-statement-${month}.pdf`);

    } catch (err) {
      console.error('Failed to generate PDF:', err);
      alert('Error generating PDF statement: ' + err.message);
    }
  };

  // Helper to format currency values
  const fmt = (val) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency
    }).format(val);
  };

  // Helper to get Health Score color class
  const getScoreColor = (score) => {
    if (score >= 85) return '#10b981'; // Green
    if (score >= 70) return '#06b6d4'; // Cyan
    if (score >= 50) return '#f59e0b'; // Orange
    return '#ef4444'; // Red
  };

  // Static Offline Advice fallback generator based on summary stats
  const getOfflineAdvice = () => {
    const { totalIncome, totalExpenses, totalSavings, healthScore } = summary;
    if (totalIncome === 0 && totalExpenses === 0) {
      return "Welcome! Get started by adding your first income or expense transaction in the Transactions tab.";
    }
    const savingsRate = totalIncome > 0 ? (totalSavings / totalIncome) * 100 : 0;
    const expenseRate = totalIncome > 0 ? (totalExpenses / totalIncome) * 100 : 0;

    if (expenseRate > 80) {
      return "Caution: Your expenses represent over 80% of your income. Look into lowering non-essential categories (shopping, entertainment) in your budgets.";
    }
    if (savingsRate < 10) {
      return "Saving Advice: Try setting aside at least 10% to 20% of your income by creating a dedicated goal in the Savings Goals tab.";
    }
    if (healthScore > 80) {
      return "Fantastic job! Your budget compliance, savings rate, and low debt burdens show excellent financial health.";
    }
    return "Budget Tip: Check the Budget Planner tab to allocate exact spend limits for each category to ensure you don't overspend.";
  };

  return (
    <div className="container-fluid animate-fade-in p-0">
      {/* Header Panel */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h1 className="fw-extrabold text-white mb-0" style={{ fontFamily: 'var(--font-display)' }}>Financial Dashboard</h1>
          <p className="text-muted mb-0">Overview of your budget performance and health score</p>
        </div>
        <div className="d-flex align-items-center gap-2">
          <button 
            onClick={handleExportPDF} 
            className="btn btn-sm btn-outline-info d-flex align-items-center gap-2 py-1.5 px-3 border-0 shadow-sm" 
            style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-sm)' }}
          >
            <i className="bi bi-file-earmark-pdf-fill text-danger fs-6"></i>
            <span>Export PDF Report</span>
          </button>
          <label className="text-muted small fw-bold text-uppercase ms-3 me-2 mb-0">Select Month:</label>
          <input 
            type="month" 
            className="form-control py-1 px-2 border-0 shadow-sm" 
            style={{ width: '160px', backgroundColor: 'var(--bg-card)' }}
            value={month} 
            onChange={(e) => setMonth(e.target.value)} 
          />
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="row g-4 mb-4">
        {/* Income Card */}
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="finance-card card-success h-100">
            <div className="d-flex justify-content-between">
              <div>
                <span className="text-muted small fw-bold text-uppercase">Monthly Income</span>
                <h3 className="kpi-value text-white">{fmt(summary.totalIncome)}</h3>
              </div>
              <div className="bg-success bg-opacity-10 text-success p-3 rounded-circle d-flex align-items-center justify-content-center" style={{ width: '55px', height: '55px' }}>
                <i className="bi bi-graph-up-arrow fs-4"></i>
              </div>
            </div>
            <p className="text-muted small mb-0 mt-2">Earned in {month}</p>
          </div>
        </div>

        {/* Expenses Card */}
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="finance-card card-danger h-100">
            <div className="d-flex justify-content-between">
              <div>
                <span className="text-muted small fw-bold text-uppercase">Monthly Expenses</span>
                <h3 className="kpi-value text-white">{fmt(summary.totalExpenses)}</h3>
              </div>
              <div className="bg-danger bg-opacity-10 text-danger p-3 rounded-circle d-flex align-items-center justify-content-center" style={{ width: '55px', height: '55px' }}>
                <i className="bi bi-graph-down-arrow fs-4"></i>
              </div>
            </div>
            <p className="text-muted small mb-0 mt-2">Spent in {month}</p>
          </div>
        </div>

        {/* Savings Card */}
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="finance-card card-info h-100">
            <div className="d-flex justify-content-between">
              <div>
                <span className="text-muted small fw-bold text-uppercase">Total Savings</span>
                <h3 className="kpi-value text-white">{fmt(summary.totalSavings)}</h3>
              </div>
              <div className="bg-info bg-opacity-10 text-info p-3 rounded-circle d-flex align-items-center justify-content-center" style={{ width: '55px', height: '55px' }}>
                <i className="bi bi-piggy-bank-fill fs-4"></i>
              </div>
            </div>
            <p className="text-muted small mb-0 mt-2">Saved across all goals</p>
          </div>
        </div>

        {/* Remaining Balance Card */}
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="finance-card card-primary h-100">
            <div className="d-flex justify-content-between">
              <div>
                <span className="text-muted small fw-bold text-uppercase">Remaining Balance</span>
                <h3 className={`kpi-value ${summary.remainingBalance < 0 ? 'text-danger' : 'text-info'}`}>
                  {fmt(summary.remainingBalance)}
                </h3>
              </div>
              <div className="bg-primary bg-opacity-10 text-info p-3 rounded-circle d-flex align-items-center justify-content-center" style={{ width: '55px', height: '55px' }}>
                <i className="bi bi-currency-exchange fs-4"></i>
              </div>
            </div>
            <p className="text-muted small mb-0 mt-2">Income minus expenses</p>
          </div>
        </div>
      </div>

      {/* Main Charts & Indicators Grid */}
      <div className="row g-4 mb-4">
        {/* Monthly Trend Chart */}
        <div className="col-12 col-xl-8">
          <div className="finance-card h-100">
            <h5 className="fw-bold mb-3"><i className="bi bi-calendar-range me-2 text-info"></i>Income vs Expenses Trend</h5>
            <div style={{ width: '100%', height: '320px' }}>
              {monthlyTrends.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyTrends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <XAxis dataKey="month" stroke="var(--text-muted)" style={{ fontSize: '0.8rem' }} />
                    <YAxis stroke="var(--text-muted)" style={{ fontSize: '0.8rem' }} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
                      formatter={(value) => fmt(value)}
                    />
                    <Legend wrapperStyle={{ fontSize: '0.85rem', paddingTop: '10px' }} />
                    <Bar name="Income" dataKey="income" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar name="Expenses" dataKey="expenses" fill="#ef4444" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="d-flex align-items-center justify-content-center h-100 text-muted">
                  No historical trend data available.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Health Score & Health Card */}
        <div className="col-12 col-xl-4">
          <div className="finance-card h-100 d-flex flex-column align-items-center justify-content-center text-center">
            <h5 className="fw-bold mb-3 w-100 text-start"><i className="bi bi-shield-check me-2 text-info"></i>Financial Health</h5>
            
            <div className="my-auto d-flex flex-column align-items-center">
              <div 
                className="radial-progress shadow" 
                data-score={summary.healthScore} 
                style={{ 
                  '--score-percent': summary.healthScore, 
                  '--score-color': getScoreColor(summary.healthScore) 
                }}
              ></div>

              <h6 className="mt-3 fw-bold">
                {summary.healthScore >= 85 ? 'Excellent' : 
                 summary.healthScore >= 70 ? 'Good' : 
                 summary.healthScore >= 50 ? 'Fair' : 'Critical'}
              </h6>
              <p className="text-muted small px-3">
                Calculated offline using your savings rate, budget limits compliance, and unpaid debt ratio.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="row g-4">
        {/* Dynamic AI Tip Section */}
        <div className="col-12 col-lg-6">
          <div className="finance-card h-100 bg-secondary bg-opacity-50">
            <h5 className="fw-bold mb-3 text-info"><i className="bi bi-lightbulb me-2"></i>Financial Insights & Tips</h5>
            <div className="p-3 bg-card rounded" style={{ backgroundColor: 'var(--bg-card)', borderLeft: '4px solid var(--accent-secondary)' }}>
              <p className="mb-0 fw-medium small text-primary">{getOfflineAdvice()}</p>
            </div>
            <p className="text-muted small mt-3">
              <i className="bi bi-info-circle me-1"></i>
              Want deep analytical recommendations? Set your OpenAI API Key in settings and ask the <strong>AI Assistant</strong>!
            </p>
          </div>
        </div>

        {/* Notifications & Reminders Panel */}
        <div className="col-12 col-lg-6">
          <div className="finance-card h-100">
            <h5 className="fw-bold mb-3"><i className="bi bi-bell me-2 text-warning"></i>Active Warnings & Reminders</h5>
            {notifications.length > 0 ? (
              <div className="d-flex flex-column gap-2">
                {notifications.map(notif => (
                  <div key={notif.id} className="d-flex justify-content-between align-items-start p-2 rounded bg-secondary bg-opacity-25 border-0">
                    <div className="d-flex gap-2">
                      <i className={`bi ${
                        notif.type === 'budget_exceeded' ? 'bi-exclamation-triangle-fill text-danger' : 
                        notif.type === 'debt_due' ? 'bi-clock-history text-warning' : 'bi-info-circle-fill text-info'
                      } mt-1`}></i>
                      <span className="small text-secondary-text" style={{ fontSize: '0.88rem' }}>{notif.message}</span>
                    </div>
                    <button 
                      onClick={() => handleDismissNotification(notif.id)} 
                      className="btn btn-link text-muted p-0 ms-2"
                      title="Mark as read"
                    >
                      <i className="bi bi-x fs-5"></i>
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="d-flex align-items-center justify-content-center py-4 text-muted small">
                <i className="bi bi-check-all text-success me-2 fs-5"></i>
                No active budget warnings or notifications. All set!
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
