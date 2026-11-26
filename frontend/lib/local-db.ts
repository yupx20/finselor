/**
 * Client-side persistence engine for running Finselor statically (e.g., GitHub Pages)
 * without a separate FastAPI/PostgreSQL backend.
 */

import type {
  AIAdvisorResponse,
  AIAllocation,
  AILogEntry,
  Category,
  CategoryBreakdown,
  DashboardData,
  MonthlyTrendPoint,
  RiskProfile,
  SavingsGoal,
  SavingsGoalInput,
  TokenResponse,
  Transaction,
  TransactionFilters,
  TransactionInput,
  TransactionList,
  User,
} from "./types";
import { buildCsvBlob, MONTH_NAMES } from "./utils";
import { buildXlsxBlob } from "./xlsx-export";

const STORAGE_KEY = "finselor_local_db_v1";

interface LocalUser extends User {
  password: string;
}

interface LocalDbState {
  users: LocalUser[];
  categories: Category[];
  transactions: Transaction[];
  savingsGoals: SavingsGoal[];
  aiLogs: Array<AILogEntry & { user_id: string }>;
}

const DEFAULT_CATEGORIES: Category[] = [
  { id: 1, name: "Salary", trx_type: "INCOME" },
  { id: 2, name: "Freelance", trx_type: "INCOME" },
  { id: 3, name: "Investment Returns", trx_type: "INCOME" },
  { id: 4, name: "Bonus", trx_type: "INCOME" },
  { id: 5, name: "Other Income", trx_type: "INCOME" },
  { id: 6, name: "Housing & Rent", trx_type: "EXPENSE" },
  { id: 7, name: "Electricity Bill", trx_type: "EXPENSE" },
  { id: 8, name: "Water Bill", trx_type: "EXPENSE" },
  { id: 9, name: "Internet & Phone", trx_type: "EXPENSE" },
  { id: 10, name: "Food & Groceries", trx_type: "EXPENSE" },
  { id: 11, name: "Transportation", trx_type: "EXPENSE" },
  { id: 12, name: "Healthcare", trx_type: "EXPENSE" },
  { id: 13, name: "Education", trx_type: "EXPENSE" },
  { id: 14, name: "Entertainment", trx_type: "EXPENSE" },
  { id: 15, name: "Shopping", trx_type: "EXPENSE" },
  { id: 16, name: "Insurance", trx_type: "EXPENSE" },
  { id: 17, name: "Charity & Donations", trx_type: "EXPENSE" },
  { id: 18, name: "Other Expenses", trx_type: "EXPENSE" },
];

const DEMO_USER_ID = "11111111-2222-3333-4444-555555555555";

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function shiftMonth(year: number, month: number, delta: number): [number, number] {
  const total = year * 12 + (month - 1) + delta;
  return [Math.floor(total / 12), (total % 12) + 1];
}

function buildRuleBasedAdvice(surplus: number, riskProfile: string): AIAdvisorResponse {
  const profiles: Record<
    string,
    {
      allocations: Array<Omit<AIAllocation, "amount">>;
      market_analysis: string;
      risk_notes: string;
    }
  > = {
    Conservative: {
      allocations: [
        { asset_class: "Bonds", percentage: 30, rationale: "Stable fixed-income for capital preservation" },
        { asset_class: "Mutual Funds", percentage: 25, rationale: "Diversified professional fund management" },
        { asset_class: "Emergency Fund", percentage: 25, rationale: "Essential safety net covering 3-6 months expenses" },
        { asset_class: "Stocks", percentage: 15, rationale: "Blue-chip dividend stocks for moderate growth" },
        { asset_class: "Cryptocurrency", percentage: 3, rationale: "Minimal exposure to digital assets" },
        { asset_class: "Forex", percentage: 2, rationale: "Small currency diversification hedge" },
      ],
      market_analysis:
        "Current market conditions favor a defensive posture. Bond yields remain attractive for conservative investors, while dividend-paying blue-chip equities provide steady compounding.",
      risk_notes:
        "Maintain a minimum 6-month emergency fund. Avoid leveraged instruments and rebalance quarterly to stay aligned with target weights.",
    },
    Moderate: {
      allocations: [
        { asset_class: "Stocks", percentage: 30, rationale: "Growth-oriented equity exposure across sectors" },
        { asset_class: "Mutual Funds", percentage: 25, rationale: "Index and balanced funds for core diversification" },
        { asset_class: "Bonds", percentage: 15, rationale: "Fixed-income stability to anchor the portfolio" },
        { asset_class: "Emergency Fund", percentage: 15, rationale: "Maintain an adequate liquidity buffer" },
        { asset_class: "Cryptocurrency", percentage: 10, rationale: "Measured digital asset allocation for upside" },
        { asset_class: "Forex", percentage: 5, rationale: "Currency diversification for macro hedging" },
      ],
      market_analysis:
        "Markets show constructive breadth with moderate volatility. A balanced multi-asset mix delivers resilient risk-adjusted returns across technology, financials, and fixed income.",
      risk_notes:
        "Use dollar-cost averaging into volatile assets, cap single-stock exposure at 5% of your total portfolio, and review allocations monthly.",
    },
    Aggressive: {
      allocations: [
        { asset_class: "Stocks", percentage: 35, rationale: "High-growth equity positions across emerging sectors" },
        { asset_class: "Cryptocurrency", percentage: 20, rationale: "Significant digital asset exposure for long-term upside" },
        { asset_class: "Mutual Funds", percentage: 15, rationale: "Sector-specific and growth-oriented funds" },
        { asset_class: "Forex", percentage: 15, rationale: "Active currency positioning for enhanced returns" },
        { asset_class: "Emergency Fund", percentage: 10, rationale: "Minimum liquidity reserve" },
        { asset_class: "Bonds", percentage: 5, rationale: "Baseline fixed-income stabilizer" },
      ],
      market_analysis:
        "Risk appetite supports growth-heavy positioning with strong momentum in equities and digital assets. Higher short-term volatility creates asymmetric long-term entry points.",
      risk_notes:
        "High-volatility allocations require disciplined position sizing and 10-15% drawdown rules. Only deploy capital with a multi-year horizon.",
    },
  };

  const selected = profiles[riskProfile] || profiles.Moderate;
  const allocations: AIAllocation[] = selected.allocations.map((item) => ({
    ...item,
    amount: Math.round((surplus * item.percentage) / 100),
  }));

  return {
    surplus_basis: surplus,
    risk_profile: riskProfile,
    allocations,
    market_analysis: selected.market_analysis,
    risk_notes: selected.risk_notes,
    disclaimer:
      "This recommendation is generated for educational and informational purposes only. It does not constitute licensed financial advice. Always evaluate your personal liquidity needs before investing.",
  };
}

function createSeedState(): LocalDbState {
  const catMap = new Map(DEFAULT_CATEGORIES.map((c) => [c.name, c]));
  const today = new Date();
  const curYear = today.getFullYear();
  const curMonth = today.getMonth() + 1;

  const demoUser: LocalUser = {
    id: DEMO_USER_ID,
    full_name: "Demo User",
    email: "demo@finselor.com",
    password: "demo1234",
    risk_profile: "Moderate",
    created_at: new Date(curYear, curMonth - 3, 1).toISOString(),
  };

  const monthlyTemplate = [
    { cat: "Salary", amount: 15000000, day: 1, notes: "Monthly salary" },
    { cat: "Freelance", amount: 3500000, day: 6, notes: "Product design sprint" },
    { cat: "Bonus", amount: 2000000, day: 11, notes: "Performance bonus" },
    { cat: "Housing & Rent", amount: 3000000, day: 1, notes: "Apartment rent" },
    { cat: "Insurance", amount: 1200000, day: 2, notes: "Health insurance premium" },
    { cat: "Internet & Phone", amount: 350000, day: 3, notes: "Fiber & mobile plan" },
    { cat: "Electricity Bill", amount: 450000, day: 4, notes: "Monthly electricity" },
    { cat: "Water Bill", amount: 150000, day: 4, notes: "Monthly water" },
    { cat: "Food & Groceries", amount: 2500000, day: 5, notes: "Fresh groceries" },
    { cat: "Transportation", amount: 600000, day: 7, notes: "Fuel and toll" },
    { cat: "Entertainment", amount: 500000, day: 9, notes: "Streaming & cinema" },
    { cat: "Healthcare", amount: 350000, day: 10, notes: "Vitamins & checkup" },
    { cat: "Food & Groceries", amount: 800000, day: 12, notes: "Weekend dining" },
    { cat: "Shopping", amount: 750000, day: 14, notes: "Workspace accessories" },
  ];

  const transactions: Transaction[] = [];
  const offsets = [-5, -4, -3, -2, -1, 0];

  offsets.forEach((offset, idx) => {
    const [y, m] = shiftMonth(curYear, curMonth, offset);
    const factor = 0.85 + idx * 0.03;
    monthlyTemplate.forEach((item, itemIdx) => {
      // Skip bonus in alternate past months for realistic variance
      if (item.cat === "Bonus" && offset < 0 && offset % 2 !== 0) return;

      const category = catMap.get(item.cat)!;
      const maxDay = Math.min(item.day, offset === 0 ? Math.max(1, today.getDate()) : 28);
      const trxDate = `${y}-${String(m).padStart(2, "0")}-${String(maxDay).padStart(2, "0")}`;
      const adjustedAmount =
        offset === 0 ? item.amount : Math.round((item.amount * factor) / 10000) * 10000;

      transactions.push({
        id: `seed-trx-${offset}-${itemIdx}`,
        user_id: DEMO_USER_ID,
        category_id: category.id,
        amount: adjustedAmount,
        trx_date: trxDate,
        notes: item.notes,
        category,
      });
    });
  });

  const savingsGoals: SavingsGoal[] = [
    {
      id: "seed-goal-1",
      user_id: DEMO_USER_ID,
      title: "Emergency Fund",
      target_amount: 50000000,
      current_amount: 15000000,
      deadline_date: `${curYear + 1}-06-30`,
      progress_percentage: 30,
    },
    {
      id: "seed-goal-2",
      user_id: DEMO_USER_ID,
      title: "New Laptop",
      target_amount: 20000000,
      current_amount: 12500000,
      deadline_date: `${curYear}-12-31`,
      progress_percentage: 62.5,
    },
    {
      id: "seed-goal-3",
      user_id: DEMO_USER_ID,
      title: "Vacation Fund",
      target_amount: 10000000,
      current_amount: 3200000,
      deadline_date: `${curYear + 1}-03-01`,
      progress_percentage: 32,
    },
  ];

  const initialAdvice = buildRuleBasedAdvice(9850000, "Moderate");
  const aiLogs: Array<AILogEntry & { user_id: string }> = [
    {
      id: "seed-ai-1",
      user_id: DEMO_USER_ID,
      surplus_basis: initialAdvice.surplus_basis,
      raw_response: {
        allocations: initialAdvice.allocations,
        market_analysis: initialAdvice.market_analysis,
        risk_notes: initialAdvice.risk_notes,
        disclaimer: initialAdvice.disclaimer,
        risk_profile: initialAdvice.risk_profile,
      },
      generated_at: new Date(curYear, curMonth - 1, Math.min(today.getDate(), 15)).toISOString(),
    },
  ];

  return {
    users: [demoUser],
    categories: DEFAULT_CATEGORIES,
    transactions,
    savingsGoals,
    aiLogs,
  };
}

function loadState(): LocalDbState {
  if (typeof window === "undefined") {
    return createSeedState();
  }
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const seeded = createSeedState();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
  }
  try {
    return JSON.parse(raw) as LocalDbState;
  } catch {
    const seeded = createSeedState();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
  }
}

function saveState(state: LocalDbState): void {
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }
}

function getCurrentUserId(): string {
  if (typeof window === "undefined") return DEMO_USER_ID;
  const raw = localStorage.getItem("finselor_user");
  if (!raw) return DEMO_USER_ID;
  try {
    const user = JSON.parse(raw) as User;
    return user.id || DEMO_USER_ID;
  } catch {
    return DEMO_USER_ID;
  }
}

function sanitizeUser(user: LocalUser): User {
  return {
    id: user.id,
    full_name: user.full_name,
    email: user.email,
    risk_profile: user.risk_profile,
    created_at: user.created_at,
  };
}

function computeProgress(current: number, target: number): number {
  if (target <= 0) return 0;
  return Math.round(Math.min((current / target) * 100, 100) * 10) / 10;
}

function computeBreakdowns(
  transactions: Transaction[],
  trxType: "INCOME" | "EXPENSE"
): CategoryBreakdown[] {
  const map = new Map<string, number>();
  let grandTotal = 0;

  for (const t of transactions) {
    if (t.category.trx_type !== trxType) continue;
    const amt = Number(t.amount);
    grandTotal += amt;
    map.set(t.category.name, (map.get(t.category.name) ?? 0) + amt);
  }

  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([category_name, total]) => ({
      category_name,
      trx_type: trxType,
      total,
      percentage: grandTotal > 0 ? Math.round((total / grandTotal) * 1000) / 10 : 0,
    }));
}

export const localDb = {
  reset(): void {
    const seeded = createSeedState();
    saveState(seeded);
  },

  async login(email: string, password: string): Promise<TokenResponse> {
    const state = loadState();
    const match = state.users.find(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.password === password
    );
    if (!match) {
      throw new Error("Invalid email or password");
    }
    return {
      access_token: `local-demo-token-${match.id}`,
      token_type: "bearer",
      user: sanitizeUser(match),
    };
  },

  async register(
    fullName: string,
    email: string,
    password: string,
    riskProfile: string
  ): Promise<TokenResponse> {
    const state = loadState();
    const exists = state.users.some(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase()
    );
    if (exists) {
      throw new Error("Email already registered");
    }

    const newUser: LocalUser = {
      id: generateId(),
      full_name: fullName.trim(),
      email: email.trim(),
      password,
      risk_profile: (riskProfile as RiskProfile) || "Moderate",
      created_at: new Date().toISOString(),
    };
    state.users.push(newUser);
    saveState(state);

    return {
      access_token: `local-demo-token-${newUser.id}`,
      token_type: "bearer",
      user: sanitizeUser(newUser),
    };
  },

  async getCategories(): Promise<Category[]> {
    const state = loadState();
    return [...state.categories].sort((a, b) =>
      a.trx_type === b.trx_type
        ? a.name.localeCompare(b.name)
        : a.trx_type.localeCompare(b.trx_type)
    );
  },

  async getDashboard(month?: number, year?: number): Promise<DashboardData> {
    const state = loadState();
    const userId = getCurrentUserId();
    const now = new Date();
    const resolvedMonth = month ?? now.getMonth() + 1;
    const resolvedYear = year ?? now.getFullYear();
    const prefix = `${resolvedYear}-${String(resolvedMonth).padStart(2, "0")}`;

    const userTrx = state.transactions.filter((t) => t.user_id === userId);
    const monthTrx = userTrx
      .filter((t) => t.trx_date.startsWith(prefix))
      .sort((a, b) => b.trx_date.localeCompare(a.trx_date));

    let totalIncome = 0;
    let totalExpense = 0;
    for (const t of monthTrx) {
      if (t.category.trx_type === "INCOME") totalIncome += Number(t.amount);
      else totalExpense += Number(t.amount);
    }

    const monthly_trend: MonthlyTrendPoint[] = [];
    for (let offset = -5; offset <= 0; offset++) {
      const [y, m] = shiftMonth(resolvedYear, resolvedMonth, offset);
      const p = `${y}-${String(m).padStart(2, "0")}`;
      let inc = 0;
      let exp = 0;
      for (const t of userTrx) {
        if (!t.trx_date.startsWith(p)) continue;
        if (t.category.trx_type === "INCOME") inc += Number(t.amount);
        else exp += Number(t.amount);
      }
      monthly_trend.push({
        month: m,
        year: y,
        label: `${MONTH_NAMES[m - 1].slice(0, 3)} ${String(y).slice(-2)}`,
        income: inc,
        expense: exp,
        surplus: inc - exp,
      });
    }

    return {
      summary: {
        month: resolvedMonth,
        year: resolvedYear,
        total_income: totalIncome,
        total_expense: totalExpense,
        surplus: totalIncome - totalExpense,
        transaction_count: monthTrx.length,
      },
      income_breakdown: computeBreakdowns(monthTrx, "INCOME"),
      expense_breakdown: computeBreakdowns(monthTrx, "EXPENSE"),
      recent_transactions: monthTrx.slice(0, 5),
      monthly_trend,
    };
  },

  async listTransactions(filters: TransactionFilters = {}): Promise<TransactionList> {
    const state = loadState();
    const userId = getCurrentUserId();
    const page = filters.page ?? 1;
    const perPage = filters.per_page ?? 15;

    let items = state.transactions.filter((t) => t.user_id === userId);

    if (filters.month && filters.year) {
      const prefix = `${filters.year}-${String(filters.month).padStart(2, "0")}`;
      items = items.filter((t) => t.trx_date.startsWith(prefix));
    } else if (filters.year) {
      const prefix = `${filters.year}-`;
      items = items.filter((t) => t.trx_date.startsWith(prefix));
    }

    if (filters.trx_type) {
      items = items.filter((t) => t.category.trx_type === filters.trx_type);
    }

    if (filters.category_id) {
      items = items.filter((t) => t.category_id === filters.category_id);
    }

    if (filters.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      items = items.filter(
        (t) =>
          (t.notes ?? "").toLowerCase().includes(q) ||
          t.category.name.toLowerCase().includes(q)
      );
    }

    items.sort((a, b) => b.trx_date.localeCompare(a.trx_date));
    const total = items.length;
    const start = (page - 1) * perPage;

    return {
      items: items.slice(start, start + perPage),
      total,
      page,
      per_page: perPage,
    };
  },

  async createTransaction(payload: TransactionInput): Promise<Transaction> {
    const state = loadState();
    const userId = getCurrentUserId();
    const category = state.categories.find((c) => c.id === payload.category_id);
    if (!category) throw new Error("Category not found");

    const created: Transaction = {
      id: generateId(),
      user_id: userId,
      category_id: payload.category_id,
      amount: payload.amount,
      trx_date: payload.trx_date,
      notes: payload.notes,
      category,
    };
    state.transactions.push(created);
    saveState(state);
    return created;
  },

  async updateTransaction(id: string, payload: TransactionInput): Promise<Transaction> {
    const state = loadState();
    const userId = getCurrentUserId();
    const index = state.transactions.findIndex(
      (t) => t.id === id && t.user_id === userId
    );
    if (index === -1) throw new Error("Transaction not found");

    const category = state.categories.find((c) => c.id === payload.category_id);
    if (!category) throw new Error("Category not found");

    const updated: Transaction = {
      ...state.transactions[index],
      category_id: payload.category_id,
      amount: payload.amount,
      trx_date: payload.trx_date,
      notes: payload.notes,
      category,
    };
    state.transactions[index] = updated;
    saveState(state);
    return updated;
  },

  async deleteTransaction(id: string): Promise<void> {
    const state = loadState();
    const userId = getCurrentUserId();
    state.transactions = state.transactions.filter(
      (t) => !(t.id === id && t.user_id === userId)
    );
    saveState(state);
  },

  async listSavingsGoals(): Promise<SavingsGoal[]> {
    const state = loadState();
    const userId = getCurrentUserId();
    return state.savingsGoals
      .filter((g) => g.user_id === userId)
      .sort((a, b) => {
        if (!a.deadline_date && !b.deadline_date) return 0;
        if (!a.deadline_date) return 1;
        if (!b.deadline_date) return -1;
        return a.deadline_date.localeCompare(b.deadline_date);
      });
  },

  async createSavingsGoal(payload: SavingsGoalInput): Promise<SavingsGoal> {
    const state = loadState();
    const userId = getCurrentUserId();
    const created: SavingsGoal = {
      id: generateId(),
      user_id: userId,
      title: payload.title,
      target_amount: payload.target_amount,
      current_amount: 0,
      deadline_date: payload.deadline_date,
      progress_percentage: 0,
    };
    state.savingsGoals.push(created);
    saveState(state);
    return created;
  },

  async updateSavingsGoal(id: string, payload: SavingsGoalInput): Promise<SavingsGoal> {
    const state = loadState();
    const userId = getCurrentUserId();
    const idx = state.savingsGoals.findIndex(
      (g) => g.id === id && g.user_id === userId
    );
    if (idx === -1) throw new Error("Savings goal not found");

    const existing = state.savingsGoals[idx];
    const updated: SavingsGoal = {
      ...existing,
      title: payload.title,
      target_amount: payload.target_amount,
      deadline_date: payload.deadline_date,
      progress_percentage: computeProgress(
        Number(existing.current_amount),
        Number(payload.target_amount)
      ),
    };
    state.savingsGoals[idx] = updated;
    saveState(state);
    return updated;
  },

  async depositSavingsGoal(id: string, amount: number): Promise<SavingsGoal> {
    const state = loadState();
    const userId = getCurrentUserId();
    const idx = state.savingsGoals.findIndex(
      (g) => g.id === id && g.user_id === userId
    );
    if (idx === -1) throw new Error("Savings goal not found");

    const existing = state.savingsGoals[idx];
    const nextAmount = Number(existing.current_amount) + amount;
    const updated: SavingsGoal = {
      ...existing,
      current_amount: nextAmount,
      progress_percentage: computeProgress(nextAmount, Number(existing.target_amount)),
    };
    state.savingsGoals[idx] = updated;
    saveState(state);
    return updated;
  },

  async deleteSavingsGoal(id: string): Promise<void> {
    const state = loadState();
    const userId = getCurrentUserId();
    state.savingsGoals = state.savingsGoals.filter(
      (g) => !(g.id === id && g.user_id === userId)
    );
    saveState(state);
  },

  async generateAdvice(options?: {
    risk_profile?: RiskProfile;
    month?: number;
    year?: number;
  }): Promise<AIAdvisorResponse> {
    const state = loadState();
    const userId = getCurrentUserId();
    const user = state.users.find((u) => u.id === userId);
    const dashboard = await this.getDashboard(options?.month, options?.year);
    const surplus = dashboard.summary.surplus;

    if (surplus <= 0) {
      throw new Error(
        `No surplus available for investment. Income: ${dashboard.summary.total_income}, Expenses: ${dashboard.summary.total_expense}. You need a positive surplus to get recommendations.`
      );
    }

    const riskProfile = options?.risk_profile || user?.risk_profile || "Moderate";
    const result = buildRuleBasedAdvice(surplus, riskProfile);

    state.aiLogs.unshift({
      id: generateId(),
      user_id: userId,
      surplus_basis: surplus,
      raw_response: {
        allocations: result.allocations,
        market_analysis: result.market_analysis,
        risk_notes: result.risk_notes,
        disclaimer: result.disclaimer,
        risk_profile: result.risk_profile,
      },
      generated_at: new Date().toISOString(),
    });
    state.aiLogs = state.aiLogs.slice(0, 20);
    saveState(state);

    return result;
  },

  async getAdviceHistory(): Promise<AILogEntry[]> {
    const state = loadState();
    const userId = getCurrentUserId();
    return state.aiLogs
      .filter((log) => log.user_id === userId)
      .slice(0, 10)
      .map(({ id, surplus_basis, raw_response, generated_at }) => ({
        id,
        surplus_basis,
        raw_response,
        generated_at,
      }));
  },

  async exportTransactions(
    format: "csv" | "xlsx",
    month: number,
    year: number
  ): Promise<{ blob: Blob; filename: string }> {
    const { items } = await this.listTransactions({
      month,
      year,
      page: 1,
      per_page: 1000,
    });
    const sorted = [...items].sort((a, b) => a.trx_date.localeCompare(b.trx_date));
    const period = `${year}_${String(month).padStart(2, "0")}`;
    const filename = `finselor_transactions_${period}.${format}`;

    const blob =
      format === "xlsx"
        ? buildXlsxBlob(sorted, month, year)
        : buildCsvBlob(sorted);

    return { blob, filename };
  },
};
