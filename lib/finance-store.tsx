import { browserStorage as AsyncStorage } from "@/lib/browser-storage";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { entryMeta, installments as defaultInstallments, monthKey, monthLabel, recentMonthKeys, seedEntries, subscriptions as defaultSubscriptions, type EntryType, type FinanceEntry, type Installment, type Subscription } from "@/lib/finance-data";
import type { FullBackup, Settlement } from "@/lib/full-backup";
import { transactionKey } from "@/lib/transactions-csv";
import { pushUndoSnapshot, takeLastUndoSnapshot } from "@/lib/undo-history";

export type EntryDraft = Omit<FinanceEntry, "id">;
type InstallmentDraft = Omit<Installment, "id">;
type SubscriptionDraft = Omit<Subscription, "id">;
type EntryUndoSnapshot = { entries: FinanceEntry[]; installments: Installment[] };
type MonthlyPoint = { month: string; income: number; expense: number };

type FinanceSummary = {
  freelanceIncome: number;
  stockProfit: number;
  stockWithdrawal: number;
  expenses: number;
  totalIncome: number;
  availableCash: number;
  netResult: number;
  subscriptionCommitment: number;
  installmentCommitment: number;
  fixedCommitment: number;
};

type FinanceContextValue = {
  entries: FinanceEntry[];
  activeEntries: FinanceEntry[];
  summary: FinanceSummary;
  monthlySeries: MonthlyPoint[];
  activeMonth: string;
  activeMonthLabel: string;
  monthProgress: number;
  automaticCloseMessage: string;
  settlements: Settlement[];
  isLoaded: boolean;
  storageWarning: string;
  addEntry: (entry: EntryDraft) => void;
  appendEntries: (entries: EntryDraft[]) => { added: number; updated: number; skipped: number };
  updateEntry: (id: string, entry: EntryDraft) => void;
  deleteEntry: (id: string) => void;
  undoAvailable: number;
  undoLastEntryChange: () => void;
  installments: Installment[];
  subscriptions: Subscription[];
  addInstallment: (item: InstallmentDraft) => void;
  updateInstallment: (id: string, item: InstallmentDraft) => void;
  deleteInstallment: (id: string) => void;
  addSubscription: (item: SubscriptionDraft) => void;
  updateSubscription: (id: string, item: SubscriptionDraft) => void;
  deleteSubscription: (id: string) => void;
  billingOccurrences: string[];
  replaceWithBackup: (backup: FullBackup) => Promise<void>;
};

const ENTRIES_KEY = "zhangxu.entries.v2";
const SETTLEMENTS_KEY = "zhangxu.settlements.v1";
const INSTALLMENTS_KEY = "zhangxu.installments.v1";
const SUBSCRIPTIONS_KEY = "zhangxu.subscriptions.v1";
const BILLING_OCCURRENCES_KEY = "zhangxu.billing-occurrences.v1";
const INCOME_CATEGORY_MIGRATION_KEY = "yousu.income-category-reclassified.v1";
const PROTECTED_INCOME_CATEGORY = /(投資|股利|股息|ETF)/i;
const LEGACY_DEMO_ENTRY_IDS = new Set(["h1", "h2", "h3", "h4", "h5", "h6", "h7", "h8", "h9", "h10", "h11", "h12", "f1", "f2", "s1", "w1", "e1", "e2", "e3", "e4", "e5", "e6", "e7", "e8", "e9"]);
const LEGACY_DEMO_INSTALLMENT_IDS = new Set(["i1", "i2"]);
const LEGACY_DEMO_SUBSCRIPTION_IDS = new Set(["sub1", "sub2", "sub3"]);
const FinanceContext = createContext<FinanceContextValue | null>(null);

function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function summarize(entries: FinanceEntry[]): Omit<FinanceSummary, "subscriptionCommitment" | "installmentCommitment" | "fixedCommitment"> {
  const sum = (type: EntryType) => entries.filter((entry) => entry.type === type).reduce((total, entry) => total + entry.amount, 0);
  const freelanceIncome = sum("freelance");
  const stockProfit = sum("stock-profit");
  const stockWithdrawal = sum("stock-withdrawal");
  const expenses = sum("expense");
  return { freelanceIncome, stockProfit, stockWithdrawal, expenses, totalIncome: freelanceIncome + stockProfit, availableCash: freelanceIncome + stockWithdrawal - expenses, netResult: freelanceIncome + stockProfit - expenses };
}

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<FinanceEntry[]>(seedEntries);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [installmentItems, setInstallmentItems] = useState<Installment[]>(defaultInstallments);
  const [subscriptionItems, setSubscriptionItems] = useState<Subscription[]>(defaultSubscriptions);
  const [billingOccurrences, setBillingOccurrences] = useState<string[]>([]);
  const handledBillingRef = useRef<Set<string>>(new Set());
  const undoHistoryRef = useRef<EntryUndoSnapshot[]>([]);
  const blockedStorageKeysRef = useRef(new Set<string>());
  const [isLoaded, setIsLoaded] = useState(false);
  const [undoAvailable, setUndoAvailable] = useState(0);
  const [storageWarning, setStorageWarning] = useState("");
  const [billingCheckDate, setBillingCheckDate] = useState(() => localDateKey(new Date()));
  const activeMonth = monthKey(billingCheckDate);

  useEffect(() => {
    const refreshDate = () => setBillingCheckDate(localDateKey(new Date()));
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") refreshDate();
    };
    const timer = window.setInterval(refreshDate, 60_000);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const failedKeys = new Set<string>();
    const read = async (key: string) => {
      try {
        return await AsyncStorage.getItem(key);
      } catch {
        blockedStorageKeysRef.current.add(key);
        failedKeys.add(key);
        return null;
      }
    };
    const parseArray = <T,>(key: string, raw: string | null, fallback: T[]): T[] => {
      if (raw === null) return fallback;
      try {
        const value: unknown = JSON.parse(raw);
        if (!Array.isArray(value)) throw new Error("Invalid stored array");
        return value as T[];
      } catch {
        blockedStorageKeysRef.current.add(key);
        failedKeys.add(key);
        return fallback;
      }
    };
    const load = async () => {
      const [savedEntries, savedSettlements, savedInstallments, savedSubscriptions, savedBillingOccurrences, categoryMigration] = await Promise.all([
        read(ENTRIES_KEY),
        read(SETTLEMENTS_KEY),
        read(INSTALLMENTS_KEY),
        read(SUBSCRIPTIONS_KEY),
        read(BILLING_OCCURRENCES_KEY),
        read(INCOME_CATEGORY_MIGRATION_KEY),
      ]);
      const storedEntries = parseArray<FinanceEntry>(ENTRIES_KEY, savedEntries, seedEntries);
      const storedSettlements = parseArray<Settlement>(SETTLEMENTS_KEY, savedSettlements, []);
      const storedInstallments = parseArray<Installment>(INSTALLMENTS_KEY, savedInstallments, defaultInstallments);
      const storedSubscriptions = parseArray<Subscription>(SUBSCRIPTIONS_KEY, savedSubscriptions, defaultSubscriptions);
      const storedOccurrences = parseArray<string>(BILLING_OCCURRENCES_KEY, savedBillingOccurrences, []);
      const existing = storedEntries.filter((entry) => !LEGACY_DEMO_ENTRY_IDS.has(entry.id));
      const migrationAvailable = !blockedStorageKeysRef.current.has(INCOME_CATEGORY_MIGRATION_KEY);
      const shouldMigrate = migrationAvailable && categoryMigration !== "done" && existing.length > 0;
      const updatedEntries = shouldMigrate
        ? existing.map((entry) => entry.type === "freelance" && !PROTECTED_INCOME_CATEGORY.test(entry.category)
          ? { ...entry, category: "接案收入" }
          : entry)
        : existing;
      const validOccurrences = storedOccurrences.filter((item): item is string => typeof item === "string");
      handledBillingRef.current = new Set(validOccurrences);

      if (active) {
        setEntries(updatedEntries);
        setSettlements(storedSettlements);
        setInstallmentItems(storedInstallments.filter((item) => !LEGACY_DEMO_INSTALLMENT_IDS.has(item.id)));
        setSubscriptionItems(storedSubscriptions.filter((item) => !LEGACY_DEMO_SUBSCRIPTION_IDS.has(item.id)));
        setBillingOccurrences(validOccurrences);
      }
      if (shouldMigrate && active) {
        try {
          await Promise.all([
            AsyncStorage.setItem(ENTRIES_KEY, JSON.stringify(updatedEntries)),
            AsyncStorage.setItem(INCOME_CATEGORY_MIGRATION_KEY, "done"),
          ]);
        } catch {
          blockedStorageKeysRef.current.add(ENTRIES_KEY);
          blockedStorageKeysRef.current.add(INCOME_CATEGORY_MIGRATION_KEY);
          setStorageWarning("本機帳本分類更新無法保存；請先匯出有效備份並確認瀏覽器可用空間，再繼續記帳。");
        }
      }
      if (!active) return;
      if (failedKeys.size > 0) {
        setStorageWarning("本機帳本資料有部分無法讀取，原資料已保留且不會被空值覆寫。請先使用有效備份還原；修復前自動扣款已暫停。");
      }
      setIsLoaded(true);
    };
    void load();
    return () => { active = false; };
  }, []);

  const persist = (key: string, value: string) => {
    if (blockedStorageKeysRef.current.has(key)) return;
    void AsyncStorage.setItem(key, value).catch(() => {
      blockedStorageKeysRef.current.add(key);
      setStorageWarning("本機儲存失敗，這次變更可能尚未保存；請先確認備份與瀏覽器可用空間，再繼續記帳。");
    });
  };

  useEffect(() => {
    if (!isLoaded) return;
    persist(ENTRIES_KEY, JSON.stringify(entries));
  }, [entries, isLoaded]);
  useEffect(() => {
    if (!isLoaded) return;
    persist(SETTLEMENTS_KEY, JSON.stringify(settlements));
  }, [isLoaded, settlements]);
  useEffect(() => {
    if (!isLoaded) return;
    persist(INSTALLMENTS_KEY, JSON.stringify(installmentItems));
  }, [installmentItems, isLoaded]);
  useEffect(() => {
    if (!isLoaded) return;
    persist(SUBSCRIPTIONS_KEY, JSON.stringify(subscriptionItems));
  }, [isLoaded, subscriptionItems]);
  useEffect(() => {
    if (!isLoaded) return;
    persist(BILLING_OCCURRENCES_KEY, JSON.stringify(billingOccurrences));
  }, [billingOccurrences, isLoaded]);

  useEffect(() => {
    if (!isLoaded || blockedStorageKeysRef.current.size > 0) return;
    const month = billingCheckDate.slice(0, 7);
    const monthParts = month.split("-").map(Number);
    const lastDay = new Date(monthParts[0], monthParts[1], 0).getDate();
    const today = billingCheckDate;
    const dueDate = (day: number) => `${month}-${String(Math.min(Math.max(1, day), lastDay)).padStart(2, "0")}`;
    const loggedExpenses = new Set(entries
      .filter((entry) => entry.type === "expense" && monthKey(entry.date) === month)
      .map((entry) => `${entry.title.trim().toLocaleLowerCase()}\u001f${Math.abs(entry.amount)}`));
    const currentEntryIds = new Set(entries.map((entry) => entry.id));
    const newlyHandled: string[] = [];
    const newEntries: FinanceEntry[] = [];
    const paidInstallmentIds = new Set<string>();

    const handleOccurrence = (occurrenceId: string, entry: FinanceEntry) => {
      if (handledBillingRef.current.has(occurrenceId)) return false;
      handledBillingRef.current.add(occurrenceId);
      newlyHandled.push(occurrenceId);
      const expenseKey = `${entry.title.trim().toLocaleLowerCase()}\u001f${Math.abs(entry.amount)}`;
      if (!loggedExpenses.has(expenseKey) && !currentEntryIds.has(entry.id)) newEntries.push(entry);
      return !currentEntryIds.has(entry.id);
    };

    subscriptionItems.forEach((item) => {
      const date = dueDate(item.dueDay);
      if (date > today || item.amount <= 0) return;
      const occurrenceId = `${month}:subscription:${item.id}`;
      handleOccurrence(occurrenceId, {
        id: `auto-subscription-${item.id}-${month}`,
        type: "expense",
        title: item.title,
        category: "固定訂閱",
        amount: Math.abs(item.amount),
        date,
      });
    });

    installmentItems.forEach((item) => {
      const date = dueDate(item.dueDay);
      if (date > today || item.monthlyAmount <= 0 || item.paid >= item.totalTerms) return;
      const occurrenceId = `${month}:installment:${item.id}`;
      if (handleOccurrence(occurrenceId, {
        id: `auto-installment-${item.id}-${month}`,
        type: "expense",
        title: item.title,
        category: "分期付款",
        amount: Math.abs(item.monthlyAmount),
        date,
      })) paidInstallmentIds.add(item.id);
    });

    if (newlyHandled.length > 0) {
      setBillingOccurrences((current) => [...new Set([...current, ...newlyHandled])]);
    }
    if (newEntries.length > 0) {
      setEntries((current) => {
        const ids = new Set(current.map((entry) => entry.id));
        const additions = newEntries.filter((entry) => !ids.has(entry.id));
        return additions.length > 0 ? [...additions, ...current] : current;
      });
    }
    if (paidInstallmentIds.size > 0) {
      setInstallmentItems((current) => current.map((item) => paidInstallmentIds.has(item.id)
        ? { ...item, paid: Math.min(item.totalTerms, item.paid + 1) }
        : item));
    }
  }, [billingCheckDate, billingOccurrences, entries, installmentItems, isLoaded, subscriptionItems]);

  useEffect(() => {
    if (!isLoaded) return;
    const historicMonths = [...new Set(entries.map((entry) => monthKey(entry.date)))].filter((item) => item < activeMonth);
    const unseen = historicMonths.filter((item) => !settlements.some((settlement) => settlement.month === item));
    const newlyClosed = unseen.map((month) => {
      const monthEntries = entries.filter((entry) => monthKey(entry.date) === month);
      const values = summarize(monthEntries);
      return { month, closedAt: new Date().toISOString(), entries: monthEntries.length, income: values.totalIncome, expense: values.expenses };
    });
    const refreshed = settlements.map((settlement) => {
      const monthEntries = entries.filter((entry) => monthKey(entry.date) === settlement.month);
      const values = summarize(monthEntries);
      return { ...settlement, entries: monthEntries.length, income: values.totalIncome, expense: values.expenses };
    });
    const nextSettlements = [...refreshed, ...newlyClosed].sort((a, b) => b.month.localeCompare(a.month));
    const changed = nextSettlements.length !== settlements.length || nextSettlements.some((settlement, index) => {
      const current = settlements[index];
      return !current
        || current.month !== settlement.month
        || current.closedAt !== settlement.closedAt
        || current.entries !== settlement.entries
        || current.income !== settlement.income
        || current.expense !== settlement.expense;
    });
    if (changed) setSettlements(nextSettlements);
  }, [activeMonth, entries, isLoaded, settlements]);

  const activeEntries = useMemo(() => entries.filter((entry) => monthKey(entry.date) === activeMonth).sort((a, b) => b.date.localeCompare(a.date)), [activeMonth, entries]);
  const summary = useMemo<FinanceSummary>(() => {
    const values = summarize(activeEntries);
    const installmentCommitment = installmentItems.reduce((total, item) => total + (item.paid < item.totalTerms ? item.monthlyAmount : 0), 0);
    const subscriptionCommitment = subscriptionItems.reduce((total, item) => total + item.amount, 0);
    return { ...values, installmentCommitment, subscriptionCommitment, fixedCommitment: installmentCommitment + subscriptionCommitment };
  }, [activeEntries, installmentItems, subscriptionItems]);
  const monthlySeries = useMemo(() => recentMonthKeys(activeMonth).map((month) => {
    const values = summarize(entries.filter((entry) => monthKey(entry.date) === month));
    return { month, income: values.totalIncome, expense: values.expenses };
  }), [activeMonth, entries]);

  const rememberEntryState = () => {
    const history = pushUndoSnapshot(undoHistoryRef.current, { entries, installments: installmentItems });
    undoHistoryRef.current = history;
    setUndoAvailable(history.length);
  };
  const undoLastEntryChange = () => {
    const result = takeLastUndoSnapshot(undoHistoryRef.current);
    undoHistoryRef.current = result.history;
    if (!result.snapshot) return;
    setEntries(result.snapshot.entries);
    setInstallmentItems(result.snapshot.installments);
    setUndoAvailable(result.history.length);
  };

  const addEntry = (entry: EntryDraft) => {
    if (entry.type === "stock-profit") {
      const existing = entries.find((current) => current.type === "stock-profit" && monthKey(current.date) === monthKey(entry.date));
      if (existing) {
        if (existing.amount === entry.amount) return;
        rememberEntryState();
        setEntries((current) => current.map((item) => item.id === existing.id ? { ...item, amount: entry.amount } : item));
        return;
      }
    }
    rememberEntryState();
    setEntries((current) => [{ ...entry, id: createId(entry.type) }, ...current]);
  };
  const appendEntries = (drafts: EntryDraft[]) => {
    const next = [...entries];
    const known = new Set(next.map(transactionKey));
    const handledStockMonths = new Set<string>();
    let added = 0;
    let updated = 0;
    let skipped = 0;
    drafts.forEach((draft) => {
      const key = transactionKey(draft);
      if (known.has(key)) {
        skipped += 1;
        return;
      }
      if (draft.type === "stock-profit") {
        const month = monthKey(draft.date);
        if (handledStockMonths.has(month)) {
          skipped += 1;
          return;
        }
        handledStockMonths.add(month);
        const existingIndex = next.findIndex((entry) => entry.type === "stock-profit" && monthKey(entry.date) === month);
        if (existingIndex >= 0) {
          const existing = next[existingIndex];
          next[existingIndex] = { ...existing, amount: draft.amount };
          known.add(transactionKey(next[existingIndex]));
          updated += 1;
          return;
        }
      }
      const addition = { ...draft, id: createId(draft.type) };
      next.unshift(addition);
      added += 1;
    });
    if (added > 0 || updated > 0) {
      rememberEntryState();
      setEntries(next);
    }
    return { added, updated, skipped };
  };
  const updateEntry = (id: string, entry: EntryDraft) => {
    const existing = entries.find((currentEntry) => currentEntry.id === id);
    if (!existing) return;
    const unchanged = (Object.keys(entry) as (keyof EntryDraft)[]).every((key) => existing[key] === entry[key]);
    if (unchanged) return;
    rememberEntryState();
    setEntries((current) => current.map((currentEntry) => currentEntry.id === id ? { ...entry, id } : currentEntry));
  };
  const deleteEntry = (id: string) => {
    if (!entries.some((entry) => entry.id === id)) return;
    const paidInstallment = installmentItems.find((item) => id.startsWith(`auto-installment-${item.id}-`));
    rememberEntryState();
    if (paidInstallment) {
      setInstallmentItems((current) => current.map((item) => item.id === paidInstallment.id
        ? { ...item, paid: Math.max(0, item.paid - 1) }
        : item));
    }
    setEntries((current) => current.filter((entry) => entry.id !== id));
  };
  const addInstallment = (item: InstallmentDraft) => setInstallmentItems((current) => [...current, { ...item, id: createId("installment") }]);
  const updateInstallment = (id: string, item: InstallmentDraft) => setInstallmentItems((current) => current.map((entry) => entry.id === id ? { ...item, id } : entry));
  const deleteInstallment = (id: string) => setInstallmentItems((current) => current.filter((entry) => entry.id !== id));
  const addSubscription = (item: SubscriptionDraft) => setSubscriptionItems((current) => [...current, { ...item, id: createId("subscription") }]);
  const updateSubscription = (id: string, item: SubscriptionDraft) => setSubscriptionItems((current) => current.map((entry) => entry.id === id ? { ...item, id } : entry));
  const deleteSubscription = (id: string) => setSubscriptionItems((current) => current.filter((entry) => entry.id !== id));
  const replaceWithBackup = async (backup: FullBackup) => {
    const replacements: [string, string][] = [
      [ENTRIES_KEY, JSON.stringify(backup.entries)],
      [SETTLEMENTS_KEY, JSON.stringify(backup.settlements)],
      [INSTALLMENTS_KEY, JSON.stringify(backup.installments)],
      [SUBSCRIPTIONS_KEY, JSON.stringify(backup.subscriptions)],
      [BILLING_OCCURRENCES_KEY, JSON.stringify(backup.billingOccurrences)],
      [INCOME_CATEGORY_MIGRATION_KEY, "done"],
    ];
    let previous: (string | null)[];
    try {
      previous = await Promise.all(replacements.map(([key]) => AsyncStorage.getItem(key)));
    } catch {
      throw new Error("無法完整讀取目前帳本；匯入已取消，原資料未變更。");
    }
    const written: number[] = [];
    try {
      for (const [index, [key, value]] of replacements.entries()) {
        await AsyncStorage.setItem(key, value);
        written.push(index);
      }
    } catch {
      let rollbackFailed = false;
      for (const index of written.reverse()) {
        const [key] = replacements[index];
        try {
          if (previous[index] === null) await AsyncStorage.removeItem(key);
          else await AsyncStorage.setItem(key, previous[index]!);
        } catch {
          rollbackFailed = true;
          blockedStorageKeysRef.current.add(key);
        }
      }
      if (rollbackFailed) {
        replacements.forEach(([key]) => blockedStorageKeysRef.current.add(key));
        setStorageWarning("備份匯入中斷，且部分原始資料無法自動回復；請勿重新整理頁面，先保留原備份並聯絡支援。");
        throw new Error("匯入中斷，部分原始資料無法自動回復；請勿重新整理頁面。原始備份仍保留在您的裝置。");
      }
      throw new Error("匯入失敗，已回復原本帳本資料，請稍後再試。");
    }
    blockedStorageKeysRef.current.clear();
    handledBillingRef.current = new Set(backup.billingOccurrences);
    setStorageWarning("");
    setEntries(backup.entries);
    setSettlements(backup.settlements);
    setInstallmentItems(backup.installments);
    setSubscriptionItems(backup.subscriptions);
    setBillingOccurrences(backup.billingOccurrences);
    undoHistoryRef.current = [];
    setUndoAvailable(0);
  };

  const date = new Date();
  const daysInCurrentMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const monthProgress = Math.round((date.getDate() / daysInCurrentMonth) * 100);
  const automaticCloseMessage = `每月 1 日啟動時，會自動結算上個月。`;

  const value = useMemo(() => ({
    entries,
    activeEntries,
    summary,
    monthlySeries,
    activeMonth,
    activeMonthLabel: monthLabel(activeMonth),
    monthProgress,
    automaticCloseMessage,
    settlements,
    isLoaded,
    storageWarning,
    addEntry,
    appendEntries,
    updateEntry,
    deleteEntry,
    undoAvailable,
    undoLastEntryChange,
    installments: installmentItems,
    subscriptions: subscriptionItems,
    addInstallment,
    updateInstallment,
    deleteInstallment,
    addSubscription,
    updateSubscription,
    deleteSubscription,
    billingOccurrences,
    replaceWithBackup,
  }), [activeEntries, activeMonth, addEntry, appendEntries, automaticCloseMessage, billingOccurrences, deleteEntry, entries, isLoaded, installmentItems, monthProgress, monthlySeries, replaceWithBackup, settlements, storageWarning, subscriptionItems, summary, undoAvailable, undoLastEntryChange, updateEntry]);

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance() {
  const context = useContext(FinanceContext);
  if (!context) throw new Error("useFinance 必須在 FinanceProvider 中使用");
  return context;
}

export const entryTypeOrder = Object.keys(entryMeta) as EntryType[];
