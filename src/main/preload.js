/**
 * Electron Preload script mapping IPC renderer invocations to window.api
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Authentication Channels
  register: (username, password) => ipcRenderer.invoke('auth:register', { username, password }),
  login: (username, password) => ipcRenderer.invoke('auth:login', { username, password }),
  verifyPin: (userId, pin) => ipcRenderer.invoke('auth:verifyPin', { userId, pin }),
  setPin: (userId, pin, enabled) => ipcRenderer.invoke('auth:setPin', { userId, pin, enabled }),

  // Income Channels
  getIncomes: (userId, filters) => ipcRenderer.invoke('db:getIncomes', { userId, filters }),
  addIncome: (userId, data) => ipcRenderer.invoke('db:addIncome', { userId, data }),
  editIncome: (id, data) => ipcRenderer.invoke('db:editIncome', { id, data }),
  deleteIncome: (id) => ipcRenderer.invoke('db:deleteIncome', { id }),

  // Expense Channels
  getExpenses: (userId, filters) => ipcRenderer.invoke('db:getExpenses', { userId, filters }),
  addExpense: (userId, data) => ipcRenderer.invoke('db:addExpense', { userId, data }),
  editExpense: (id, data) => ipcRenderer.invoke('db:editExpense', { id, data }),
  deleteExpense: (id) => ipcRenderer.invoke('db:deleteExpense', { id }),

  // Savings Goals Channels
  getSavings: (userId) => ipcRenderer.invoke('db:getSavings', { userId }),
  addSaving: (userId, data) => ipcRenderer.invoke('db:addSaving', { userId, data }),
  updateSavingAmount: (id, amount) => ipcRenderer.invoke('db:updateSavingAmount', { id, amount }),
  deleteSaving: (id) => ipcRenderer.invoke('db:deleteSaving', { id }),

  // Debt Tracker Channels
  getDebts: (userId) => ipcRenderer.invoke('db:getDebts', { userId }),
  addDebt: (userId, data) => ipcRenderer.invoke('db:addDebt', { userId, data }),
  markDebtPaid: (id) => ipcRenderer.invoke('db:markDebtPaid', { id }),
  deleteDebt: (id) => ipcRenderer.invoke('db:deleteDebt', { id }),

  // Budgeting Channels
  getBudgets: (userId, month) => ipcRenderer.invoke('db:getBudgets', { userId, month }),
  setBudget: (userId, category, limit, month) => ipcRenderer.invoke('db:setBudget', { userId, category, limit, month }),

  // Notification Channels
  getNotifications: (userId) => ipcRenderer.invoke('db:getNotifications', { userId }),
  markNotificationRead: (id) => ipcRenderer.invoke('db:markNotificationRead', { id }),

  // User Settings Channels
  getSettings: (userId) => ipcRenderer.invoke('db:getSettings', { userId }),
  updateSettings: (userId, settings) => ipcRenderer.invoke('db:updateSettings', { userId, settings }),

  // Analytics Computation Channels
  getSummary: (userId, month) => ipcRenderer.invoke('analytics:getSummary', { userId, month }),
  getCategorySplit: (userId, month) => ipcRenderer.invoke('analytics:getCategorySplit', { userId, month }),
  getMonthlyTrends: (userId) => ipcRenderer.invoke('analytics:getMonthlyTrends', { userId }),
  getDailyTrend: (userId, month) => ipcRenderer.invoke('analytics:getDailyTrend', { userId, month }),
  getMilestones: (userId) => ipcRenderer.invoke('analytics:getMilestones', { userId }),

  // AI Assistant Channels
  askAI: (userId, prompt) => ipcRenderer.invoke('ai:ask', { userId, prompt }),

  // Backup & Import/Export Channels
  exportBackup: (userId) => ipcRenderer.invoke('system:exportBackup', { userId }),
  importBackup: (userId) => ipcRenderer.invoke('system:importBackup', { userId }),
  resetDatabase: (userId) => ipcRenderer.invoke('system:resetDatabase', { userId })
});
