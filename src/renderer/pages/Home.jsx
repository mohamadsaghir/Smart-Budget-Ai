import React, { useState, useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

export default function Home() {
  const { userId, username } = useSelector(state => state.user);
  const { currency, openaiKey } = useSelector(state => state.settings);
  const navigate = useNavigate();

  const [month] = useState(new Date().toISOString().substring(0, 7));
  const [loading, setLoading] = useState(false);

  // Financial summary states
  const [totalIncome, setTotalIncome] = useState(0);
  const [dailyExpenses, setDailyExpenses] = useState(0);
  const [fixedExpenses, setFixedExpenses] = useState(0);
  const [savedAmount, setSavedAmount] = useState(0);
  const [totalLend, setTotalLend] = useState(0);
  const [totalBorrow, setTotalBorrow] = useState(0);
  const [recentTransactions, setRecentTransactions] = useState([]);

  // AI Voice Assistant states
  const [showVoiceModal, setShowVoiceModal] = useState(false);
  const [voiceRecording, setVoiceRecording] = useState(false);
  const [speechTranscript, setSpeechTranscript] = useState('');
  const [aiThinking, setAiThinking] = useState(false);
  const [aiParsedData, setAiParsedData] = useState(null);
  const [voiceError, setVoiceError] = useState('');
  const [voiceSuccess, setVoiceSuccess] = useState('');
  const [aiRawResponse, setAiRawResponse] = useState('');
  const recognitionRef = useRef(null);

  const dailyExpenseCategories = ['مواصلات', 'خدمات الهاتف', 'طعام وشراب', 'تسوق', 'أخرى', 'Food', 'Transport', 'Shopping', 'Education', 'Entertainment', 'Health', 'Other'];
  const fixedExpenseCategories = ['إيجار المحل', 'كهرباء', 'إنترنت', 'مصاريف ثابتة أخرى', 'Rent', 'Electricity', 'Internet', 'Bills', 'Other Fixed'];

  const fmt = (val) => new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(val || 0);
  const netBalance = totalIncome - dailyExpenses - fixedExpenses;
  const netDebt = totalLend - totalBorrow;

  const fetchSummary = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      // Income
      const incRes = await window.api.getIncomes(userId, { month });
      const incSum = incRes.success ? incRes.incomes.reduce((a, c) => a + c.amount, 0) : 0;
      setTotalIncome(incSum);

      // Expenses (split daily vs fixed)
      const expRes = await window.api.getExpenses(userId, { month });
      let daily = 0, fixed = 0;
      let allTransactions = [];
      if (expRes.success) {
        expRes.expenses.forEach(item => {
          fixedExpenseCategories.includes(item.category) ? fixed += item.amount : daily += item.amount;
        });
        allTransactions = [...expRes.expenses.map(e => ({ ...e, entryType: 'expense' }))];
      }
      setDailyExpenses(daily);
      setFixedExpenses(fixed);

      // Add incomes to recent
      if (incRes.success) {
        allTransactions = [...allTransactions, ...incRes.incomes.map(e => ({ ...e, entryType: 'income' }))];
      }
      // Sort by date desc, take top 5
      allTransactions.sort((a, b) => (b.date > a.date ? 1 : -1));
      setRecentTransactions(allTransactions.slice(0, 5));

      // Savings
      const savRes = await window.api.getSavings(userId);
      const savSum = savRes.success ? savRes.savings.reduce((a, c) => a + c.saved_amount, 0) : 0;
      setSavedAmount(savSum);

      // Debts
      const debtsRes = await window.api.getDebts(userId);
      if (debtsRes.success) {
        const lend = debtsRes.debts.filter(d => d.type === 'lend' && d.status === 'unpaid').reduce((a, c) => a + c.amount, 0);
        const borrow = debtsRes.debts.filter(d => d.type === 'borrow' && d.status === 'unpaid').reduce((a, c) => a + c.amount, 0);
        setTotalLend(lend);
        setTotalBorrow(borrow);
      }
    } catch (e) {
      console.error('Failed to load home summary:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, [userId]);

  // AI Voice Processing
  const processWithAI = async (transcript) => {
    setAiThinking(true);
    setAiParsedData(null);
    setAiRawResponse('');

    const systemPrompt = `أنت مساعد مالي ذكي. المستخدم يتحدث باللهجة العربية الشامية/اللبنانية. حلل جملته واستخرج منها بيانات المعاملة المالية.

أنواع المعاملات المتاحة:
- expense_daily: مصاريف يومية. الفئات: مواصلات, خدمات الهاتف, طعام وشراب, تسوق, أخرى
- expense_fixed: مصاريف ثابتة. الفئات: إيجار المحل, كهرباء, إنترنت, مصاريف ثابتة أخرى
- income: أموال واردة. الفئات: راتب, عمل حر, استثمار, أرباح المحل, أخرى
- debt_lend: أقرضت شخصاً مبلغاً (حدا ادين مني)
- debt_borrow: اقترضت من شخص (ادينت من حدا)
- savings: ادخار. اسم الهدف والمبلغ

قواعد المبالغ (اللهجة الشامية):
- "ألف" = 1000
- "مية/مائة" = 100
- "ميتين/مائتين" = 200
- "خمسمية" = 500
- "تلاتمية" = 300
- الأرقام المكتوبة تُقرأ مباشرة

قواعد المضيف:
- إذا قال "أخوي/خوي/اخوي" فـ added_by = "أخوي"
- وإلا فـ added_by = "أنا"

أرجع JSON فقط بهذا الشكل:
{
  "type": "expense_daily|expense_fixed|income|debt_lend|debt_borrow|savings",
  "title": "وصف قصير للعملية",
  "amount": رقم,
  "category": "التصنيف المناسب",
  "person_name": "اسم الشخص إذا كان دين وإلا null",
  "added_by": "أنا أو أخوي",
  "notes": "ملاحظات إضافية إن وجدت",
  "confidence": 0.0-1.0
}`;

    const userMessage = `الجملة: "${transcript}"
اليوم: ${new Date().toISOString().substring(0, 10)}
أرجع JSON فقط.`;

    try {
      // Try AI first if key exists
      if (openaiKey) {
        const res = await window.api.askAI(userId, `${systemPrompt}\n\n${userMessage}`);
        if (res.success && res.answer) {
          setAiRawResponse(res.answer);
          // Extract JSON from response
          const jsonMatch = res.answer.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            setAiParsedData({ ...parsed, date: new Date().toISOString().substring(0, 10) });
            setAiThinking(false);
            return;
          }
        }
      }
      // Fallback: local parse
      setAiParsedData(localFallbackParse(transcript));
    } catch (e) {
      console.error('AI parse error:', e);
      setAiParsedData(localFallbackParse(transcript));
    } finally {
      setAiThinking(false);
    }
  };

  // Local fallback parser if no AI key
  const localFallbackParse = (text) => {
    const t = text.toLowerCase().trim();
    let amount = 0;
    const digitMatch = t.match(/(\d+(\.\d+)?)/);
    if (digitMatch) {
      amount = parseFloat(digitMatch[1]);
    } else {
      const numMap = { 'واحد': 1, 'اثنين': 2, 'ثلاثة': 3, 'اربعة': 4, 'خمسة': 5, 'ستة': 6, 'سبعة': 7, 'ثمانية': 8, 'تسعة': 9, 'عشرة': 10, 'عشرين': 20, 'ثلاثين': 30, 'اربعين': 40, 'خمسين': 50, 'ستين': 60, 'سبعين': 70, 'ثمانين': 80, 'تسعين': 90, 'مية': 100, 'مائة': 100, 'ميتين': 200, 'خمسمية': 500, 'ألف': 1000, 'الف': 1000 };
      Object.entries(numMap).forEach(([word, val]) => { if (t.includes(word)) amount += val; });
    }

    let type = 'expense_daily';
    if (t.match(/راتب|أرباح|دخل|جاني|ربح|قبضت|معاش/)) type = 'income';
    else if (t.match(/إيجار|كهرباء|انترنت|انترنيت|فاتورة كهرباء/)) type = 'expense_fixed';
    else if (t.match(/ادين|اقترض|اقرض|دين علي/)) type = 'debt_borrow';
    else if (t.match(/أقرضت|ادين مني|ادانني/)) type = 'debt_lend';
    else if (t.match(/ادخار|ادخر|وفر/)) type = 'savings';

    let category = 'أخرى';
    if (type === 'expense_daily') {
      if (t.match(/مواصلات|تاكسي|بنزين|باص|سرفيس/)) category = 'مواصلات';
      else if (t.match(/هاتف|موبايل|نت|رصيد|شحن|اشتراك/)) category = 'خدمات الهاتف';
      else if (t.match(/أكل|اكل|طعام|مطعم|شرب|قهوة|عشا|غدا|فطور/)) category = 'طعام وشراب';
      else if (t.match(/تسوق|شراء|شريت|لبس|ملابس/)) category = 'تسوق';
    } else if (type === 'expense_fixed') {
      if (t.match(/إيجار|ايجار/)) category = 'إيجار المحل';
      else if (t.match(/كهرباء/)) category = 'كهرباء';
      else if (t.match(/انترنت|انترنيت/)) category = 'إنترنت';
      else category = 'مصاريف ثابتة أخرى';
    } else if (type === 'income') {
      if (t.match(/راتب|معاش/)) category = 'راتب';
      else if (t.match(/أرباح|محل|دكان/)) category = 'أرباح المحل';
      else if (t.match(/فريلانس|تصميم|برمجة/)) category = 'عمل حر';
      else category = 'أخرى';
    }

    const added_by = (t.includes('أخوي') || t.includes('اخوي') || t.includes('خوي')) ? 'أخوي' : 'أنا';
    const person_match = t.match(/(?:لـ|من|مع|اسمه|اسمها)\s+([\u0600-\u06FF\w]+)/);
    
    return {
      type,
      title: category !== 'أخرى' ? category : (type === 'income' ? 'دخل وارد' : 'مصروف'),
      amount,
      category,
      person_name: person_match ? person_match[1] : null,
      added_by,
      notes: `أُضيف بالصوت: "${text}"`,
      date: new Date().toISOString().substring(0, 10),
      confidence: 0.6
    };
  };

  const handleStartVoice = () => {
    setSpeechTranscript('');
    setAiParsedData(null);
    setVoiceError('');
    setVoiceSuccess('');
    setAiRawResponse('');

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setVoiceError('التعرف على الصوت غير مدعوم.'); setShowVoiceModal(true); return; }

    try {
      const rec = new SR();
      rec.lang = 'ar-SA';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onstart = () => setVoiceRecording(true);
      rec.onend = () => setVoiceRecording(false);
      rec.onerror = (e) => {
        setVoiceRecording(false);
        setVoiceError(e.error === 'not-allowed' ? 'لم يتم السماح بالوصول للميكروفون.' : `خطأ: ${e.error}`);
      };
      rec.onresult = (e) => {
        const t = e.results[0][0].transcript;
        setSpeechTranscript(t);
        processWithAI(t);
      };
      rec.start();
      recognitionRef.current = rec;
      setShowVoiceModal(true);
    } catch (e) {
      setVoiceError('فشل تشغيل الميكروفون: ' + e.message);
      setShowVoiceModal(true);
    }
  };

  const handleStopVoice = () => {
    recognitionRef.current?.stop();
    setVoiceRecording(false);
  };

  const handleConfirmSave = async () => {
    if (!aiParsedData) return;
    const d = aiParsedData;
    const today = d.date || new Date().toISOString().substring(0, 10);

    try {
      let res;
      if (d.type === 'income') {
        res = await window.api.addIncome(userId, { title: d.title, amount: d.amount, category: d.category, date: today, notes: d.notes, added_by: d.added_by });
      } else if (d.type === 'expense_daily' || d.type === 'expense_fixed') {
        res = await window.api.addExpense(userId, { title: d.title, amount: d.amount, category: d.category, date: today, notes: d.notes, added_by: d.added_by });
      } else if (d.type === 'debt_lend') {
        res = await window.api.addDebt(userId, { person_name: d.person_name || d.title, amount: d.amount, due_date: today, type: 'lend', notes: d.notes || '' });
      } else if (d.type === 'debt_borrow') {
        res = await window.api.addDebt(userId, { person_name: d.person_name || d.title, amount: d.amount, due_date: today, type: 'borrow', notes: d.notes || '' });
      } else if (d.type === 'savings') {
        res = await window.api.addSaving(userId, { goal_name: d.title, target_amount: d.amount, saved_amount: d.amount, deadline: today });
      }

      if (res?.success) {
        setVoiceSuccess('✅ تمت إضافة المعاملة بنجاح!');
        fetchSummary();
        setTimeout(() => { setShowVoiceModal(false); setVoiceSuccess(''); }, 1500);
      } else {
        setVoiceError(res?.error || 'فشل الحفظ.');
      }
    } catch (err) {
      setVoiceError(err.message);
    }
  };

  const getTypeLabel = (type) => {
    const map = { income: { label: 'دخل وارد 🟢', color: 'text-success' }, expense_daily: { label: 'مصروف يومي 🔴', color: 'text-danger' }, expense_fixed: { label: 'مصروف ثابت 🔴', color: 'text-danger' }, debt_lend: { label: 'أقرضت (حدا ادين مني) 🟡', color: 'text-warning' }, debt_borrow: { label: 'اقترضت (ادينت من حدا) 🔴', color: 'text-danger' }, savings: { label: 'ادخار 💙', color: 'text-info' } };
    return map[type] || { label: type, color: 'text-muted' };
  };

  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'صباح الخير' : hour < 17 ? 'مساء الخير' : 'مساء النور';

  return (
    <div className="container-fluid animate-fade-in p-0" style={{ direction: 'rtl', textAlign: 'right' }}>

      {/* Header + Voice Button */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h1 className="fw-extrabold text-white mb-0" style={{ fontFamily: 'var(--font-display)' }}>
            {greeting}، {username?.split(' ')[0] || 'أهلاً'} 👋
          </h1>
          <p className="text-muted mb-0">
            لقطة مالية شهر {now.toLocaleString('ar-SA', { month: 'long' })} {now.getFullYear()}
          </p>
        </div>
        <button
          className="btn btn-voice-glow px-4 py-2 d-flex align-items-center gap-2"
          onClick={handleStartVoice}
        >
          <i className="bi bi-mic-fill fs-5"></i>
          <span>سجّل بالصوت (AI)</span>
        </button>
      </div>

      {/* Main KPI Cards */}
      <div className="row g-3 mb-4">
        {/* Income */}
        <div className="col-6 col-md-3">
          <div
            className="finance-card p-3 h-100"
            style={{ background: 'linear-gradient(135deg, rgba(16,185,129,0.12) 0%, rgba(15,23,42,0.6) 100%)', border: '1px solid rgba(16,185,129,0.25)', cursor: 'pointer' }}
            onClick={() => navigate('/')}
          >
            <div className="d-flex align-items-center gap-2 mb-2">
              <div className="rounded-circle bg-success bg-opacity-15 d-flex align-items-center justify-content-center" style={{ width: 40, height: 40 }}>
                <i className="bi bi-arrow-down-left-circle-fill text-success fs-5"></i>
              </div>
              <span className="text-muted small fw-bold">إجمالي الواردات</span>
            </div>
            <h3 className="fw-extrabold text-success mb-0">{fmt(totalIncome)}</h3>
            <span className="text-muted" style={{ fontSize: '0.72rem' }}>هذا الشهر</span>
          </div>
        </div>

        {/* Daily Expenses */}
        <div className="col-6 col-md-3">
          <div
            className="finance-card p-3 h-100"
            style={{ background: 'linear-gradient(135deg, rgba(239,68,68,0.10) 0%, rgba(15,23,42,0.6) 100%)', border: '1px solid rgba(239,68,68,0.20)', cursor: 'pointer' }}
            onClick={() => navigate('/')}
          >
            <div className="d-flex align-items-center gap-2 mb-2">
              <div className="rounded-circle bg-danger bg-opacity-15 d-flex align-items-center justify-content-center" style={{ width: 40, height: 40 }}>
                <i className="bi bi-arrow-up-right-circle-fill text-danger fs-5"></i>
              </div>
              <span className="text-muted small fw-bold">المصاريف اليومية</span>
            </div>
            <h3 className="fw-extrabold text-danger mb-0">{fmt(dailyExpenses)}</h3>
            <span className="text-muted" style={{ fontSize: '0.72rem' }}>مواصلات، أكل، إلخ</span>
          </div>
        </div>

        {/* Fixed Expenses */}
        <div className="col-6 col-md-3">
          <div
            className="finance-card p-3 h-100"
            style={{ background: 'linear-gradient(135deg, rgba(245,158,11,0.10) 0%, rgba(15,23,42,0.6) 100%)', border: '1px solid rgba(245,158,11,0.20)', cursor: 'pointer' }}
            onClick={() => navigate('/fixed-expenses')}
          >
            <div className="d-flex align-items-center gap-2 mb-2">
              <div className="rounded-circle bg-warning bg-opacity-15 d-flex align-items-center justify-content-center" style={{ width: 40, height: 40 }}>
                <i className="bi bi-house-fill text-warning fs-5"></i>
              </div>
              <span className="text-muted small fw-bold">المصاريف الثابتة</span>
            </div>
            <h3 className="fw-extrabold text-warning mb-0">{fmt(fixedExpenses)}</h3>
            <span className="text-muted" style={{ fontSize: '0.72rem' }}>إيجار، كهرباء، إنترنت</span>
          </div>
        </div>

        {/* Savings */}
        <div className="col-6 col-md-3">
          <div
            className="finance-card p-3 h-100"
            style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.10) 0%, rgba(15,23,42,0.6) 100%)', border: '1px solid rgba(99,102,241,0.20)', cursor: 'pointer' }}
            onClick={() => navigate('/savings')}
          >
            <div className="d-flex align-items-center gap-2 mb-2">
              <div className="rounded-circle d-flex align-items-center justify-content-center" style={{ width: 40, height: 40, background: 'rgba(99,102,241,0.15)' }}>
                <i className="bi bi-piggy-bank-fill fs-5" style={{ color: '#818cf8' }}></i>
              </div>
              <span className="text-muted small fw-bold">المبالغ المدخرة</span>
            </div>
            <h3 className="fw-extrabold mb-0" style={{ color: '#818cf8' }}>{fmt(savedAmount)}</h3>
            <span className="text-muted" style={{ fontSize: '0.72rem' }}>مجموع الادخار</span>
          </div>
        </div>
      </div>

      {/* Net Balance Banner */}
      <div className="finance-card card-primary mb-4 p-4">
        <div className="row g-3 align-items-center">
          <div className="col-12 col-md-6">
            <span className="text-muted small fw-bold text-uppercase d-block mb-1">الرصيد الصافي (دخل - مصاريف)</span>
            <h2 className={`kpi-value fw-extrabold mb-0 ${netBalance >= 0 ? 'text-success' : 'text-danger'}`}>
              {netBalance >= 0 ? '+' : ''}{fmt(netBalance)}
            </h2>
            <div className="progress mt-2" style={{ height: '6px', borderRadius: '3px', background: 'rgba(255,255,255,0.08)' }}>
              <div
                className={`progress-bar ${netBalance >= 0 ? 'bg-success' : 'bg-danger'}`}
                style={{ width: `${totalIncome > 0 ? Math.min(((dailyExpenses + fixedExpenses) / totalIncome) * 100, 100) : 0}%` }}
              ></div>
            </div>
            <span className="text-muted small" style={{ fontSize: '0.72rem' }}>
              نسبة الإنفاق: {totalIncome > 0 ? Math.round(((dailyExpenses + fixedExpenses) / totalIncome) * 100) : 0}% من الدخل
            </span>
          </div>
          <div className="col-12 col-md-6">
            <div className="row text-center g-2">
              <div className="col-6">
                <span className="text-muted small d-block mb-1">ديون لي (أطالب بها)</span>
                <h5 className="fw-bold text-success mb-0">{fmt(totalLend)}</h5>
              </div>
              <div className="col-6 border-start">
                <span className="text-muted small d-block mb-1">ديون علي (مستحقة)</span>
                <h5 className="fw-bold text-danger mb-0">{fmt(totalBorrow)}</h5>
              </div>
            </div>
            <div className="text-center mt-2 pt-2 border-top border-secondary border-opacity-25">
              <span className="text-muted small">صافي الديون: </span>
              <span className={`fw-bold ${netDebt >= 0 ? 'text-info' : 'text-warning'}`}>{netDebt >= 0 ? '+' : ''}{fmt(netDebt)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="mb-4">
        <h6 className="fw-bold text-muted text-uppercase small mb-3">وصول سريع</h6>
        <div className="row g-2">
          {[
            { label: 'مصاريف يومية', icon: 'bi-cash-stack', path: '/', color: '#ef4444' },
            { label: 'مصاريف ثابتة', icon: 'bi-calculator', path: '/fixed-expenses', color: '#f59e0b' },
            { label: 'الادخار', icon: 'bi-piggy-bank', path: '/savings', color: '#818cf8' },
            { label: 'الديون', icon: 'bi-journal-bookmark-fill', path: '/debts', color: '#10b981' },
            { label: 'تحليل ونصائح', icon: 'bi-bar-chart-line', path: '/analysis-advice', color: '#38bdf8' },
          ].map(item => (
            <div className="col-4 col-md-2" key={item.path}>
              <div
                className="finance-card p-3 text-center"
                style={{ cursor: 'pointer', transition: 'all 0.2s ease' }}
                onClick={() => navigate(item.path)}
                onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-3px)'}
                onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
              >
                <i className={`bi ${item.icon} fs-4 d-block mb-1`} style={{ color: item.color }}></i>
                <span className="text-muted small" style={{ fontSize: '0.72rem' }}>{item.label}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Transactions */}
      <div>
        <h6 className="fw-bold text-muted text-uppercase small mb-3">آخر المعاملات</h6>
        {loading ? (
          <div className="text-center py-4">
            <div className="spinner-border text-info" role="status"></div>
          </div>
        ) : recentTransactions.length === 0 ? (
          <div className="finance-card p-4 text-center text-muted">
            <i className="bi bi-inbox fs-1 d-block mb-2 opacity-40"></i>
            لا توجد معاملات مسجلة هذا الشهر
          </div>
        ) : (
          <div className="d-flex flex-column gap-2">
            {recentTransactions.map((item, idx) => (
              <div key={idx} className="finance-card p-3 d-flex justify-content-between align-items-center gap-3">
                <div className="d-flex align-items-center gap-3 text-truncate">
                  <div
                    className="rounded-circle d-flex align-items-center justify-content-center"
                    style={{ width: 40, height: 40, minWidth: 40, background: item.entryType === 'income' ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)' }}
                  >
                    <i className={`bi ${item.entryType === 'income' ? 'bi-arrow-down-left text-success' : 'bi-arrow-up-right text-danger'}`} style={{ fontSize: '1.1rem' }}></i>
                  </div>
                  <div className="text-truncate">
                    <h6 className="fw-bold text-white mb-0 text-truncate">{item.title}</h6>
                    <span className="text-muted small" style={{ fontSize: '0.72rem' }}>{item.date} • {item.category}</span>
                  </div>
                </div>
                <span className={`fw-extrabold fs-6 ${item.entryType === 'income' ? 'text-success' : 'text-danger'}`} style={{ whiteSpace: 'nowrap' }}>
                  {item.entryType === 'income' ? '+' : '-'}{fmt(item.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* AI Voice Assistant Modal */}
      {showVoiceModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.75)', zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered modal-lg">
            <div className="modal-content voice-modal-glass text-white" style={{ borderRadius: 'var(--radius-lg)' }}>
              <div className="modal-header border-0 pb-0 justify-content-between">
                <div>
                  <h5 className="modal-title fw-bold text-white mb-0">المساعد المالي الذكي 🤖🎙️</h5>
                  <span className="text-muted small">{openaiKey ? 'مدعوم بالذكاء الاصطناعي (AI)' : 'وضع التحليل المحلي'}</span>
                </div>
                <button type="button" className="btn-close btn-close-white" onClick={() => { handleStopVoice(); setShowVoiceModal(false); }}></button>
              </div>

              <div className="modal-body py-4">
                {/* Error / Success */}
                {voiceError && (
                  <div className="alert alert-danger py-2 px-3 small border-0 rounded-3 mb-3">
                    <i className="bi bi-exclamation-triangle-fill me-2"></i>{voiceError}
                  </div>
                )}
                {voiceSuccess && (
                  <div className="alert alert-success py-2 px-3 small border-0 rounded-3 mb-3">
                    <i className="bi bi-check-circle-fill me-2"></i>{voiceSuccess}
                  </div>
                )}

                {/* Mic Pulsing Circle */}
                <div className="d-flex justify-content-center align-items-center my-3 position-relative" style={{ height: 130 }}>
                  {voiceRecording && (
                    <>
                      <div className="voice-pulse-wave voice-pulse-wave-1"></div>
                      <div className="voice-pulse-wave voice-pulse-wave-2"></div>
                      <div className="voice-pulse-wave voice-pulse-wave-3"></div>
                    </>
                  )}
                  <div
                    className="voice-record-pulse-circle"
                    onClick={voiceRecording ? handleStopVoice : handleStartVoice}
                  >
                    <i className={`bi ${voiceRecording ? 'bi-mic-fill' : aiThinking ? 'bi-cpu-fill' : 'bi-mic-mute-fill'}`}></i>
                  </div>
                </div>

                <div className="text-center mb-4">
                  <h6 className="fw-bold mb-1">
                    {voiceRecording ? '🔴 جاري الاستماع... تحدث الآن' : aiThinking ? '🧠 الذكاء الاصطناعي يحلل كلامك...' : 'اضغط الميكروفون للبدء'}
                  </h6>
                  {!voiceRecording && !aiThinking && (
                    <p className="text-muted small mb-0" style={{ fontSize: '0.8rem' }}>
                      مثال: "صرفت خمسين مواصلات" · "دخل راتب ألفين" · "حدا ادين مني خمسمية" · "دفعت إيجار المحل ثلاثمية بواسطة أخوي"
                    </p>
                  )}
                </div>

                {/* Transcript */}
                {speechTranscript && (
                  <div className="p-3 mb-3 text-center rounded-3" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}>
                    <span className="text-muted small d-block mb-1">ما سمعته:</span>
                    <h6 className="fw-bold mb-0 text-info">"{speechTranscript}"</h6>
                  </div>
                )}

                {/* AI thinking spinner */}
                {aiThinking && (
                  <div className="text-center py-3">
                    <div className="spinner-border text-info" role="status" style={{ width: '2rem', height: '2rem' }}></div>
                    <p className="text-muted small mt-2 mb-0">الذكاء الاصطناعي يحلل ويصنف المعاملة...</p>
                  </div>
                )}

                {/* Parsed Result */}
                {aiParsedData && !aiThinking && (
                  <div className="voice-preview-card" style={{ direction: 'rtl' }}>
                    <h6 className="fw-bold text-white mb-3 pb-2 border-bottom border-secondary border-opacity-25 text-center">
                      📋 نتيجة تحليل الذكاء الاصطناعي
                    </h6>
                    <div className="row g-2">
                      <div className="col-6">
                        <div className="p-2 rounded-3" style={{ background: 'rgba(255,255,255,0.04)' }}>
                          <span className="text-muted small d-block mb-1" style={{ fontSize: '0.7rem' }}>نوع المعاملة</span>
                          <span className={`fw-bold small ${getTypeLabel(aiParsedData.type).color}`}>
                            {getTypeLabel(aiParsedData.type).label}
                          </span>
                        </div>
                      </div>
                      <div className="col-6">
                        <div className="p-2 rounded-3" style={{ background: 'rgba(255,255,255,0.04)' }}>
                          <span className="text-muted small d-block mb-1" style={{ fontSize: '0.7rem' }}>المبلغ</span>
                          <span className="fw-extrabold text-white">{fmt(aiParsedData.amount)}</span>
                        </div>
                      </div>
                      <div className="col-6">
                        <div className="p-2 rounded-3" style={{ background: 'rgba(255,255,255,0.04)' }}>
                          <span className="text-muted small d-block mb-1" style={{ fontSize: '0.7rem' }}>التصنيف</span>
                          <span className="fw-bold text-white small">{aiParsedData.category || '—'}</span>
                        </div>
                      </div>
                      <div className="col-6">
                        <div className="p-2 rounded-3" style={{ background: 'rgba(255,255,255,0.04)' }}>
                          <span className="text-muted small d-block mb-1" style={{ fontSize: '0.7rem' }}>بواسطة</span>
                          <span className="badge bg-info bg-opacity-20 text-info">{aiParsedData.added_by || 'أنا'}</span>
                        </div>
                      </div>
                      {aiParsedData.person_name && (
                        <div className="col-12">
                          <div className="p-2 rounded-3" style={{ background: 'rgba(255,255,255,0.04)' }}>
                            <span className="text-muted small d-block mb-1" style={{ fontSize: '0.7rem' }}>اسم الشخص (للديون)</span>
                            <span className="fw-bold text-white">{aiParsedData.person_name}</span>
                          </div>
                        </div>
                      )}
                      <div className="col-12">
                        <div className="p-2 rounded-3" style={{ background: 'rgba(255,255,255,0.04)' }}>
                          <span className="text-muted small d-block mb-1" style={{ fontSize: '0.7rem' }}>الوصف</span>
                          <span className="fw-bold text-white small">{aiParsedData.title}</span>
                        </div>
                      </div>
                      {aiParsedData.confidence && (
                        <div className="col-12">
                          <div className="d-flex align-items-center gap-2">
                            <span className="text-muted small" style={{ fontSize: '0.7rem', whiteSpace: 'nowrap' }}>دقة التحليل:</span>
                            <div className="progress flex-fill" style={{ height: '5px', borderRadius: '3px', background: 'rgba(255,255,255,0.08)' }}>
                              <div className="progress-bar bg-info" style={{ width: `${Math.round(aiParsedData.confidence * 100)}%` }}></div>
                            </div>
                            <span className="text-info small fw-bold" style={{ fontSize: '0.7rem' }}>{Math.round(aiParsedData.confidence * 100)}%</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="modal-footer border-0 pt-0 justify-content-center gap-2">
                <button type="button" className="btn btn-secondary px-3" onClick={() => { handleStopVoice(); setShowVoiceModal(false); }}>
                  إلغاء
                </button>
                {!voiceRecording && !aiThinking && speechTranscript && (
                  <button type="button" className="btn btn-outline-info px-3" onClick={() => { setSpeechTranscript(''); setAiParsedData(null); handleStartVoice(); }}>
                    <i className="bi bi-arrow-repeat me-1"></i> إعادة المحاولة
                  </button>
                )}
                {aiParsedData && !aiThinking && (
                  <button type="button" className="btn btn-gradient px-4" onClick={handleConfirmSave}>
                    <i className="bi bi-check-circle-fill me-2"></i>تأكيد وحفظ
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
