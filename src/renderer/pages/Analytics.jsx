import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { 
  BarChart, Bar, 
  PieChart, Pie, Cell, 
  AreaChart, Area, 
  LineChart, Line,
  XAxis, YAxis, Tooltip, Legend, ResponsiveContainer 
} from 'recharts';

export default function Analytics() {
  const { userId } = useSelector(state => state.user);
  const { currency } = useSelector(state => state.settings);

  const [month, setMonth] = useState(new Date().toISOString().substring(0, 7)); // YYYY-MM
  const [categoryData, setCategoryData] = useState([]);
  const [monthlyTrends, setMonthlyTrends] = useState([]);
  const [dailyTrend, setDailyTrend] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchAnalytics = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      // 1. Category Split
      const catRes = await window.api.getCategorySplit(userId, month);
      if (catRes.success) {
        // Recharts Pie expects { name, value } structure
        const formatted = catRes.categories.map(c => ({
          name: c.category,
          value: c.amount
        }));
        setCategoryData(formatted);
      }

      // 2. 6-Month historical comparison
      const trendRes = await window.api.getMonthlyTrends(userId);
      if (trendRes.success) {
        setMonthlyTrends(trendRes.trends);
      }

      // 3. Daily spending trend (cumulative line)
      const dailyRes = await window.api.getDailyTrend(userId, month);
      if (dailyRes.success) {
        setDailyTrend(dailyRes.daily);
      }

      // 4. Savings Milestones
      const mileRes = await window.api.getMilestones(userId);
      if (mileRes.success) {
        setMilestones(mileRes.milestones);
      }
    } catch (e) {
      console.error('Analytics loading failed:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [userId, month]);

  const fmt = (val) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency
    }).format(val);
  };

  // Curated color palette for the categories donut chart
  const COLORS = [
    '#0d9488', // Teal
    '#0284c7', // Sky Blue
    '#ef4444', // Red
    '#f59e0b', // Orange
    '#10b981', // Emerald
    '#6366f1', // Indigo
    '#ec4899', // Pink
    '#8b5cf6', // Purple
    '#64748b'  // Slate
  ];

  return (
    <div className="container-fluid animate-fade-in p-0">
      {/* Header Panel */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h1 className="fw-extrabold text-white mb-0" style={{ fontFamily: 'var(--font-display)' }}>Financial Analytics</h1>
          <p className="text-muted mb-0">Deep dive charts of your income, expenses, and savings behaviors</p>
        </div>
        <div className="d-flex align-items-center gap-2">
          <label className="text-muted small fw-bold text-uppercase me-2 mb-0">Filter Month:</label>
          <input 
            type="month" 
            className="form-control py-1 px-2 border-0 shadow-sm" 
            style={{ width: '160px', backgroundColor: 'var(--bg-card)' }}
            value={month} 
            onChange={(e) => setMonth(e.target.value)} 
          />
        </div>
      </div>

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-info" role="status"></div>
          <p className="text-muted mt-2 small">Analyzing budget balances...</p>
        </div>
      ) : (
        <div className="row g-4">
          
          {/* Donut Chart: Expenses by Category */}
          <div className="col-12 col-lg-6">
            <div className="finance-card h-100" style={{ minHeight: '380px' }}>
              <h5 className="fw-bold mb-3"><i className="bi bi-pie-chart me-2 text-info"></i>Expenses by Category ({month})</h5>
              <div style={{ width: '100%', height: '280px' }}>
                {categoryData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={85}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {categoryData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
                        formatter={(value) => fmt(value)}
                      />
                      <Legend wrapperStyle={{ fontSize: '0.85rem' }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="d-flex align-items-center justify-content-center h-100 text-muted small">
                    No expense data available for this month.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Line Chart: Cumulative spending trend */}
          <div className="col-12 col-lg-6">
            <div className="finance-card h-100" style={{ minHeight: '380px' }}>
              <h5 className="fw-bold mb-3"><i className="bi bi-graph-up me-2 text-info"></i>Spending Velocity Trend ({month})</h5>
              <div style={{ width: '100%', height: '280px' }}>
                {dailyTrend.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={dailyTrend} margin={{ top: 10, right: 15, left: -20, bottom: 0 }}>
                      <XAxis dataKey="date" stroke="var(--text-muted)" tickFormatter={(d) => d.substring(8, 10)} style={{ fontSize: '0.75rem' }} />
                      <YAxis stroke="var(--text-muted)" style={{ fontSize: '0.75rem' }} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
                        formatter={(value) => fmt(value)}
                      />
                      <Legend wrapperStyle={{ fontSize: '0.85rem' }} />
                      <Line 
                        name="Cumulative Spent" 
                        type="monotone" 
                        dataKey="cumulative" 
                        stroke="#0284c7" 
                        strokeWidth={3} 
                        dot={false}
                        activeDot={{ r: 6 }} 
                      />
                      <Line 
                        name="Daily Spent" 
                        type="bar" 
                        dataKey="amount" 
                        stroke="rgba(13, 148, 136, 0.4)" 
                        strokeWidth={1}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="d-flex align-items-center justify-content-center h-100 text-muted small">
                    No cumulative spending recorded this month.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Area Chart: Income vs Expense trends */}
          <div className="col-12 col-lg-7">
            <div className="finance-card h-100" style={{ minHeight: '380px' }}>
              <h5 className="fw-bold mb-3"><i className="bi bi-layers-half me-2 text-info"></i>Cashflow Comparison (Past 6 Months)</h5>
              <div style={{ width: '100%', height: '280px' }}>
                {monthlyTrends.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={monthlyTrends} margin={{ top: 10, right: 15, left: -20, bottom: 0 }}>
                      <XAxis dataKey="month" stroke="var(--text-muted)" style={{ fontSize: '0.75rem' }} />
                      <YAxis stroke="var(--text-muted)" style={{ fontSize: '0.75rem' }} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
                        formatter={(value) => fmt(value)}
                      />
                      <Legend wrapperStyle={{ fontSize: '0.85rem' }} />
                      <defs>
                        <linearGradient id="colorInc" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                        </linearGradient>
                        <linearGradient id="colorExp" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#ef4444" stopOpacity={0.4}/>
                          <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <Area name="Income" type="monotone" dataKey="income" stroke="#10b981" fillOpacity={1} fill="url(#colorInc)" />
                      <Area name="Expenses" type="monotone" dataKey="expenses" stroke="#ef4444" fillOpacity={1} fill="url(#colorExp)" />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="d-flex align-items-center justify-content-center h-100 text-muted small">
                    No historical trend details on file.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Savings Milestone tracker */}
          <div className="col-12 col-lg-5">
            <div className="finance-card h-100" style={{ minHeight: '380px' }}>
              <h5 className="fw-bold mb-3"><i className="bi bi-bullseye me-2 text-info"></i>Savings Milestones Progress</h5>
              <div style={{ maxHeight: '280px', overflowY: 'auto' }} className="pe-2">
                {milestones.length > 0 ? (
                  <div className="d-flex flex-column gap-3">
                    {milestones.map((item, idx) => (
                      <div key={idx} className="p-2.5 rounded bg-secondary bg-opacity-25 border-0">
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <span className="fw-bold small">{item.goal_name}</span>
                          <span className="small text-muted">{item.progress_percent.toFixed(0)}%</span>
                        </div>
                        <div className="progress" style={{ height: '6px', borderRadius: '50px', backgroundColor: 'var(--bg-primary)' }}>
                          <div 
                            className="progress-bar bg-info" 
                            role="progressbar" 
                            style={{ width: `${Math.min(100, item.progress_percent)}%`, borderRadius: '50px' }}
                          ></div>
                        </div>
                        <div className="d-flex justify-content-between text-muted small mt-1" style={{ fontSize: '0.75rem' }}>
                          <span>Saved: {fmt(item.saved_amount)}</span>
                          <span>Target: {fmt(item.target_amount)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="d-flex align-items-center justify-content-center py-5 text-muted small">
                    No savings goals are currently configured.
                  </div>
                )}
              </div>
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
