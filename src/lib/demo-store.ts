"use client";

import { useSyncExternalStore } from "react";
import {
  createBlankDemoState,
  createInitialDemoState,
  DEFAULT_WORKSPACE_SETTINGS,
  type DemoStoreState,
} from "@/lib/demo-data";

const STORAGE_KEY = "alphastock_demo_v2";
const LEGACY_STORAGE_KEYS = [
  "alphastock_demo_store_v1",
  "alphastock_demo_store_v2",
  "alphastock_demo_store_v3",
];
const DATA_VERSION_KEY = "alphastock_data_version";
const CURRENT_DATA_VERSION = "alphastock_demo_v2";

type Listener = () => void;

class DemoStore {
  private state: DemoStoreState = createInitialDemoState();
  private version = 0;
  private hydrated = false;
  private listeners = new Set<Listener>();

  hydrateFromStorage(): void {
    if (this.hydrated || typeof window === "undefined") return;
    this.hydrated = true;

    try {
      const savedVersion = window.localStorage.getItem(DATA_VERSION_KEY);
      if (savedVersion !== CURRENT_DATA_VERSION) {
        // Clear old pre-seeded demo data once while preserving future user entries.
        for (const oldKey of LEGACY_STORAGE_KEYS) {
          window.localStorage.removeItem(oldKey);
        }
        window.localStorage.removeItem(STORAGE_KEY);
        window.localStorage.setItem(DATA_VERSION_KEY, CURRENT_DATA_VERSION);
        this.state = createInitialDemoState();
        this.persist();
        this.version += 1;
        this.listeners.forEach((listener) => listener());
        return;
      }

      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;

      const parsed = JSON.parse(raw) as Partial<DemoStoreState>;
      if (
        parsed &&
        typeof parsed === "object" &&
        parsed.business &&
        Array.isArray(parsed.products)
      ) {
        const fallback = createInitialDemoState();
        const normalizedPurchases = Array.isArray(parsed.purchases)
          ? parsed.purchases.map((p) => ({
              ...p,
              discount_amount: p.discount_amount ?? 0,
              payment_status: p.payment_status ?? "paid",
              amount_paid: p.amount_paid ?? p.total_amount ?? 0,
              due_amount: p.due_amount ?? 0,
              is_cancelled: p.is_cancelled ?? false,
              cancelled_at: p.cancelled_at ?? null,
              cancellation_reason: p.cancellation_reason ?? null,
            }))
          : fallback.purchases;

        this.state = {
          ...fallback,
          ...parsed,
          business: {
            ...fallback.business,
            ...(parsed.business ?? {}),
          },
          purchases: normalizedPurchases,
          heldBills: Array.isArray(parsed.heldBills) ? parsed.heldBills : [],
          saleReturns: Array.isArray(parsed.saleReturns)
            ? parsed.saleReturns
            : [],
          settings: {
            ...DEFAULT_WORKSPACE_SETTINGS,
            ...(parsed.settings ?? {}),
          },
          activeLowStockAlerts:
            parsed.activeLowStockAlerts &&
            typeof parsed.activeLowStockAlerts === "object"
              ? parsed.activeLowStockAlerts
              : {},
        };
        this.version += 1;
        this.listeners.forEach((listener) => listener());
      }
    } catch {
      // Ignore corrupted local storage and continue with clean empty state.
    }
  }

  private persist(): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(DATA_VERSION_KEY, CURRENT_DATA_VERSION);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota errors.
    }
  }

  getState(): DemoStoreState {
    return this.state;
  }

  getVersion(): number {
    return this.version;
  }

  setState(updater: (prev: DemoStoreState) => DemoStoreState): void {
    this.state = updater(this.state);
    this.persist();
    this.version += 1;
    this.listeners.forEach((listener) => listener());
  }

  reset(): void {
    this.state = createInitialDemoState();
    this.persist();
    this.version += 1;
    this.listeners.forEach((listener) => listener());
  }

  resetBlank(): void {
    this.state = createBlankDemoState();
    this.persist();
    this.version += 1;
    this.listeners.forEach((listener) => listener());
  }

  replaceAll(nextState: DemoStoreState): void {
    this.state = nextState;
    this.persist();
    this.version += 1;
    this.listeners.forEach((listener) => listener());
  }

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
}

export const demoStore = new DemoStore();

export function useDemoStoreVersion(): number {
  return useSyncExternalStore(
    demoStore.subscribe,
    () => demoStore.getVersion(),
    () => 0
  );
}

export function generateDemoId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
