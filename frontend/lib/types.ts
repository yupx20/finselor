export type RiskProfile = "Conservative" | "Moderate" | "Aggressive";
export type TransactionType = "INCOME" | "EXPENSE";
export type DataMode = "api" | "local";

export interface User {
  id: string;
  full_name: string;
  email: string;
  risk_profile: RiskProfile | string;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Category {
  id: number;
  name: string;
  trx_type: TransactionType;
}

export interface Transaction {
  id: string;
  user_id: string;
  category_id: number;
  amount: number;
  trx_date: string;
  notes: string | null;
  category: Category;
}

export interface TransactionInput {
  category_id: number;
  amount: number;
  trx_date: string;
  notes: string | null;
}

export interface TransactionFilters {
  page?: number;
  per_page?: number;
  month?: number;
  year?: number;
  trx_type?: TransactionType | "";
  category_id?: number;
  search?: string;
}

export interface TransactionList {
  items: Transaction[];
  total: number;
  page: number;
  per_page: number;
}

export interface MonthlySummary {
  month: number;
  year: number;
  total_income: number;
  total_expense: number;
  surplus: number;
  transaction_count: number;
}

export interface CategoryBreakdown {
  category_name: string;
  trx_type: string;
  total: number;
  percentage: number;
}

export interface MonthlyTrendPoint {
  month: number;
  year: number;
  label: string;
  income: number;
  expense: number;
  surplus: number;
}

export interface DashboardData {
  summary: MonthlySummary;
  income_breakdown: CategoryBreakdown[];
  expense_breakdown: CategoryBreakdown[];
  recent_transactions: Transaction[];
  monthly_trend?: MonthlyTrendPoint[];
}

export interface SavingsGoal {
  id: string;
  user_id: string;
  title: string;
  target_amount: number;
  current_amount: number;
  deadline_date: string | null;
  progress_percentage: number;
}

export interface SavingsGoalInput {
  title: string;
  target_amount: number;
  deadline_date: string | null;
}

export interface AIAllocation {
  asset_class: string;
  percentage: number;
  amount: number;
  rationale: string;
}

export interface AIAdvisorResponse {
  surplus_basis: number;
  risk_profile: string;
  allocations: AIAllocation[];
  market_analysis: string;
  risk_notes: string;
  disclaimer: string;
}

export interface AILogEntry {
  id: string;
  surplus_basis: number;
  raw_response: Omit<AIAdvisorResponse, "surplus_basis" | "risk_profile"> & {
    risk_profile?: string;
  };
  generated_at: string;
}
