import type { FinanceEntry, Installment, Subscription } from "./finance-data";

export type Settlement = { month: string; closedAt: string; entries: number; income: number; expense: number };

/** 完整帳本：保留每筆 id 與自動扣款紀錄，還原後不會重複扣款或重算分期期數。 */
export type FullBackup = {
  entries: FinanceEntry[];
  installments: Installment[];
  subscriptions: Subscription[];
  settlements: Settlement[];
  billingOccurrences: string[];
};

const FORMAT = "jizhang-backup";
const VERSION = 1;
const ENTRY_TYPES = ["freelance", "stock-profit", "stock-withdrawal", "expense"];

export function serializeFullBackup(data: FullBackup, exportedAt = new Date()) {
  return JSON.stringify({ format: FORMAT, version: VERSION, exportedAt: exportedAt.toISOString(), ...data });
}

export function looksLikeFullBackup(source: string) {
  return source.replace(/^\uFEFF/, "").trimStart().startsWith("{");
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const hasStrings = (item: Record<string, unknown>, keys: string[]) => keys.every((key) => typeof item[key] === "string");
const hasNumbers = (item: Record<string, unknown>, keys: string[]) => keys.every((key) => Number.isFinite(item[key]));

function list<T>(value: unknown, valid: (item: Record<string, unknown>) => boolean): T[] {
  if (!Array.isArray(value) || !value.every((item) => isRecord(item) && valid(item))) {
    throw new Error("備份內容不完整或已損壞；目前帳本沒有變動。");
  }
  return value as T[];
}

function listWithIds<T extends { id: string }>(value: unknown, valid: (item: Record<string, unknown>) => boolean): T[] {
  const items = list<T>(value, (item) => typeof item.id === "string" && valid(item));
  if (new Set(items.map((item) => item.id)).size !== items.length) throw new Error("備份裡有重複的資料編號；目前帳本沒有變動。");
  return items;
}

export function parseFullBackup(source: string): FullBackup {
  let data: unknown;
  try {
    data = JSON.parse(source.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("這份備份檔不完整，無法讀取；目前帳本沒有變動。");
  }
  if (!isRecord(data) || data.format !== FORMAT) throw new Error("這不是記帳的備份檔。");
  if (data.version !== VERSION) throw new Error("這份備份來自較新的版本，請先重新開啟記帳再試。");
  if (!Array.isArray(data.billingOccurrences) || !data.billingOccurrences.every((item) => typeof item === "string")) {
    throw new Error("備份內容不完整或已損壞；目前帳本沒有變動。");
  }
  return {
    entries: listWithIds<FinanceEntry>(data.entries, (item) => hasStrings(item, ["title", "category"])
      && ENTRY_TYPES.includes(item.type as string)
      && typeof item.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item.date)
      && hasNumbers(item, ["amount"])
      && (item.note === undefined || typeof item.note === "string")),
    installments: listWithIds<Installment>(data.installments, (item) => hasStrings(item, ["title", "merchant"]) && hasNumbers(item, ["total", "monthlyAmount", "paid", "totalTerms", "dueDay"])),
    subscriptions: listWithIds<Subscription>(data.subscriptions, (item) => hasStrings(item, ["title", "cycle", "accent"]) && hasNumbers(item, ["amount", "dueDay"])),
    settlements: list<Settlement>(data.settlements, (item) => hasStrings(item, ["month", "closedAt"]) && hasNumbers(item, ["entries", "income", "expense"])),
    billingOccurrences: data.billingOccurrences as string[],
  };
}
