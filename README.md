# Smart-Budget-Ai

تطبيق مكتبي متكامل لإدارة الميزانية الشخصية والعائلية، مبني بـ Electron + React + SQLite.

## ✨ الميزات

- 📊 **لوحة تحكم رئيسية** — إجمالي الواردات، المصاريف اليومية، المصاريف الثابتة، والمدخرات
- 💸 **المعاملات اليومية** — تتبع الدخل والمصاريف مع دعم "أنا / أخوي"
- 🏠 **المصاريف الثابتة** — إيجار، كهرباء، إنترنت مع تحديد ميزانية شهرية
- 🐷 **تتبع الادخار** — أهداف الادخار مع شريط تقدم
- 📒 **إدارة الديون** — تتبع من أقرضت ومن اقترضت منه مع تنبيه المتأخرين
- 🤖 **مساعد صوتي بالذكاء الاصطناعي** — أضف معاملاتك بالصوت باللهجة العربية
- 📈 **تحليل ونصائح** — رسوم بيانية ونصائح مالية مخصصة

## 🛠 التقنيات المستخدمة

- **Electron** — تطبيق مكتبي
- **React + Vite** — واجهة المستخدم
- **Redux Toolkit** — إدارة الحالة
- **sql.js (SQLite WASM)** — قاعدة البيانات محلياً
- **Bootstrap 5 + Bootstrap Icons** — التصميم
- **OpenAI API** — المساعد الصوتي الذكي (اختياري)
- **Web Speech API** — التعرف على الصوت

## 🚀 تشغيل المشروع

```bash
# تثبيت المكتبات
npm install

# تشغيل في وضع التطوير
npm run dev

# بناء للإنتاج
npm run build

# تشغيل Electron
npm start
```

## 📁 هيكل المشروع

```
src/
├── main/          # Electron Main Process
│   └── main.js
├── ipc/           # IPC Handlers (Database bridge)
│   └── handlers.js
├── db/            # Database Schema & Migrations
│   └── schema.js
└── renderer/      # React Frontend
    ├── App.jsx
    ├── pages/
    │   ├── Home.jsx
    │   ├── DailyTransactions.jsx
    │   ├── FixedExpenses.jsx
    │   ├── SavingsTracker.jsx
    │   ├── Debts.jsx
    │   ├── AnalysisAdvice.jsx
    │   └── Settings.jsx
    └── components/
        ├── Sidebar.jsx
        └── BottomNavbar.jsx
```

---
Made with ❤️ by @mohamadsaghir
