/**
 * AI Financial Assistant Service
 * Connects to OpenAI API using summarized offline data context.
 */
const { OpenAI } = require('openai');
const { getDb } = require('../db/database');
const { getFinancialSummary, getExpensesByCategory } = require('./analyticsService');

/**
 * Gather summarized financial data and query OpenAI
 */
async function getAISuggestions(userId, userPrompt) {
  const db = getDb();
  
  // 1. Retrieve the local OpenAI key and preferred currency
  let settingsRow;
  try {
    settingsRow = db.prepare('SELECT openai_key, currency FROM settings WHERE user_id = ?').get(userId);
  } catch (e) {
    console.error('Could not load settings for AI summary:', e);
  }
  
  const apiKey = settingsRow ? settingsRow.openai_key : null;
  const currency = settingsRow ? settingsRow.currency : 'USD';

  // Return specific warning if key is missing
  if (!apiKey || apiKey.trim() === '') {
    return 'API_KEY_MISSING';
  }

  // 2. Fetch monthly summaries for context
  const currentMonth = new Date().toISOString().substring(0, 7);
  const summary = getFinancialSummary(userId, currentMonth);
  const categoryExpenses = getExpensesByCategory(userId, currentMonth);
  
  // Get active budgets for the month
  const budgets = db.prepare('SELECT category, limit_amount FROM budgets WHERE user_id = ? AND month = ?').all(userId, currentMonth);
  
  // Get savings goals
  const savings = db.prepare('SELECT goal_name, target_amount, saved_amount, deadline FROM savings_goals WHERE user_id = ?').all(userId);
  
  // Get active unpaid debts
  const debts = db.prepare("SELECT person_name, amount, due_date, type FROM debts WHERE user_id = ? AND status = 'unpaid'").all(userId);

  // 3. Compile context profile (Anonymized metadata only, no raw transaction titles or notes)
  const financialSnapshot = {
    month: currentMonth,
    currency: currency,
    totals: {
      totalIncome: summary.totalIncome,
      totalExpenses: summary.totalExpenses,
      netBalance: summary.remainingBalance,
      totalSaved: summary.totalSavings,
      totalBorrowed: summary.totalBorrowed,
      totalLent: summary.totalLent,
      financialHealthScore: summary.healthScore
    },
    expensesByCategory: categoryExpenses,
    categoryBudgets: budgets,
    savingsGoals: savings,
    unpaidDebts: debts
  };

  try {
    const openai = new OpenAI({ apiKey: apiKey });

    const systemPrompt = `
      You are a professional, smart, and highly encouraging AI Financial Advisor named "Smart Budget AI".
      You help users manage their money by analyzing their monthly financial overview and providing actionable tips.
      
      BEHAVIORAL GUIDELINES:
      - ONLY use the summarized JSON metrics provided.
      - NEVER invent fake transaction lists or specific store names.
      - Analyze if they are spending within their means (expense rate, health score).
      - Highlight budget categories where they have exceeded or are close to exceeding their limits.
      - Offer 3 concrete steps to boost their savings or pay down debts.
      - Provide a projection of their end-of-month balance if current habits continue.
      - Keep your response formatting clean and structured in Markdown. Use lists, tables, and bold highlights.
      - Express monetary values in the user's selected currency: ${currency}.
      - Keep recommendations practical, concise, and professional.
    `;

    const userMessageContent = `
      User Financial snapshot:
      ${JSON.stringify(financialSnapshot, null, 2)}

      User Prompt: "${userPrompt}"
    `;

    const chatCompletion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessageContent }
      ],
      temperature: 0.6
    });

    return chatCompletion.choices[0].message.content;

  } catch (error) {
    console.error('AI assistant OpenAI connection error:', error);
    return `AI Assistant Error: Failed to contact OpenAI service. Details: ${error.message}. Please verify your internet connection or check your API key in Settings.`;
  }
}

module.exports = {
  getAISuggestions
};
