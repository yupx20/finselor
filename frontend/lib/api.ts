import axios from "axios";
import { localDb } from "./local-db";
import type {
  AIAdvisorResponse,
  AILogEntry,
  Category,
  DashboardData,
  DataMode,
  RiskProfile,
  SavingsGoal,
  SavingsGoalInput,
  TokenResponse,
  Transaction,
  TransactionFilters,
  TransactionInput,
  TransactionList,
} from "./types";

function normalizeApiBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (trimmed.endsWith("/api/v1")) return trimmed;
  return `${trimmed}/api/v1`;
}

const API_BASE_URL = normalizeApiBaseUrl(process.env.NEXT_PUBLIC_API_URL || "");
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH?.trim() || "";

export const DATA_MODE: DataMode = API_BASE_URL ? "api" : "local";

const api = axios.create({
  baseURL: API_BASE_URL || "/api/v1",
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("finselor_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== "undefined") {
      localStorage.removeItem("finselor_token");
      localStorage.removeItem("finselor_user");
      window.location.href = `${BASE_PATH}/login`;
    }
    return Promise.reject(error);
  }
);

export const finselorApi = {
  mode: DATA_MODE,

  auth: {
    async login(email: string, password: string): Promise<TokenResponse> {
      if (DATA_MODE === "local") return localDb.login(email, password);
      const res = await api.post<TokenResponse>("/auth/login", { email, password });
      return res.data;
    },

    async register(
      fullName: string,
      email: string,
      password: string,
      riskProfile: string
    ): Promise<TokenResponse> {
      if (DATA_MODE === "local") {
        return localDb.register(fullName, email, password, riskProfile);
      }
      const res = await api.post<TokenResponse>("/auth/register", {
        full_name: fullName,
        email,
        password,
        risk_profile: riskProfile,
      });
      return res.data;
    },
  },

  categories: {
    async list(): Promise<Category[]> {
      if (DATA_MODE === "local") return localDb.getCategories();
      const res = await api.get<Category[]>("/categories/");
      return res.data;
    },
  },

  dashboard: {
    async get(month?: number, year?: number): Promise<DashboardData> {
      if (DATA_MODE === "local") return localDb.getDashboard(month, year);
      const params: Record<string, number> = {};
      if (month) params.month = month;
      if (year) params.year = year;
      const res = await api.get<DashboardData>("/dashboard/", { params });
      return res.data;
    },
  },

  transactions: {
    async list(filters: TransactionFilters = {}): Promise<TransactionList> {
      if (DATA_MODE === "local") return localDb.listTransactions(filters);
      const params: Record<string, string | number> = {};
      if (filters.page) params.page = filters.page;
      if (filters.per_page) params.per_page = filters.per_page;
      if (filters.month) params.month = filters.month;
      if (filters.year) params.year = filters.year;
      if (filters.trx_type) params.trx_type = filters.trx_type;
      if (filters.category_id) params.category_id = filters.category_id;
      if (filters.search?.trim()) params.search = filters.search.trim();
      const res = await api.get<TransactionList>("/transactions/", { params });
      return res.data;
    },

    async create(payload: TransactionInput): Promise<Transaction> {
      if (DATA_MODE === "local") return localDb.createTransaction(payload);
      const res = await api.post<Transaction>("/transactions/", payload);
      return res.data;
    },

    async update(id: string, payload: TransactionInput): Promise<Transaction> {
      if (DATA_MODE === "local") return localDb.updateTransaction(id, payload);
      const res = await api.put<Transaction>(`/transactions/${id}`, payload);
      return res.data;
    },

    async remove(id: string): Promise<void> {
      if (DATA_MODE === "local") return localDb.deleteTransaction(id);
      await api.delete(`/transactions/${id}`);
    },
  },

  savings: {
    async list(): Promise<SavingsGoal[]> {
      if (DATA_MODE === "local") return localDb.listSavingsGoals();
      const res = await api.get<SavingsGoal[]>("/savings/");
      return res.data;
    },

    async create(payload: SavingsGoalInput): Promise<SavingsGoal> {
      if (DATA_MODE === "local") return localDb.createSavingsGoal(payload);
      const res = await api.post<SavingsGoal>("/savings/", payload);
      return res.data;
    },

    async update(id: string, payload: SavingsGoalInput): Promise<SavingsGoal> {
      if (DATA_MODE === "local") return localDb.updateSavingsGoal(id, payload);
      const res = await api.put<SavingsGoal>(`/savings/${id}`, payload);
      return res.data;
    },

    async deposit(id: string, amount: number): Promise<SavingsGoal> {
      if (DATA_MODE === "local") return localDb.depositSavingsGoal(id, amount);
      const res = await api.post<SavingsGoal>(`/savings/${id}/deposit`, { amount });
      return res.data;
    },

    async remove(id: string): Promise<void> {
      if (DATA_MODE === "local") return localDb.deleteSavingsGoal(id);
      await api.delete(`/savings/${id}`);
    },
  },

  advisor: {
    async recommend(options?: {
      risk_profile?: RiskProfile;
      month?: number;
      year?: number;
    }): Promise<AIAdvisorResponse> {
      if (DATA_MODE === "local") return localDb.generateAdvice(options);
      const res = await api.post<AIAdvisorResponse>("/advisor/recommend", options ?? {});
      return res.data;
    },

    async history(): Promise<AILogEntry[]> {
      if (DATA_MODE === "local") return localDb.getAdviceHistory();
      const res = await api.get<AILogEntry[]>("/advisor/history");
      return res.data;
    },
  },

  exportData: {
    async downloadTransactions(
      format: "csv" | "xlsx",
      month: number,
      year: number
    ): Promise<{ blob: Blob; filename: string }> {
      if (DATA_MODE === "local") {
        return localDb.exportTransactions(format, month, year);
      }
      const res = await api.get("/export/transactions", {
        params: { format, month, year },
        responseType: "blob",
      });
      const filename = `finselor_transactions_${year}_${String(month).padStart(2, "0")}.${format}`;
      return { blob: new Blob([res.data]), filename };
    },
  },

  resetLocalDemo(): void {
    localDb.reset();
  },
};

export * from "./types";
export default api;
