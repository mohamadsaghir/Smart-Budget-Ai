import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { 
  BarChart, Bar, 
  PieChart, Pie, Cell, 
  XAxis, YAxis, Tooltip, Legend, ResponsiveContainer 
} from 'recharts';

export default function AnalysisAdvice() {
  const { userId } = useSelector(state => state.user);
  const { currency, openaiKey } = useSelector(state => state.settings);

  const [month, setMonth] = useState(new Date().toISOString().substring(0, 7)); // YYYY-MM
  const [loading, setLoading] = useState(false);

  // Financial statistics states
  const [totalIncome, setTotalIncome] = useState(0);
  const [dailyExpensesSum, setDailyExpensesSum] = useState(0);
  const [fixedExpensesSum, setFixedExpensesSum] = useState(0);
  const [savingsSum, setSavingsSum] = useState(0);
  
  // Charts data states
  const [categoryData, setCategoryData] = useState([]);
  const [splitData, setSplitData] = useState([]);

  // AI & Heuristic advice states
  const [aiAdvice, setAiAdvice] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [localTips, setLocalTips] = useState([]);

  const dailyExpenseCategories = ['مواصلات', 'خدمات الهاتف', 'طعام وشراب', 'تسوق', 'أخرى', 'Food', 'Transport', 'Shopping', 'Education', 'Entertainment', 'Health', 'Other'];
  const fixedExpenseCategories = ['إيجار المحل', 'كهرباء', 'إنترنت', 'مصاريف ثابتة أخرى', 'Rent', 'Electricity', 'Internet', 'Bills', 'Other Fixed'];

  const fetchFinancialData = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      // 1. Fetch Incomes
      const incRes = await window.api.getIncomes(userId, { month });
      const incSum = incRes.success ? incRes.incomes.reduce((acc, curr) => acc + curr.amount, 0) : 0;
      setTotalIncome(incSum);

      // 2. Fetch Expenses
      const expRes = await window.api.getExpenses(userId, { month });
      let dailySum = 0;
      let fixedSum = 0;
      const catMap = {};

      if (expRes.success) {
        expRes.expenses.forEach(item => {
          // Accumulate sums
          if (fixedExpenseCategories.includes(item.category)) {
            fixedSum += item.amount;
          } else {
            dailySum += item.amount;
          }

          // Accumulate categories for chart
          catMap[item.category] = (catMap[item.category] || 0) + item.amount;
        });
      }

      setDailyExpensesSum(dailySum);
      setFixedExpensesSum(fixedSum);

      // Format category split chart data
      const formattedCat = Object.keys(catMap).map(key => ({
        name: key,
        value: catMap[key]
      }));
      setCategoryData(formattedCat);

      // Format Daily vs Fixed chart data
      setSplitData([
        { name: 'مصاريف يومية', value: dailySum },
        { name: 'مصاريف ثابتة', value: fixedSum }
      ]);

      // 3. Fetch Savings Goals progress
      const savRes = await window.api.getSavings(userId);
      const savSum = savRes.success ? savRes.savings.reduce((acc, curr) => acc + curr.saved_amount, 0) : 0;
      setSavingsSum(savSum);

      // 4. Generate local heuristic tips
      generateLocalTips(incSum, dailySum, fixedSum, savSum);

    } catch (e) {
      console.error('Failed to load financial data for analysis:', e);
    } finally {
      setLoading(false);
    }
  };

  const generateLocalTips = (income, daily, fixed, savings) => {
    const tips = [];
    const totalSpent = daily + fixed;

    if (income === 0 && totalSpent > 0) {
      tips.push({
        type: 'danger',
        title: 'لا يوجد دخل مسجل',
        desc: 'لم تقم بتسجيل أي أموال واردة هذا الشهر ولكن لديك مصروفات. يرجى إدخال أرباحك أو راتبك لتوازن الحساب.'
      });
    }

    if (income > 0 && totalSpent > income) {
      tips.push({
        type: 'danger',
        title: 'المصاريف تتجاوز الدخل',
        desc: `مجموع إنفاقك (${fmt(totalSpent)}) أكبر من مجموع دخلك (${fmt(income)})! أنت بحاجة فوراً لخفض المصاريف غير الأساسية (مثل التسوق اليومي) لتجنب العجز المالي.`
      });
    }

    if (income > 0 && fixed > (income * 0.5)) {
      tips.push({
        type: 'warning',
        title: 'المصاريف الثابتة مرتفعة جداً',
        desc: `مصاريفك الثابتة (الإيجار، الكهرباء، الإنترنت) تمثل أكثر من 50% من دخلك. ينصح بمحاولة تقليل فاتورة الهاتف أو مراجعة اشتراك الإنترنت والمولد الكهربائي لتوفير مساحة أمان للادخار.`
      });
    }

    if (income > 0 && daily > (income * 0.3)) {
      tips.push({
        type: 'warning',
        title: 'المصاريف اليومية مرتفعة',
        desc: `لقد صرفت أكثر من 30% من دخلك على مواصلات وهاتف ومصاريف يومية أخرى. حاول تنظيم مشاويرك اليومية أو استخدام خطط اتصال اقتصادية لتخفيض هذه المصاريف.`
      });
    }

    if (income > 0 && savings < (income * 0.15)) {
      tips.push({
        type: 'info',
        title: 'نصيحة لزيادة الادخار',
        desc: `ادخارك الحالي يمثل أقل من 15% من دخلك. القاعدة الذهبية للتمويل الشخصي تنصح بادخار 20% على الأقل شهرياً للطوارئ أو لأهدافك الخاصة.`
      });
    } else if (savings >= (income * 0.15)) {
      tips.push({
        type: 'success',
        title: 'معدل ادخار ممتاز',
        desc: 'أنت تسير بشكل رائع في الادخار وتخصيص الأموال لأهدافك! استمر على هذا المنوال لتحقيق أهدافك بسرعة.'
      });
    }

    if (tips.length === 0) {
      tips.push({
        type: 'success',
        title: 'حالة مالية مثالية',
        desc: 'يبدو أن مصاريفك موزعة بشكل متوازن وميزانيتك تحت السيطرة. واصل هذا الأداء المالي الجيد!'
      });
    }

    setLocalTips(tips);
  };

  const handleGenerateAiAdvice = async () => {
    if (!userId) return;
    setAiLoading(true);
    setAiAdvice('');
    try {
      const summaryPrompt = `
      أنت مستشار مالي شخصي خبير وعليك تقديم نصائح وتحليل مالي دقيق باللغة العربية.
      فيما يلي بياناتي المالية لشهر (${month}):
      - إجمالي الدخل والأموال الواردة: ${totalIncome} ${currency}
      - إجمالي المصاريف اليومية (مثل مواصلات وهاتف وطعام): ${dailyExpensesSum} ${currency}
      - إجمالي المصاريف الشهرية الثابتة (مثل إيجار المحل، كهرباء، إنترنت): ${fixedExpensesSum} ${currency}
      - إجمالي المبالغ المدخرة حالياً: ${savingsSum} ${currency}
      
      بناءً على هذا، يرجى تقديم:
      1. تحليل سريع للوضع المالي ونسبة المصاريف للدخل.
      2. 3 نصائح عملية ومحددة لتقليص النفقات وزيادة الادخار مع التركيز على (مواصلات، خدمات هاتف، إيجار محل، إنترنت، كهرباء).
      3. تشجيع ونصيحة للادخار الشهري.
      اجعل النصائح عملية ومباشرة وموجهة لأصحاب الأعمال والمحلات التجارية الصغيرة.
      `;

      const res = await window.api.askAI(userId, summaryPrompt);
      if (res.success) {
        setAiAdvice(res.response);
      } else {
        setAiAdvice(res.error || 'فشل توليد النصائح من خادم الذكاء الاصطناعي. تأكد من ضبط مفتاح API في الإعدادات.');
      }
    } catch (e) {
      setAiAdvice('خطأ أثناء التواصل مع الذكاء الاصطناعي: ' + e.message);
    } finally {
      setAiLoading(false);
    }
  };

  useEffect(() => {
    fetchFinancialData();
    setAiAdvice('');
  }, [userId, month]);

  const fmt = (val) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency
    }).format(val);
  };

  const COLORS = ['#3b82f6', '#f97316', '#10b981', '#8b5cf6', '#ef4444', '#06b6d4', '#ec4899', '#64748b'];

  return (
    <div className="container-fluid animate-fade-in p-0" style={{ direction: 'rtl', textAlign: 'right' }}>
      {/* Header Panel */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h1 className="fw-extrabold text-white mb-0" style={{ fontFamily: 'var(--font-display)' }}>التحليل والنصائح المالية</h1>
          <p className="text-muted mb-0">تحليل بياني شامل لمصاريفك مع نصائح مالية مخصصة بالذكاء الاصطناعي</p>
        </div>
        <div className="d-flex align-items-center gap-2">
          <label className="text-muted small fw-bold text-uppercase me-2 mb-0">تصفية الشهر:</label>
          <input 
            type="month" 
            className="form-control py-1 px-2 border-0 shadow-sm" 
            style={{ width: '160px', backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)' }}
            value={month} 
            onChange={(e) => setMonth(e.target.value)} 
          />
        </div>
      </div>

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-info" role="status">
            <span className="visually-hidden">جاري التحميل...</span>
          </div>
        </div>
      ) : (
        <>
          {/* Quick Metrics Summary */}
          <div className="row g-4 mb-4">
            <div className="col-6 col-md-3">
              <div className="card border-0 shadow-sm p-3 text-center" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-md)' }}>
                <span className="text-muted small fw-bold">إجمالي الواردات</span>
                <h4 className="fw-extrabold text-success mt-2 mb-0">{fmt(totalIncome)}</h4>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="card border-0 shadow-sm p-3 text-center" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-md)' }}>
                <span className="text-muted small fw-bold">المصاريف اليومية</span>
                <h4 className="fw-extrabold text-warning mt-2 mb-0">{fmt(dailyExpensesSum)}</h4>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="card border-0 shadow-sm p-3 text-center" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-md)' }}>
                <span className="text-muted small fw-bold">المصاريف الثابتة</span>
                <h4 className="fw-extrabold text-danger mt-2 mb-0">{fmt(fixedExpensesSum)}</h4>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="card border-0 shadow-sm p-3 text-center" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-md)' }}>
                <span className="text-muted small fw-bold">المبالغ المدخرة</span>
                <h4 className="fw-extrabold text-info mt-2 mb-0">{fmt(savingsSum)}</h4>
              </div>
            </div>
          </div>

          <div className="row g-4 mb-4">
            {/* Split Chart: Daily vs Fixed */}
            <div className="col-12 col-lg-6">
              <div className="card border-0 shadow-sm p-4 h-100" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-md)' }}>
                <h5 className="fw-bold mb-3 text-white"><i className="bi bi-pie-chart ms-2 text-info"></i>المصاريف اليومية مقابل الثابتة</h5>
                <div style={{ width: '100%', height: '240px' }}>
                  {dailyExpensesSum > 0 || fixedExpensesSum > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={splitData}
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={75}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          <Cell fill="#f97316" />
                          <Cell fill="#ef4444" />
                        </Pie>
                        <Tooltip 
                          contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)', color: 'var(--text-primary)', textAlign: 'right' }}
                          formatter={(value) => fmt(value)}
                        />
                        <Legend wrapperStyle={{ fontSize: '0.85rem' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="d-flex align-items-center justify-content-center h-100 text-muted small">
                      لا تتوفر مصاريف مسجلة هذا الشهر للرسم البياني.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Category Bar Chart */}
            <div className="col-12 col-lg-6">
              <div className="card border-0 shadow-sm p-4 h-100" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-md)' }}>
                <h5 className="fw-bold mb-3 text-white"><i className="bi bi-bar-chart ms-2 text-info"></i>توزيع المصاريف بحسب الفئة</h5>
                <div style={{ width: '100%', height: '240px' }}>
                  {categoryData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={categoryData} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                        <XAxis dataKey="name" stroke="var(--text-secondary)" style={{ fontSize: '0.75rem' }} />
                        <YAxis stroke="var(--text-secondary)" style={{ fontSize: '0.75rem' }} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)', color: 'var(--text-primary)', textAlign: 'right' }}
                          formatter={(value) => fmt(value)}
                        />
                        <Bar dataKey="value" fill="var(--accent-primary)">
                          {categoryData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="d-flex align-items-center justify-content-center h-100 text-muted small">
                      لا تتوفر مصاريف مسجلة هذا الشهر للرسم البياني.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="row g-4">
            {/* Left column: Local Heuristic Advice */}
            <div className="col-12 col-md-5">
              <div className="card border-0 shadow-sm p-4 h-100" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-md)' }}>
                <h5 className="fw-bold mb-4 text-white"><i className="bi bi-lightbulb ms-2 text-warning"></i>نصائح المحاسب الذكي</h5>
                <div className="d-flex flex-column gap-3">
                  {localTips.map((tip, idx) => (
                    <div key={idx} className={`p-3 rounded-3 border-start border-4 ${
                      tip.type === 'danger' ? 'bg-danger-subtle text-danger border-danger' : 
                      tip.type === 'warning' ? 'bg-warning-subtle text-warning border-warning' : 
                      tip.type === 'info' ? 'bg-info-subtle text-info border-info' : 
                      'bg-success-subtle text-success border-success'
                    }`} style={{ borderRight: '0 !important' }}>
                      <div className="fw-bold mb-1"><i className={`bi ${
                        tip.type === 'danger' ? 'bi-exclamation-octagon-fill' : 
                        tip.type === 'warning' ? 'bi-exclamation-triangle-fill' : 
                        tip.type === 'info' ? 'bi-info-circle-fill' : 
                        'bi-check-circle-fill'
                      } ms-1`}></i>{tip.title}</div>
                      <div className="small text-muted">{tip.desc}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right column: AI Advisor completion */}
            <div className="col-12 col-md-7">
              <div className="card border-0 shadow-sm p-4 h-100" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-md)' }}>
                <div className="d-flex justify-content-between align-items-center mb-4">
                  <h5 className="fw-bold mb-0 text-white"><i className="bi bi-chat-dots-fill ms-2 text-info"></i>استشارة خبير الذكاء الاصطناعي</h5>
                  
                  <button 
                    className="btn btn-gradient btn-sm px-3" 
                    onClick={handleGenerateAiAdvice}
                    disabled={aiLoading}
                  >
                    {aiLoading ? (
                      <>
                        <span className="spinner-border spinner-border-sm ms-2" role="status" aria-hidden="true"></span>
                        جاري التحليل...
                      </>
                    ) : (
                      <>
                        <i className="bi bi-cpu ms-1"></i>
                        توليد استشارة ذكية
                      </>
                    )}
                  </button>
                </div>

                {!openaiKey ? (
                  <div className="alert alert-warning border-0 p-3 rounded-3 small mb-0">
                    <div className="fw-bold mb-1"><i className="bi bi-info-circle-fill ms-1"></i> مفتاح OpenAI غير مضبوط!</div>
                    لاستخدام خبير الذكاء الاصطناعي والحصول على تحليلات مخصصة معقدة ومولد إجابات ذكي، يرجى الانتقال إلى صفحة **الإعدادات** وإدخال **OpenAI API Key** الخاص بك.
                    <br />
                    يمكنك حالياً الاستفادة من نصائح المحاسب الذكي في الجانب الأيمن المبنية على بياناتك المسجلة مجاناً!
                  </div>
                ) : aiLoading ? (
                  <div className="text-center py-5 text-muted">
                    <div className="spinner-border text-info mb-3" role="status"></div>
                    <p className="small mb-0">جاري قراءة تقاريرك المالية وتركيب خطة إنفاق ونصح مخصصة...</p>
                  </div>
                ) : aiAdvice ? (
                  <div className="p-3 rounded-3 text-white scrollable" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', fontSize: '0.9rem', lineHeight: '1.6', maxHeight: '350px', overflowY: 'auto' }}>
                    <div style={{ whiteSpace: 'pre-wrap' }}>{aiAdvice}</div>
                  </div>
                ) : (
                  <div className="text-center py-5 text-muted">
                    <i className="bi bi-magic fs-2 d-block mb-3 opacity-60"></i>
                    <p className="small mb-0">اضغط على زر **"توليد استشارة ذكية"** بالأعلى للحصول على تقييم ونصائح مفصلة لحساباتك.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
