import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';

export default function DailyTransactions() {
  const { userId } = useSelector(state => state.user);
  const { currency } = useSelector(state => state.settings);

  // Tab State: 'expenses' or 'incomes'
  const [tab, setTab] = useState('expenses');
  const [list, setList] = useState([]);
  const [month, setMonth] = useState(new Date().toISOString().substring(0, 7));
  const [categoryFilter, setCategoryFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);

  // Stats State
  const [monthlyIncome, setMonthlyIncome] = useState(0);
  const [monthlyExpense, setMonthlyExpense] = useState(0);

  // Form State
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [date, setDate] = useState(new Date().toISOString().substring(0, 10));
  const [notes, setNotes] = useState('');
  const [addedBy, setAddedBy] = useState('أنا');
  const [formError, setFormError] = useState('');

  // Voice Assistant States
  const [showVoiceModal, setShowVoiceModal] = useState(false);
  const [voiceRecording, setVoiceRecording] = useState(false);
  const [speechTranscript, setSpeechTranscript] = useState('');
  const [parsedVoiceData, setParsedVoiceData] = useState(null);
  const [voiceError, setVoiceError] = useState('');
  const [recognitionObj, setRecognitionObj] = useState(null);

  // Arabic voice command parser
  const parseArabicVoiceCommand = (text) => {
    const cleanText = text.toLowerCase().trim();
    
    // 1. Try to extract amount
    let amountVal = 0;
    const digitMatch = cleanText.match(/(\d+(\.\d+)?)/);
    if (digitMatch) {
      amountVal = parseFloat(digitMatch[1]);
    } else {
      // Fallback: simple text numbers parsing
      const textNumbers = [
        { word: 'واحد', val: 1 }, { word: 'اثنين', val: 2 }, { word: 'ثلاثة', val: 3 },
        { word: 'اربعة', val: 4 }, { word: 'خمسة', val: 5 }, { word: 'ستة', val: 6 },
        { word: 'سبعة', val: 7 }, { word: 'ثمانية', val: 8 }, { word: 'تسعة', val: 9 },
        { word: 'عشرة', val: 10 }, { word: 'عشرين', val: 20 }, { word: 'ثلاثين', val: 30 },
        { word: 'اربعين', val: 40 }, { word: 'خمسين', val: 50 }, { word: 'ستين', val: 60 },
        { word: 'سبعين', val: 70 }, { word: 'ثمانين', val: 80 }, { word: 'تسعين', val: 90 },
        { word: 'مائة', val: 100 }, { word: 'مية', val: 100 }, { word: 'مائتين', val: 200 },
        { word: 'ميتين', val: 200 }, { word: 'ألف', val: 1000 }, { word: 'الف', val: 1000 }
      ];
      
      let foundSum = 0;
      textNumbers.forEach(item => {
        if (cleanText.includes(item.word)) {
          foundSum += item.val;
        }
      });
      if (foundSum > 0) {
        amountVal = foundSum;
      }
    }

    // 2. Determine type (tab): expense or income
    let typeVal = tab;
    const expenseKeywords = ['صرف', 'صرفت', 'دفع', 'دفعت', 'شراء', 'شريت', 'اشتريت', 'حق', 'ثمن', 'مخسر', 'مصروف'];
    const incomeKeywords = ['دخل', 'جاني', 'فات', 'ربح', 'أرباح', 'راتب', 'قبضت', 'معاش', 'ايراد'];
    
    const hasExpenseKw = expenseKeywords.some(kw => cleanText.includes(kw));
    const hasIncomeKw = incomeKeywords.some(kw => cleanText.includes(kw));
    
    if (hasExpenseKw && !hasIncomeKw) {
      typeVal = 'expenses';
    } else if (hasIncomeKw && !hasExpenseKw) {
      typeVal = 'incomes';
    }

    // 3. Determine category
    let categoryVal = '';
    if (typeVal === 'expenses') {
      if (cleanText.includes('مواصلات') || cleanText.includes('تاكسي') || cleanText.includes('بنزين') || cleanText.includes('سيارة') || cleanText.includes('سرفيس') || cleanText.includes('باص')) {
        categoryVal = 'مواصلات';
      } else if (cleanText.includes('تليفون') || cleanText.includes('هاتف') || cleanText.includes('موبايل') || cleanText.includes('نت') || cleanText.includes('انترنت') || cleanText.includes('شحن') || cleanText.includes('رصيد') || cleanText.includes('فاتورة')) {
        categoryVal = 'خدمات الهاتف';
      } else if (cleanText.includes('أكل') || cleanText.includes('اكل') || cleanText.includes('طعام') || cleanText.includes('شرب') || cleanText.includes('مطعم') || cleanText.includes('قهوة') || cleanText.includes('عشا') || cleanText.includes('غدا') || cleanText.includes('فطور') || cleanText.includes('سوبرماركت') || cleanText.includes('دكان')) {
        categoryVal = 'طعام وشراب';
      } else if (cleanText.includes('تسوق') || cleanText.includes('شراء') || cleanText.includes('شريت') || cleanText.includes('لبس') || cleanText.includes('ملابس') || cleanText.includes('أغراض') || cleanText.includes('سوق')) {
        categoryVal = 'تسوق';
      } else {
        categoryVal = 'أخرى';
      }
    } else {
      if (cleanText.includes('راتب') || cleanText.includes('معاش') || cleanText.includes('شهري')) {
        categoryVal = 'راتب';
      } else if (cleanText.includes('شغل') || cleanText.includes('حر') || cleanText.includes('عميل') || cleanText.includes('مشروع') || cleanText.includes('برمجة') || cleanText.includes('تصميم') || cleanText.includes('فريلانس')) {
        categoryVal = 'عمل حر';
      } else if (cleanText.includes('استثمار') || cleanText.includes('بورصة') || cleanText.includes('أسهم')) {
        categoryVal = 'استثمار';
      } else if (cleanText.includes('محل') || cleanText.includes('دكان') || cleanText.includes('أرباح المحل') || cleanText.includes('بيع') || cleanText.includes('بضاعة')) {
        categoryVal = 'أرباح المحل';
      } else {
        categoryVal = 'أخرى';
      }
    }

    // 4. Who added it (addedBy)
    let addedByVal = 'أنا';
    if (cleanText.includes('أخوي') || cleanText.includes('اخوي') || cleanText.includes('خوي')) {
      addedByVal = 'أخوي';
    }

    // 5. Try to guess Title (remove the amount and keywords)
    let titleVal = '';
    let tempTitle = cleanText
      .replace(/(\d+(\.\d+)?)/g, '')
      .replace(/(سجل|أضف|ضيف|صرفت|دفعت|دخل|ربح|أرباح|بواسطة|أخوي|اخوي|أنا|دولار|دينار|ريال)/g, '')
      .trim();
    
    tempTitle = tempTitle.replace(/\s+/g, ' ');

    if (tempTitle.length > 2) {
      titleVal = tempTitle;
    } else {
      titleVal = categoryVal || (typeVal === 'expenses' ? 'مصروف يومي' : 'دخل وارد');
    }

    return {
      type: typeVal,
      title: titleVal,
      amount: amountVal,
      category: categoryVal,
      added_by: addedByVal,
      date: new Date().toISOString().substring(0, 10),
      notes: 'تمت الإضافة عبر الإدخل الصوتي: "' + text + '"'
    };
  };

  const handleStartVoiceRecord = () => {
    setSpeechTranscript('');
    setParsedVoiceData(null);
    setVoiceError('');

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError('ميزة التعرف على الصوت غير مدعومة في هذا الجهاز/المتصفح.');
      return;
    }

    try {
      const rec = new SpeechRecognition();
      rec.lang = 'ar-SA'; // Default Arabic
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        setVoiceRecording(true);
      };

      rec.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        if (event.error === 'not-allowed') {
          setVoiceError('تم رفض إذن الوصول إلى الميكروفون. يرجى تفعيله من الإعدادات.');
        } else {
          setVoiceError('حدث خطأ أثناء التعرف على الصوت: ' + event.error);
        }
        setVoiceRecording(false);
      };

      rec.onend = () => {
        setVoiceRecording(false);
      };

      rec.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setSpeechTranscript(transcript);
        const parsed = parseArabicVoiceCommand(transcript);
        setParsedVoiceData(parsed);
      };

      rec.start();
      setRecognitionObj(rec);
      setShowVoiceModal(true);
    } catch (e) {
      setVoiceError('فشل تشغيل الميكروفون: ' + e.message);
    }
  };

  const handleStopVoiceRecord = () => {
    if (recognitionObj) {
      recognitionObj.stop();
    }
    setVoiceRecording(false);
  };

  const handleConfirmVoiceSave = async () => {
    if (!parsedVoiceData) return;
    
    if (!parsedVoiceData.title || !parsedVoiceData.amount || !parsedVoiceData.category) {
      setVoiceError('البيانات المستخرجة غير مكتملة، يرجى ملئها يدوياً أو المحاولة مجدداً.');
      return;
    }

    try {
      let res;
      if (parsedVoiceData.type === 'expenses') {
        res = await window.api.addExpense(userId, {
          title: parsedVoiceData.title,
          amount: parsedVoiceData.amount,
          category: parsedVoiceData.category,
          date: parsedVoiceData.date,
          notes: parsedVoiceData.notes,
          added_by: parsedVoiceData.added_by
        });
      } else {
        res = await window.api.addIncome(userId, {
          title: parsedVoiceData.title,
          amount: parsedVoiceData.amount,
          category: parsedVoiceData.category,
          date: parsedVoiceData.date,
          notes: parsedVoiceData.notes,
          added_by: parsedVoiceData.added_by
        });
      }

      if (res.success) {
        setShowVoiceModal(false);
        fetchTransactions();
        fetchStats();
      } else {
        setVoiceError(res.error || 'فشلت عملية الحفظ.');
      }
    } catch (err) {
      setVoiceError(err.message);
    }
  };

  const dailyExpenseCategories = ['مواصلات', 'خدمات الهاتف', 'طعام وشراب', 'تسوق', 'أخرى'];
  const incomeCategories = ['راتب', 'عمل حر', 'استثمار', 'أرباح المحل', 'أخرى'];

  // English fallback categories to make sure old data still renders
  const allDailyExpenseCategories = [...dailyExpenseCategories, 'Food', 'Transport', 'Shopping', 'Education', 'Entertainment', 'Health', 'Other'];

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
        const rawList = res.expenses || res.incomes || [];
        if (tab === 'expenses') {
          const filtered = rawList.filter(item => allDailyExpenseCategories.includes(item.category));
          setList(filtered);
        } else {
          setList(rawList);
        }
      }
    } catch (e) {
      console.error('Failed to load transactions:', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    if (!userId) return;
    try {
      const expRes = await window.api.getExpenses(userId, { month });
      const incRes = await window.api.getIncomes(userId, { month });
      
      if (expRes.success && incRes.success) {
        const totalExp = expRes.expenses.reduce((acc, curr) => acc + curr.amount, 0);
        const totalInc = incRes.incomes.reduce((acc, curr) => acc + curr.amount, 0);
        setMonthlyExpense(totalExp);
        setMonthlyIncome(totalInc);
      }
    } catch (e) {
      console.error('Failed to load stats:', e);
    }
  };

  useEffect(() => {
    fetchTransactions();
    fetchStats();
  }, [userId, tab, month]);

  const handleOpenAddModal = () => {
    setIsEditing(false);
    setSelectedId(null);
    setTitle('');
    setAmount('');
    setCategory(tab === 'expenses' ? 'مواصلات' : 'راتب');
    setDate(new Date().toISOString().substring(0, 10));
    setNotes('');
    setAddedBy('أنا');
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
    setAddedBy(item.added_by || 'أنا');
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
      notes,
      added_by: addedBy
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
        fetchStats();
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
      let res;
      if (tab === 'expenses') {
        res = await window.api.deleteExpense(id);
      } else {
        res = await window.api.deleteIncome(id);
      }
      if (res.success) {
        fetchTransactions();
        fetchStats();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const filteredList = list.filter(item => {
    const matchesCategory = categoryFilter === '' || item.category === categoryFilter;
    const matchesSearch = item.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (item.notes && item.notes.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const totalSum = filteredList.reduce((acc, curr) => acc + curr.amount, 0);
  const sumByMe = filteredList.filter(item => item.added_by !== 'أخوي').reduce((acc, curr) => acc + curr.amount, 0);
  const sumByBrother = filteredList.filter(item => item.added_by === 'أخوي').reduce((acc, curr) => acc + curr.amount, 0);

  const fmt = (val) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency
    }).format(val);
  };

  const getCategoryIcon = (cat) => {
    switch (cat) {
      case 'مواصلات':
      case 'Transport':
        return 'bi-bus-front text-warning';
      case 'خدمات الهاتف':
      case 'Phone':
      case 'Bills':
        return 'bi-telephone text-info';
      case 'طعام وشراب':
      case 'Food':
        return 'bi-egg-fried text-danger';
      case 'تسوق':
      case 'Shopping':
        return 'bi-bag text-primary';
      case 'راتب':
      case 'Salary':
        return 'bi-cash-coin text-success';
      case 'عمل حر':
      case 'Freelance':
        return 'bi-laptop text-info';
      case 'استثمار':
      case 'Investments':
        return 'bi-graph-up text-success';
      case 'أرباح المحل':
        return 'bi-shop text-success';
      default:
        return 'bi-credit-card text-secondary';
    }
  };

  const getCategoryIconBg = (cat) => {
    switch (cat) {
      case 'مواصلات':
      case 'Transport':
        return 'bg-warning bg-opacity-15';
      case 'خدمات الهاتف':
      case 'Phone':
        return 'bg-info bg-opacity-15';
      case 'طعام وشراب':
      case 'Food':
        return 'bg-danger bg-opacity-15';
      case 'تسوق':
      case 'Shopping':
        return 'bg-primary bg-opacity-15';
      case 'راتب':
      case 'Salary':
      case 'عمل حر':
      case 'Freelance':
      case 'استثمار':
      case 'Investments':
      case 'أرباح المحل':
        return 'bg-success bg-opacity-15';
      default:
        return 'bg-secondary bg-opacity-15';
    }
  };

  const netBalance = monthlyIncome - monthlyExpense;

  return (
    <div className="container-fluid animate-fade-in p-0" style={{ direction: 'rtl', textAlign: 'right' }}>
      
      {/* Header Title Panel */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h1 className="fw-extrabold text-white mb-0" style={{ fontFamily: 'var(--font-display)' }}>مصاريف وأموال يومية</h1>
          <p className="text-muted mb-0">سجل وراقب أموالك الواردة ومصاريفك اليومية مثل المواصلات والهاتف</p>
        </div>
        <div className="d-flex gap-2">
          <button className="btn btn-voice-glow px-3 py-2 d-flex align-items-center gap-2" onClick={handleStartVoiceRecord} title="إضافة بالصوت">
            <i className="bi bi-mic-fill"></i>
            <span className="d-none d-sm-inline">إضافة بالصوت</span>
          </button>
          <button className="btn btn-gradient px-4 py-2" onClick={handleOpenAddModal}>
            <i className="bi bi-plus-lg ms-2"></i>
            إضافة {tab === 'expenses' ? 'مصروف يومي' : 'مال وارد'}
          </button>
        </div>
      </div>

      {/* Premium Balance Metrics Dashboard Card */}
      <div className="finance-card card-primary mb-4 p-4">
        <div className="row g-3 align-items-center">
          <div className="col-12 col-md-5 text-center text-md-start">
            <span className="text-muted small fw-bold text-uppercase d-block mb-1">الرصيد المتبقي للمحل والشغل</span>
            <h2 className={`kpi-value fw-extrabold mb-0 ${netBalance >= 0 ? 'text-success' : 'text-danger'}`}>
              {fmt(netBalance)}
            </h2>
            <span className="text-muted small" style={{ fontSize: '0.8rem' }}>تقديري بناءً على الدخل والمصاريف المسجلة</span>
          </div>
          
          <div className="col-12 col-md-7 border-start-md">
            <div className="row text-center">
              <div className="col-6">
                <span className="text-muted small d-block mb-1"><i className="bi bi-arrow-down-left-circle-fill text-success ms-1"></i>إجمالي الوارد</span>
                <h4 className="fw-bold text-success mb-0">{fmt(monthlyIncome)}</h4>
              </div>
              <div className="col-6 border-start">
                <span className="text-muted small d-block mb-1"><i className="bi bi-arrow-up-right-circle-fill text-danger ms-1"></i>إجمالي الصادر</span>
                <h4 className="fw-bold text-danger mb-0">{fmt(monthlyExpense)}</h4>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Redesigned Tab Selection Cards */}
      <div className="row g-3 mb-4">
        {/* Expenses Tab Card */}
        <div className="col-6">
          <div 
            onClick={() => { setTab('expenses'); setCategoryFilter(''); }}
            className="finance-card p-3 text-center cursor-pointer d-flex flex-column align-items-center justify-content-center gap-2"
            style={{
              cursor: 'pointer',
              border: tab === 'expenses' ? '2px solid var(--accent-danger, #ef4444)' : '1px solid var(--border-color)',
              background: tab === 'expenses' 
                ? 'linear-gradient(135deg, rgba(239, 68, 68, 0.12) 0%, rgba(15, 23, 42, 0.6) 100%)' 
                : 'var(--bg-card)',
              boxShadow: tab === 'expenses' ? '0 0 15px rgba(239, 68, 68, 0.12)' : 'none',
              transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              borderRadius: 'var(--radius-md)'
            }}
          >
            <div className={`rounded-circle d-flex align-items-center justify-content-center ${tab === 'expenses' ? 'bg-danger text-white' : 'bg-secondary bg-opacity-10 text-danger'}`} style={{ width: '48px', height: '48px' }}>
              <i className="bi bi-arrow-up-right fs-4"></i>
            </div>
            <div>
              <h5 className={`fw-extrabold mb-0 ${tab === 'expenses' ? 'text-white' : 'text-muted'}`}>المصاريف</h5>
              <span className="small text-muted" style={{ fontSize: '0.75rem' }}>قديش صرفت 💸</span>
            </div>
          </div>
        </div>

        {/* Incomes Tab Card */}
        <div className="col-6">
          <div 
            onClick={() => { setTab('incomes'); setCategoryFilter(''); }}
            className="finance-card p-3 text-center cursor-pointer d-flex flex-column align-items-center justify-content-center gap-2"
            style={{
              cursor: 'pointer',
              border: tab === 'incomes' ? '2px solid var(--accent-success, #10b981)' : '1px solid var(--border-color)',
              background: tab === 'incomes' 
                ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.12) 0%, rgba(15, 23, 42, 0.6) 100%)' 
                : 'var(--bg-card)',
              boxShadow: tab === 'incomes' ? '0 0 15px rgba(16, 185, 129, 0.12)' : 'none',
              transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              borderRadius: 'var(--radius-md)'
            }}
          >
            <div className={`rounded-circle d-flex align-items-center justify-content-center ${tab === 'incomes' ? 'bg-success text-white' : 'bg-secondary bg-opacity-10 text-success'}`} style={{ width: '48px', height: '48px' }}>
              <i className="bi bi-arrow-down-left fs-4"></i>
            </div>
            <div>
              <h5 className={`fw-extrabold mb-0 ${tab === 'incomes' ? 'text-white' : 'text-muted'}`}>الواردات</h5>
              <span className="small text-muted" style={{ fontSize: '0.75rem' }}>قديش فات مصاري 💰</span>
            </div>
          </div>
        </div>
      </div>

      {/* Modern Filter Area */}
      <div className="row g-3 mb-4">
        {/* Search */}
        <div className="col-12 col-md-8">
          <div className="input-group">
            <span className="input-group-text bg-secondary border-0 text-muted"><i className="bi bi-search"></i></span>
            <input 
              type="text" 
              className="form-control" 
              placeholder="ابحث في الوصف أو الملاحظات..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Month Selector */}
        <div className="col-12 col-md-4">
          <input 
            type="month" 
            className="form-control" 
            value={month} 
            onChange={(e) => setMonth(e.target.value)} 
          />
        </div>
      </div>

      {/* Horizontal Scrollable Category Pills */}
      <div className="d-flex gap-2 overflow-auto pb-3 mb-3 scrollbar-hidden" style={{ whiteSpace: 'nowrap' }}>
        <button 
          onClick={() => setCategoryFilter('')} 
          className={`btn btn-sm rounded-pill px-3 py-1.5 border ${categoryFilter === '' ? 'btn-gradient text-white border-0' : 'btn-outline-secondary text-secondary'}`}
        >
          الكل
        </button>
        {tab === 'expenses' ? (
          dailyExpenseCategories.map(cat => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`btn btn-sm rounded-pill px-3 py-1.5 border ${categoryFilter === cat ? 'btn-gradient text-white border-0' : 'btn-outline-secondary text-secondary'}`}
            >
              {cat}
            </button>
          ))
        ) : (
          incomeCategories.map(cat => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`btn btn-sm rounded-pill px-3 py-1.5 border ${categoryFilter === cat ? 'btn-gradient text-white border-0' : 'btn-outline-secondary text-secondary'}`}
            >
              {cat}
            </button>
          ))
        )}
      </div>

      {/* Filtered Sum Indicator Banner with breakdown */}
      <div className="finance-card mb-3 p-3" style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}>
        <div className="d-flex justify-content-between align-items-center mb-2">
          <span className="text-muted small fw-bold">إجمالي المصفى في اللائحة أدناه:</span>
          <span className={`fw-extrabold fs-4 ${tab === 'expenses' ? 'text-danger' : 'text-success'}`}>
            {tab === 'expenses' ? '-' : '+'}{fmt(totalSum)}
          </span>
        </div>
        <div className="row g-2 border-top pt-2 mt-2 text-center" style={{ borderColor: 'var(--border-color) !important' }}>
          <div className="col-6">
            <span className="text-muted small d-block" style={{ fontSize: '0.75rem' }}>حسابي (أنا):</span>
            <span className={`fw-bold ${tab === 'expenses' ? 'text-danger' : 'text-success'}`} style={{ fontSize: '0.9rem' }}>
              {tab === 'expenses' ? '-' : '+'}{fmt(sumByMe)}
            </span>
          </div>
          <div className="col-6 border-start" style={{ borderColor: 'var(--border-color) !important' }}>
            <span className="text-muted small d-block" style={{ fontSize: '0.75rem' }}>حساب أخوي:</span>
            <span className={`fw-bold ${tab === 'expenses' ? 'text-danger' : 'text-success'}`} style={{ fontSize: '0.9rem' }}>
              {tab === 'expenses' ? '-' : '+'}{fmt(sumByBrother)}
            </span>
          </div>
        </div>
      </div>

      {/* Modern Card List for Mobile & Desktop (Replaces dry table) */}
      <div className="d-flex flex-column gap-3 mb-4">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-info" role="status">
              <span className="visually-hidden">جاري التحميل...</span>
            </div>
          </div>
        ) : filteredList.length === 0 ? (
          <div className="card border-0 shadow-sm p-5 text-center text-muted" style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-md)' }}>
            <i className="bi bi-inbox fs-1 d-block mb-3 opacity-40"></i>
            <span>لا توجد سجلات مطابقة لهذه التصنيفات في هذا الشهر.</span>
          </div>
        ) : (
          filteredList.map((item) => (
            <div 
              key={item.id} 
              className="finance-card p-3 d-flex justify-content-between align-items-center gap-3"
              style={{ transition: 'all 0.2s ease' }}
            >
              {/* Category Icon and Text description */}
              <div className="d-flex align-items-center gap-3 text-truncate">
                <div className={`rounded-circle d-flex align-items-center justify-content-center ${getCategoryIconBg(item.category)}`} style={{ width: '48px', height: '48px', minWidth: '48px' }}>
                  <i className={`bi ${getCategoryIcon(item.category)}`} style={{ fontSize: '1.4rem' }}></i>
                </div>
                <div className="text-truncate">
                  <div className="d-flex align-items-center gap-2 flex-wrap">
                    <h6 className="fw-bold text-white mb-0 text-truncate">{item.title}</h6>
                    <span className={`badge rounded-pill px-2 py-0.5 ${item.added_by === 'أخوي' ? 'bg-primary bg-opacity-20 text-primary border border-primary border-opacity-35' : 'bg-info bg-opacity-20 text-info border border-info border-opacity-35'}`} style={{ fontSize: '0.65rem' }}>
                      {item.added_by === 'أخوي' ? 'أخوي 👤' : 'أنا 👤'}
                    </span>
                  </div>
                  <span className="text-muted small d-block" style={{ fontSize: '0.75rem' }}>
                    {item.date} • <strong className="text-info">{item.category}</strong>
                  </span>
                  {item.notes && (
                    <span className="text-muted small text-truncate d-block mt-0.5" style={{ fontSize: '0.75rem', maxWidth: '250px' }}>
                      {item.notes}
                    </span>
                  )}
                </div>
              </div>

              {/* Amount and Action buttons */}
              <div className="d-flex align-items-center gap-3">
                <div className={`fw-extrabold fs-5 ${tab === 'expenses' ? 'text-danger' : 'text-success'}`} style={{ whiteSpace: 'nowrap' }}>
                  {tab === 'expenses' ? '-' : '+'}{fmt(item.amount)}
                </div>
                <div className="d-flex gap-1 border-start ps-2">
                  <button className="btn btn-sm btn-outline-info border-0 p-1.5" onClick={() => handleOpenEditModal(item)} title="تعديل">
                    <i className="bi bi-pencil-square fs-5"></i>
                  </button>
                  <button className="btn btn-sm btn-outline-danger border-0 p-1.5" onClick={() => handleDelete(item.id)} title="حذف">
                    <i className="bi bi-trash fs-5"></i>
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Save Modal */}
      {showModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1050 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0" style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)', borderRadius: 'var(--radius-lg)' }}>
              <div className="modal-header border-0 pb-0 justify-content-between">
                <h5 className="modal-title fw-bold">{isEditing ? 'تعديل المعاملة' : 'إضافة معاملة جديدة'}</h5>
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
                    <label className="form-label small text-muted fw-bold text-uppercase">العنوان (الوصف)</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="مثال: فاتورة الهاتف، أجرة تاكسي"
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
                        {tab === 'expenses' 
                          ? dailyExpenseCategories.map(c => <option key={c} value={c}>{c}</option>)
                          : incomeCategories.map(c => <option key={c} value={c}>{c}</option>)
                        }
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
                    <label className="form-label small text-muted fw-bold text-uppercase">مين دفع أو استلم الفلوس؟</label>
                    <div className="d-flex gap-2">
                      <button
                        type="button"
                        className={`btn flex-fill py-2 d-flex align-items-center justify-content-center gap-2 ${addedBy === 'أنا' ? 'btn-gradient text-white border-0' : 'btn-outline-secondary text-secondary'}`}
                        onClick={() => setAddedBy('أنا')}
                        style={{ transition: 'all 0.2s ease' }}
                      >
                        <i className="bi bi-person-fill"></i>
                        <span>أنا</span>
                      </button>
                      <button
                        type="button"
                        className={`btn flex-fill py-2 d-flex align-items-center justify-content-center gap-2 ${addedBy === 'أخوي' ? 'btn-gradient text-white border-0' : 'btn-outline-secondary text-secondary'}`}
                        onClick={() => setAddedBy('أخوي')}
                        style={{ transition: 'all 0.2s ease' }}
                      >
                        <i className="bi bi-people-fill"></i>
                        <span>أخوي</span>
                      </button>
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label small text-muted fw-bold text-uppercase">ملاحظات (اختياري)</label>
                    <textarea 
                      className="form-control" 
                      rows="3" 
                      placeholder="أي تفاصيل إضافية..."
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

      {/* Voice Assistant Modal */}
      {showVoiceModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.7)', zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content voice-modal-glass text-white" style={{ borderRadius: 'var(--radius-lg)' }}>
              <div className="modal-header border-0 pb-0 justify-content-between">
                <h5 className="modal-title fw-bold text-white">المساعد الصوتي الذكي 🎙️</h5>
                <button type="button" className="btn-close btn-close-white ms-0" onClick={() => { handleStopVoiceRecord(); setShowVoiceModal(false); }}></button>
              </div>
              
              <div className="modal-body text-center py-4">
                {voiceError && (
                  <div className="alert alert-danger py-2 px-3 small border-0 text-center rounded-3 mb-3">
                    <i className="bi bi-exclamation-triangle-fill me-2"></i>
                    {voiceError}
                  </div>
                )}

                {/* Pulsing microphone waves */}
                <div className="d-flex justify-content-center align-items-center my-4 position-relative" style={{ height: '140px' }}>
                  {voiceRecording && (
                    <>
                      <div className="voice-pulse-wave voice-pulse-wave-1"></div>
                      <div className="voice-pulse-wave voice-pulse-wave-2"></div>
                      <div className="voice-pulse-wave voice-pulse-wave-3"></div>
                    </>
                  )}
                  <div 
                    className="voice-record-pulse-circle" 
                    onClick={voiceRecording ? handleStopVoiceRecord : handleStartVoiceRecord}
                  >
                    <i className={`bi ${voiceRecording ? 'bi-mic-fill' : 'bi-mic-mute-fill'}`}></i>
                  </div>
                </div>

                <div className="mb-4">
                  <h6 className="fw-bold mb-1">{voiceRecording ? 'جاري الاستماع... تحدث الآن' : 'اضغط الميكروفون للبدء'}</h6>
                  <p className="text-muted small">قل شيئاً مثل: "صرفت خمسين مواصلات بواسطة أخوي" أو "دخل راتب ألفين"</p>
                </div>

                {/* Speech Transcript Output */}
                {speechTranscript && (
                  <div className="p-3 mb-3 text-center rounded-3" style={{ backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
                    <span className="text-muted small d-block mb-1">ما سمعته:</span>
                    <h6 className="fw-bold mb-0 text-info">"{speechTranscript}"</h6>
                  </div>
                )}

                {/* Parsed Output Preview */}
                {parsedVoiceData && (
                  <div className="voice-preview-card text-start" style={{ direction: 'rtl' }}>
                    <h6 className="fw-bold text-white mb-3 pb-2 border-bottom border-secondary border-opacity-35 text-center">البيانات المستخرجة</h6>
                    
                    <div className="d-flex flex-column gap-2">
                      <div className="d-flex justify-content-between align-items-center">
                        <span className="text-muted small">نوع المعاملة:</span>
                        <span className={`voice-preview-badge ${parsedVoiceData.type === 'expenses' ? 'bg-danger bg-opacity-25 text-danger' : 'bg-success bg-opacity-25 text-success'}`}>
                          {parsedVoiceData.type === 'expenses' ? 'مصروف 🔴' : 'دخل وارد 🟢'}
                        </span>
                      </div>

                      <div className="d-flex justify-content-between align-items-center">
                        <span className="text-muted small">العنوان (الوصف):</span>
                        <span className="fw-bold text-white">{parsedVoiceData.title}</span>
                      </div>

                      <div className="d-flex justify-content-between align-items-center">
                        <span className="text-muted small">المبلغ:</span>
                        <span className="fw-extrabold text-white">{fmt(parsedVoiceData.amount)}</span>
                      </div>

                      <div className="d-flex justify-content-between align-items-center">
                        <span className="text-muted small">التصنيف:</span>
                        <span className="badge bg-secondary bg-opacity-30 text-white">{parsedVoiceData.category || 'غير محدد'}</span>
                      </div>

                      <div className="d-flex justify-content-between align-items-center">
                        <span className="text-muted small">بواسطة:</span>
                        <span className="badge bg-info bg-opacity-20 text-info">{parsedVoiceData.added_by}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="modal-footer border-0 pt-0 justify-content-center gap-2">
                <button 
                  type="button" 
                  className="btn btn-secondary px-3" 
                  onClick={() => { handleStopVoiceRecord(); setShowVoiceModal(false); }}
                >
                  إلغاء
                </button>
                {parsedVoiceData && (
                  <button 
                    type="button" 
                    className="btn btn-gradient px-4" 
                    onClick={handleConfirmVoiceSave}
                  >
                    تأكيد وحفظ المعاملة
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
