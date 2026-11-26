"use client";

import {
  createContext,
  useCallback,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { finselorApi, type TokenResponse, type User } from "./api";

interface AuthSnapshot {
  user: User | null;
  token: string | null;
  isLoading: boolean;
}

interface AuthContextType extends AuthSnapshot {
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginAsDemo: () => Promise<void>;
  register: (
    fullName: string,
    email: string,
    password: string,
    riskProfile: string
  ) => Promise<void>;
  logout: () => void;
}

const SERVER_SNAPSHOT: AuthSnapshot = {
  user: null,
  token: null,
  isLoading: true,
};

let cachedRawToken: string | null = null;
let cachedRawUser: string | null = null;
let cachedSnapshot: AuthSnapshot = {
  user: null,
  token: null,
  isLoading: false,
};

const listeners = new Set<() => void>();

function emitAuthChange(): void {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window !== "undefined") {
    const onStorage = (event: StorageEvent) => {
      if (event.key === "finselor_token" || event.key === "finselor_user") {
        emitAuthChange();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }
  return () => {
    listeners.delete(listener);
  };
}

function getClientSnapshot(): AuthSnapshot {
  const token = localStorage.getItem("finselor_token");
  const rawUser = localStorage.getItem("finselor_user");

  if (token === cachedRawToken && rawUser === cachedRawUser) {
    return cachedSnapshot;
  }

  let parsedUser: User | null = null;
  if (rawUser) {
    try {
      parsedUser = JSON.parse(rawUser) as User;
    } catch {
      localStorage.removeItem("finselor_user");
    }
  }

  cachedRawToken = token;
  cachedRawUser = rawUser;
  cachedSnapshot = {
    token,
    user: parsedUser,
    isLoading: false,
  };
  return cachedSnapshot;
}

function getServerSnapshot(): AuthSnapshot {
  return SERVER_SNAPSHOT;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const snapshot = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  const persistAuth = useCallback((data: TokenResponse) => {
    localStorage.setItem("finselor_token", data.access_token);
    localStorage.setItem("finselor_user", JSON.stringify(data.user));
    emitAuthChange();
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await finselorApi.auth.login(email, password);
      persistAuth(data);
    },
    [persistAuth]
  );

  const loginAsDemo = useCallback(async () => {
    const data = await finselorApi.auth.login("demo@finselor.com", "demo1234");
    persistAuth(data);
  }, [persistAuth]);

  const register = useCallback(
    async (
      fullName: string,
      email: string,
      password: string,
      riskProfile: string
    ) => {
      const data = await finselorApi.auth.register(
        fullName,
        email,
        password,
        riskProfile
      );
      persistAuth(data);
    },
    [persistAuth]
  );

  const logout = useCallback(() => {
    localStorage.removeItem("finselor_token");
    localStorage.removeItem("finselor_user");
    emitAuthChange();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        ...snapshot,
        isAuthenticated: !!snapshot.token,
        login,
        loginAsDemo,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
