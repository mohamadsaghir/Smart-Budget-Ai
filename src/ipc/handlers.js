/**
 * Electron IPC Handlers for database access, AI connection, and backup features
 */
const { ipcMain, dialog } = require('electron');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const { getDb, initDatabase } = require('../db/database');
const { getFinancialSummary, getExpensesByCategory, getMonthlyTrends, getDailySpendingTrend, getSavingsMilestones } = require('../services/analyticsService');
const { getAISuggestions } = require('../services/aiService');

function registerIpcHandlers() {
  const db = getDb();

  // ==========================================
  // 1. AUTHENTICATION HANDLERS
  // ==========================================
  
  ipcMain.handle('auth:register', async (event, { username, password }) => {
    try {
      const passwordHash = bcrypt.hashSync(password, 10);
      const insertUser = db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)');
      const result = insertUser.run(username, passwordHash);
      const userId = result.lastInsertRowid;

      // Seed default settings for the new user
      db.prepare('INSERT OR IGNORE INTO settings (user_id, currency, theme, pin_enabled, openai_key) VALUES (?, ?, ?, ?, ?)')
        .run(userId, 'USD', 'dark', 0, '');

      return { success: true, userId, username };
    } catch (err) {
      console.error('Registration failed:', err);
      if (err.message.includes('UNIQUE constraint failed')) {
        return { success: false, error: 'Username already exists.' };
      }
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('auth:login', async (event, { username, password }) => {
    try {
      const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
      if (!user) {
        return { success: false, error: 'Invalid username or password.' };
      }

      const passMatches = bcrypt.compareSync(password, user.password_hash);
      if (!passMatches) {
        return { success: false, error: 'Invalid username or password.' };
      }

      // Check settings to see if PIN is enabled
      const settings = db.prepare('SELECT pin_enabled FROM settings WHERE user_id = ?').get(user.id);
      const pinRequired = settings ? settings.pin_enabled === 1 : false;

      return { 
        success: true, 
        userId: user.id, 
        username: user.username,
        pinRequired
      };
    } catch (err) {
      console.error('Login error:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('auth:verifyPin', async (event, { userId, pin }) => {
    try {
      const user = db.prepare('SELECT pin_hash FROM users WHERE id = ?').get(userId);
      if (!user || !user.pin_hash) {
        return { success: false, error: 'PIN not configured.' };
      }

      const matches = bcrypt.compareSync(pin, user.pin_hash);
      return { success: matches };
    } catch (err) {
      console.error('PIN verification error:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('auth:setPin', async (event, { userId, pin, enabled }) => {
    try {
      const pinHash = enabled ? bcrypt.hashSync(pin, 10) : null;
      db.prepare('UPDATE users SET pin_hash = ? WHERE id = ?').run(pinHash, userId);
      db.prepare('UPDATE settings SET pin_enabled = ? WHERE user_id = ?').run(enabled ? 1 : 0, userId);
      return { success: true };
    } catch (err) {
      console.error('PIN save error:', err);
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // 2. INCOME HANDLERS
  // ==========================================

  ipcMain.handle('db:getIncomes', async (event, { userId, filters }) => {
    try {
      let query = 'SELECT * FROM incomes WHERE user_id = ?';
      const params = [userId];

      if (filters?.month) {
        query += ' AND date LIKE ?';
        params.push(`${filters.month}%`);
      }
      query += ' ORDER BY date DESC, id DESC';

      const incomes = db.prepare(query).all(...params);
      return { success: true, incomes };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('db:addIncome', async (event, { userId, data }) => {
    try {
      const stmt = db.prepare('INSERT INTO incomes (user_id, title, amount, category, date, notes, added_by) VALUES (?, ?, ?, ?, ?, ?, ?)');
      const res = stmt.run(userId, data.title, parseFloat(data.amount), data.category, data.date, data.notes || '', data.added_by || 'أنا');
      return { success: true, incomeId: res.lastInsertRowid };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('db:editIncome', async (event, { id, data }) => {
    try {
      const stmt = db.prepare('UPDATE incomes SET title = ?, amount = ?, category = ?, date = ?, notes = ?, added_by = ? WHERE id = ?');
      stmt.run(data.title, parseFloat(data.amount), data.category, data.date, data.notes || '', data.added_by || 'أنا', id);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('db:deleteIncome', async (event, { id }) => {
    try {
      db.prepare('DELETE FROM incomes WHERE id = ?').run(id);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // 3. EXPENSE HANDLERS & BUDGET COMPLIANCE
  // ==========================================

  ipcMain.handle('db:getExpenses', async (event, { userId, filters }) => {
    try {
      let query = 'SELECT * FROM expenses WHERE user_id = ?';
      const params = [userId];

      if (filters?.month) {
        query += ' AND date LIKE ?';
        params.push(`${filters.month}%`);
      }
      query += ' ORDER BY date DESC, id DESC';

      const expenses = db.prepare(query).all(...params);
      return { success: true, expenses };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // Check category budget and log auto-notifications if exceeded
  function verifyBudgetLimit(userId, category, date, additionalAmount) {
    try {
      const month = date.substring(0, 7); // YYYY-MM
      // Get budget
      const budget = db.prepare('SELECT limit_amount FROM budgets WHERE user_id = ? AND category = ? AND month = ?').get(userId, category, month);
      if (!budget) return;

      // Get current spent sum
      const spentRow = db.prepare('SELECT SUM(amount) as total FROM expenses WHERE user_id = ? AND category = ? AND date LIKE ?').get(userId, category, `${month}%`);
      const currentSpent = spentRow.total || 0;
      const newSpent = currentSpent + additionalAmount;

      if (newSpent > budget.limit_amount) {
        const excess = (newSpent - budget.limit_amount).toFixed(2);
        const msg = `Budget exceeded! You spent ${newSpent.toFixed(2)} on ${category} this month, which exceeds your limit of ${budget.limit_amount.toFixed(2)} by ${excess}.`;
        
        // Check if we already triggered an alert for this limit to avoid duplicate notifications
        const duplicateCheck = db.prepare('SELECT id FROM notifications WHERE user_id = ? AND type = "budget_exceeded" AND message LIKE ?').get(userId, `%spent%on ${category} this month%`);
        
        if (!duplicateCheck) {
          db.prepare('INSERT INTO notifications (user_id, type, message, is_read) VALUES (?, ?, ?, 0)')
            .run(userId, 'budget_exceeded', msg);
        }
      }
    } catch (err) {
      console.error('Failed budget check:', err);
    }
  }

  // Check total monthly budget and log auto-notifications if exceeded
  function verifyTotalBudgetLimit(userId, date) {
    try {
      const month = date.substring(0, 7); // YYYY-MM
      // Get the Total budget limit
      const totalBudget = db.prepare('SELECT limit_amount FROM budgets WHERE user_id = ? AND category = "Total" AND month = ?').get(userId, month);
      if (!totalBudget) return;

      // Get current total spent (both daily and fixed)
      const spentRow = db.prepare('SELECT SUM(amount) as total FROM expenses WHERE user_id = ? AND date LIKE ?').get(userId, `${month}%`);
      const totalSpent = spentRow.total || 0;

      if (totalSpent > totalBudget.limit_amount) {
        const excess = (totalSpent - totalBudget.limit_amount).toFixed(2);
        const msg = `تنبيه: لقد تجاوزت ميزانيتك الشهرية الإجمالية! إجمالي مصاريفك هذا الشهر هو ${totalSpent.toFixed(2)}، وهو ما يتجاوز الحد المسموح به (${totalBudget.limit_amount.toFixed(2)}) بمقدار ${excess}.`;
        
        // Check for duplicate notifications
        const duplicateCheck = db.prepare('SELECT id FROM notifications WHERE user_id = ? AND type = "total_budget_exceeded" AND message LIKE ?').get(userId, `%إجمالي مصاريفك هذا الشهر%`);
        
        if (!duplicateCheck) {
          db.prepare('INSERT INTO notifications (user_id, type, message, is_read) VALUES (?, ?, ?, 0)')
            .run(userId, 'total_budget_exceeded', msg);
        }
      }
    } catch (err) {
      console.error('Failed total budget check:', err);
    }
  }

  ipcMain.handle('db:addExpense', async (event, { userId, data }) => {
    try {
      const amount = parseFloat(data.amount);
      const stmt = db.prepare('INSERT INTO expenses (user_id, title, amount, category, date, notes, added_by) VALUES (?, ?, ?, ?, ?, ?, ?)');
      const res = stmt.run(userId, data.title, amount, data.category, data.date, data.notes || '', data.added_by || 'أنا');
      
      // Perform automated budget audits
      verifyBudgetLimit(userId, data.category, data.date, amount);
      verifyTotalBudgetLimit(userId, data.date);
      
      return { success: true, expenseId: res.lastInsertRowid };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('db:editExpense', async (event, { id, data }) => {
    try {
      const amount = parseFloat(data.amount);
      
      // Retrieve old details to adjust check
      const oldExpense = db.prepare('SELECT user_id, amount, category, date FROM expenses WHERE id = ?').get(id);
      
      const stmt = db.prepare('UPDATE expenses SET title = ?, amount = ?, category = ?, date = ?, notes = ?, added_by = ? WHERE id = ?');
      stmt.run(data.title, amount, data.category, data.date, data.notes || '', data.added_by || 'أنا', id);

      if (oldExpense) {
        // Run audits on modified category & total
        verifyBudgetLimit(oldExpense.user_id, data.category, data.date, 0);
        verifyTotalBudgetLimit(oldExpense.user_id, data.date);
      }

      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('db:deleteExpense', async (event, { id }) => {
    try {
      db.prepare('DELETE FROM expenses WHERE id = ?').run(id);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // 4. SAVINGS GOALS HANDLERS
  // ==========================================

  ipcMain.handle('db:getSavings', async (event, { userId }) => {
    try {
      const savings = db.prepare('SELECT * FROM savings_goals WHERE user_id = ? ORDER BY deadline ASC').all(userId);
      return { success: true, savings };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('db:addSaving', async (event, { userId, data }) => {
    try {
      const stmt = db.prepare('INSERT INTO savings_goals (user_id, goal_name, target_amount, saved_amount, deadline) VALUES (?, ?, ?, ?, ?)');
      const res = stmt.run(userId, data.goal_name, parseFloat(data.target_amount), parseFloat(data.saved_amount || 0), data.deadline);
      return { success: true, goalId: res.lastInsertRowid };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('db:updateSavingAmount', async (event, { id, amount }) => {
    try {
      const newSavedAmount = parseFloat(amount);
      const goal = db.prepare('SELECT user_id, goal_name, target_amount FROM savings_goals WHERE id = ?').get(id);
      
      db.prepare('UPDATE savings_goals SET saved_amount = ? WHERE id = ?').run(newSavedAmount, id);

      if (goal && newSavedAmount >= goal.target_amount) {
        const msg = `Congratulations! You met your savings goal for "${goal.goal_name}" by saving ${newSavedAmount.toFixed(2)} out of ${goal.target_amount.toFixed(2)}!`;
        db.prepare('INSERT INTO notifications (user_id, type, message) VALUES (?, ?, ?)')
          .run(goal.user_id, 'goal_reminder', msg);
      }

      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('db:deleteSaving', async (event, { id }) => {
    try {
      db.prepare('DELETE FROM savings_goals WHERE id = ?').run(id);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // 5. DEBT MANAGEMENT HANDLERS
  // ==========================================

  ipcMain.handle('db:getDebts', async (event, { userId }) => {
    try {
      const debts = db.prepare('SELECT * FROM debts WHERE user_id = ? ORDER BY due_date ASC').all(userId);
      return { success: true, debts };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('db:addDebt', async (event, { userId, data }) => {
    try {
      const stmt = db.prepare('INSERT INTO debts (user_id, person_name, amount, due_date, type, status) VALUES (?, ?, ?, ?, ?, ?)');
      const res = stmt.run(userId, data.person_name, parseFloat(data.amount), data.due_date, data.type, 'unpaid');
      
      // Auto-notification for due date alert setup
      const msg = `Debt alert: You have an unpaid debt of ${parseFloat(data.amount).toFixed(2)} to/from ${data.person_name} due on ${data.due_date}.`;
      db.prepare('INSERT INTO notifications (user_id, type, message) VALUES (?, ?, ?)')
        .run(userId, 'debt_due', msg);

      return { success: true, debtId: res.lastInsertRowid };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('db:markDebtPaid', async (event, { id }) => {
    try {
      db.prepare("UPDATE debts SET status = 'paid' WHERE id = ?").run(id);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('db:deleteDebt', async (event, { id }) => {
    try {
      db.prepare('DELETE FROM debts WHERE id = ?').run(id);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // 6. BUDGET PLANNER HANDLERS
  // ==========================================

  ipcMain.handle('db:getBudgets', async (event, { userId, month }) => {
    try {
      const budgets = db.prepare('SELECT * FROM budgets WHERE user_id = ? AND month = ?').all(userId, month);
      return { success: true, budgets };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('db:setBudget', async (event, { userId, category, limit, month }) => {
    try {
      const limitVal = parseFloat(limit);
      db.prepare(`
        INSERT INTO budgets (user_id, category, limit_amount, month) 
        VALUES (?, ?, ?, ?)
        ON CONFLICT(user_id, category, month) DO UPDATE SET limit_amount = excluded.limit_amount
      `).run(userId, category, limitVal, month);

      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // 7. NOTIFICATIONS HANDLERS
  // ==========================================

  ipcMain.handle('db:getNotifications', async (event, { userId }) => {
    try {
      const notifications = db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50').all(userId);
      return { success: true, notifications };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('db:markNotificationRead', async (event, { id }) => {
    try {
      db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(id);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // 8. SETTINGS HANDLERS
  // ==========================================

  ipcMain.handle('db:getSettings', async (event, { userId }) => {
    try {
      let settings = db.prepare('SELECT * FROM settings WHERE user_id = ?').get(userId);
      if (!settings) {
        db.prepare('INSERT INTO settings (user_id, currency, theme, pin_enabled, openai_key) VALUES (?, ?, ?, ?, ?)')
          .run(userId, 'USD', 'dark', 0, '');
        settings = db.prepare('SELECT * FROM settings WHERE user_id = ?').get(userId);
      }
      return { success: true, settings };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('db:updateSettings', async (event, { userId, settings }) => {
    try {
      const current = db.prepare('SELECT * FROM settings WHERE user_id = ?').get(userId);
      const merged = { ...current, ...settings };
      
      db.prepare(`
        INSERT INTO settings (user_id, currency, theme, pin_enabled, openai_key)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
          currency = excluded.currency,
          theme = excluded.theme,
          pin_enabled = excluded.pin_enabled,
          openai_key = excluded.openai_key
      `).run(userId, merged.currency, merged.theme, merged.pin_enabled, merged.openai_key);

      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // 9. ANALYTICS API BRIDGE
  // ==========================================

  ipcMain.handle('analytics:getSummary', async (event, { userId, month }) => {
    try {
      const summary = getFinancialSummary(userId, month);
      return { success: true, summary };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('analytics:getCategorySplit', async (event, { userId, month }) => {
    try {
      const categories = getExpensesByCategory(userId, month);
      return { success: true, categories };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('analytics:getMonthlyTrends', async (event, { userId }) => {
    try {
      const trends = getMonthlyTrends(userId);
      return { success: true, trends };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('analytics:getDailyTrend', async (event, { userId, month }) => {
    try {
      const daily = getDailySpendingTrend(userId, month);
      return { success: true, daily };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('analytics:getMilestones', async (event, { userId }) => {
    try {
      const milestones = getSavingsMilestones(userId);
      return { success: true, milestones };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // 10. AI FINANCIAL ASSISTANT ROUTING
  // ==========================================

  ipcMain.handle('ai:ask', async (event, { userId, prompt }) => {
    try {
      const responseText = await getAISuggestions(userId, prompt);
      return { success: true, answer: responseText };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // 11. DATA BACKUP & DATABASE UTILITIES
  // ==========================================

  ipcMain.handle('system:exportBackup', async (event, { userId }) => {
    try {
      // Fetch all user records
      const incomes = db.prepare('SELECT * FROM incomes WHERE user_id = ?').all(userId);
      const expenses = db.prepare('SELECT * FROM expenses WHERE user_id = ?').all(userId);
      const savings_goals = db.prepare('SELECT * FROM savings_goals WHERE user_id = ?').all(userId);
      const debts = db.prepare('SELECT * FROM debts WHERE user_id = ?').all(userId);
      const budgets = db.prepare('SELECT * FROM budgets WHERE user_id = ?').all(userId);
      const settings = db.prepare('SELECT * FROM settings WHERE user_id = ?').get(userId);
      const notifications = db.prepare('SELECT * FROM notifications WHERE user_id = ?').all(userId);

      const backupObject = {
        app: 'Smart Budget AI Desktop',
        version: '1.0.0',
        exportedAt: new Date().toISOString(),
        userId,
        data: {
          incomes,
          expenses,
          savings_goals,
          debts,
          budgets,
          settings,
          notifications
        }
      };

      const { filePath, canceled } = await dialog.showSaveDialog({
        title: 'Export Backup File',
        defaultPath: `smart-budget-backup-${userId}-${new Date().toISOString().substring(0, 10)}.json`,
        filters: [{ name: 'JSON Files', extensions: ['json'] }]
      });

      if (canceled || !filePath) {
        return { success: false, error: 'Export canceled by user.' };
      }

      fs.writeFileSync(filePath, JSON.stringify(backupObject, null, 2), 'utf-8');
      return { success: true, filePath };

    } catch (err) {
      console.error('Backup export failed:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('system:importBackup', async (event, { userId }) => {
    try {
      const { filePaths, canceled } = await dialog.showOpenDialog({
        title: 'Select Backup JSON File',
        filters: [{ name: 'JSON Files', extensions: ['json'] }],
        properties: ['openFile']
      });

      if (canceled || filePaths.length === 0) {
        return { success: false, error: 'Import canceled by user.' };
      }

      const rawJson = fs.readFileSync(filePaths[0], 'utf-8');
      const backup = JSON.parse(rawJson);

      if (backup.app !== 'Smart Budget AI Desktop') {
        return { success: false, error: 'Invalid backup file format.' };
      }

      const { incomes, expenses, savings_goals, debts, budgets, settings, notifications } = backup.data;

      // Execute import as a single transactional update for safety
      const performImport = db.transaction(() => {
        // Clear existing data
        db.prepare('DELETE FROM incomes WHERE user_id = ?').run(userId);
        db.prepare('DELETE FROM expenses WHERE user_id = ?').run(userId);
        db.prepare('DELETE FROM savings_goals WHERE user_id = ?').run(userId);
        db.prepare('DELETE FROM debts WHERE user_id = ?').run(userId);
        db.prepare('DELETE FROM budgets WHERE user_id = ?').run(userId);
        db.prepare('DELETE FROM notifications WHERE user_id = ?').run(userId);

        // Import incomes
        if (Array.isArray(incomes)) {
          const stmt = db.prepare('INSERT INTO incomes (user_id, title, amount, category, date, notes, added_by) VALUES (?, ?, ?, ?, ?, ?, ?)');
          for (const item of incomes) {
            stmt.run(userId, item.title, item.amount, item.category, item.date, item.notes || '', item.added_by || 'أنا');
          }
        }

        // Import expenses
        if (Array.isArray(expenses)) {
          const stmt = db.prepare('INSERT INTO expenses (user_id, title, amount, category, date, notes, added_by) VALUES (?, ?, ?, ?, ?, ?, ?)');
          for (const item of expenses) {
            stmt.run(userId, item.title, item.amount, item.category, item.date, item.notes || '', item.added_by || 'أنا');
          }
        }

        // Import savings goals
        if (Array.isArray(savings_goals)) {
          const stmt = db.prepare('INSERT INTO savings_goals (user_id, goal_name, target_amount, saved_amount, deadline) VALUES (?, ?, ?, ?, ?)');
          for (const item of savings_goals) {
            stmt.run(userId, item.goal_name, item.target_amount, item.saved_amount || 0, item.deadline);
          }
        }

        // Import debts
        if (Array.isArray(debts)) {
          const stmt = db.prepare('INSERT INTO debts (user_id, person_name, amount, due_date, type, status) VALUES (?, ?, ?, ?, ?, ?)');
          for (const item of debts) {
            stmt.run(userId, item.person_name, item.amount, item.due_date, item.type, item.status || 'unpaid');
          }
        }

        // Import budgets
        if (Array.isArray(budgets)) {
          const stmt = db.prepare('INSERT INTO budgets (user_id, category, limit_amount, month) VALUES (?, ?, ?, ?)');
          for (const item of budgets) {
            stmt.run(userId, item.category, item.limit_amount, item.month);
          }
        }

        // Import notifications
        if (Array.isArray(notifications)) {
          const stmt = db.prepare('INSERT INTO notifications (user_id, type, message, is_read, created_at) VALUES (?, ?, ?, ?, ?)');
          for (const item of notifications) {
            stmt.run(userId, item.type, item.message, item.is_read || 0, item.created_at);
          }
        }

        // Import settings
        if (settings) {
          db.prepare(`
            INSERT INTO settings (user_id, currency, theme, pin_enabled, openai_key)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
              currency = excluded.currency,
              theme = excluded.theme,
              pin_enabled = excluded.pin_enabled,
              openai_key = excluded.openai_key
          `).run(userId, settings.currency || 'USD', settings.theme || 'dark', settings.pin_enabled || 0, settings.openai_key || '');
        }
      });

      performImport();
      return { success: true };

    } catch (err) {
      console.error('Backup import failed:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('system:resetDatabase', async (event, { userId }) => {
    try {
      const clearAll = db.transaction(() => {
        db.prepare('DELETE FROM incomes WHERE user_id = ?').run(userId);
        db.prepare('DELETE FROM expenses WHERE user_id = ?').run(userId);
        db.prepare('DELETE FROM savings_goals WHERE user_id = ?').run(userId);
        db.prepare('DELETE FROM debts WHERE user_id = ?').run(userId);
        db.prepare('DELETE FROM budgets WHERE user_id = ?').run(userId);
        db.prepare('DELETE FROM notifications WHERE user_id = ?').run(userId);
        db.prepare('DELETE FROM settings WHERE user_id = ?').run(userId);
        // Clean out PIN hash in users table
        db.prepare('UPDATE users SET pin_hash = NULL WHERE id = ?').run(userId);
        
        // Seed default empty settings again
        db.prepare('INSERT INTO settings (user_id, currency, theme, pin_enabled, openai_key) VALUES (?, ?, ?, ?, ?)')
          .run(userId, 'USD', 'dark', 0, '');
      });

      clearAll();
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });
}

module.exports = {
  registerIpcHandlers
};
