"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { AlertIcon, CheckIcon, XIcon } from "./Icons";

type ToastType = "success" | "error" | "info";

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  toast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

let toastIdCounter = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    (message: string, type: ToastType = "success") => {
      const id = ++toastIdCounter;
      setItems((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => dismiss(id), 3500);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-20 md:bottom-6 right-4 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none"
      >
        {items.map((item) => {
          const styles =
            item.type === "error"
              ? {
                  bg: "#FFF5F5",
                  border: "var(--color-expense-border)",
                  color: "var(--color-expense)",
                }
              : item.type === "info"
                ? {
                    bg: "#FFFFFF",
                    border: "var(--color-border-hover)",
                    color: "var(--color-text-primary)",
                  }
                : {
                    bg: "#F4F9F4",
                    border: "var(--color-income-border)",
                    color: "var(--color-income)",
                  };

          return (
            <div
              key={item.id}
              className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg animate-fade-in text-sm font-medium"
              style={{
                background: styles.bg,
                border: `1px solid ${styles.border}`,
                color: styles.color,
              }}
            >
              {item.type === "error" ? (
                <AlertIcon size={18} className="shrink-0" />
              ) : (
                <CheckIcon size={18} className="shrink-0" />
              )}
              <span className="flex-1">{item.message}</span>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className="opacity-60 hover:opacity-100 p-0.5 cursor-pointer"
                aria-label="Dismiss notification"
              >
                <XIcon size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
