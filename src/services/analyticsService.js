/**
 * Financial Analytics Calculations
 */
const { getDb } = require('../db/database');

/**
 * Calculates a standard personal finance health score (0-100)
 */
function calculateHealthScore(income, expenses, unpaidDebt, totalSaved) {
  // If no transactions are present, provide a baseline score of 50
  if (income === 0 && expenses === 0) return 50;
  if (income === 0 && expenses > 0) return 10; // Critical condition

  let score = 0;

  // 1. Savings Rate (Max 30 points)
  // Ideal savings rate is 20%+ of income
  const savingsRate = (totalSaved / income) * 100;
  if (savingsRate >= 20) {
    score += 30;
  } else if (savingsRate > 0) {
    score += (savingsRate / 20) * 30;
  }

  // 2. Spending Rate (Max 40 points)
  // Ideal spending rate is <= 50% of income (needs vs wants split)
  const spendingRate = (expenses / income) * 100;
  if (spendingRate <= 50) {
    score += 40;
  } else if (spendingRate < 100) {
    score += ((100 - spendingRate) / 50) * 40;
  }

  // 3. Debt Burden (Max 30 points)
  // Total debt should ideally be <= 15% of annual/monthly income
  const debtRate = (unpaidDebt / income) * 100;
  if (debtRate <= 15) {
    score += 30;
  } else if (debtRate < 100) {
    score += ((100 - debtRate) / 85) * 30;
  }

  return Math.min(100, Math.max(0, Math.round(score)));
}

/**
 * Retrieve comprehensive financial indicators for a given user & month
 */
function getFinancialSummary(userId, month) {
  const db = getDb();
  
  // Total Income for month
  const incomeVal = db.prepare(`
    SELECT SUM(amount) as total FROM incomes 
    WHERE user_id = ? AND date LIKE ?
  `).get(userId, `${month}%`);
  const totalIncome = incomeVal.total || 0;

  // Total Expenses for month
  const expenseVal = db.prepare(`
    SELECT SUM(amount) as total FROM expenses 
    WHERE user_id = ? AND date LIKE ?
  `).get(userId, `${month}%`);
  const totalExpenses = expenseVal.total || 0;

  // Total Savings (cumulative amount saved across all goals)
  const savingsVal = db.prepare(`
    SELECT SUM(saved_amount) as total FROM savings_goals 
    WHERE user_id = ?
  `).get(userId);
  const totalSavings = savingsVal.total || 0;

  // Total Debts (unpaid status)
  const debtVal = db.prepare(`
    SELECT 
      SUM(CASE WHEN type = 'borrow' THEN amount ELSE 0 END) as total_borrowed,
      SUM(CASE WHEN type = 'lend' THEN amount ELSE 0 END) as total_lent
    FROM debts
    WHERE user_id = ? AND status = 'unpaid'
  `).get(userId);
  const totalBorrowed = debtVal.total_borrowed || 0;
  const totalLent = debtVal.total_lent || 0;

  const remainingBalance = totalIncome - totalExpenses;
  const healthScore = calculateHealthScore(totalIncome, totalExpenses, totalBorrowed, totalSavings);

  return {
    totalIncome,
    totalExpenses,
    totalSavings,
    remainingBalance,
    totalBorrowed,
    totalLent,
    healthScore
  };
}

/**
 * Group expenses by category
 */
function getExpensesByCategory(userId, month) {
  const db = getDb();
  return db.prepare(`
    SELECT category, SUM(amount) as amount 
    FROM expenses 
    WHERE user_id = ? AND date LIKE ?
    GROUP BY category
    ORDER BY amount DESC
  `).all(userId, `${month}%`);
}

/**
 * Monthly trends (Income vs Expenses for the last 6 months)
 */
function getMonthlyTrends(userId) {
  const db = getDb();
  
  // Query all dates to construct a list of unique months in past transactions
  const dates = db.prepare(`
    SELECT DISTINCT SUBSTR(date, 1, 7) as month FROM (
      SELECT date FROM incomes WHERE user_id = ?
      UNION
      SELECT date FROM expenses WHERE user_id = ?
    ) ORDER BY month DESC LIMIT 6
  `).all(userId, userId);

  // If no transactions exist, default to current month
  if (dates.length === 0) {
    const currentMonth = new Date().toISOString().substring(0, 7);
    dates.push({ month: currentMonth });
  }

  // Reverse to chronological order (oldest to newest)
  dates.reverse();

  return dates.map(({ month }) => {
    const incomeVal = db.prepare(`
      SELECT SUM(amount) as total FROM incomes 
      WHERE user_id = ? AND date LIKE ?
    `).get(userId, `${month}%`);

    const expenseVal = db.prepare(`
      SELECT SUM(amount) as total FROM expenses 
      WHERE user_id = ? AND date LIKE ?
    `).get(userId, `${month}%`);

    return {
      month,
      income: incomeVal.total || 0,
      expenses: expenseVal.total || 0
    };
  });
}

/**
 * Spending trend over the current month (cumulative daily total)
 */
function getDailySpendingTrend(userId, month) {
  const db = getDb();
  const rawList = db.prepare(`
    SELECT date, SUM(amount) as total
    FROM expenses
    WHERE user_id = ? AND date LIKE ?
    GROUP BY date
    ORDER BY date ASC
  `).all(userId, `${month}%`);

  let cumulativeSum = 0;
  return rawList.map(item => {
    cumulativeSum += item.total;
    return {
      date: item.date,
      amount: item.total,
      cumulative: cumulativeSum
    };
  });
}

/**
 * Savings goal milestones
 */
function getSavingsMilestones(userId) {
  const db = getDb();
  return db.prepare(`
    SELECT goal_name, target_amount, saved_amount, deadline,
      (saved_amount / target_amount) * 100 as progress_percent
    FROM savings_goals
    WHERE user_id = ?
    ORDER BY deadline ASC
  `).all(userId);
}

module.exports = {
  getFinancialSummary,
  getExpensesByCategory,
  getMonthlyTrends,
  getDailySpendingTrend,
  getSavingsMilestones
};
