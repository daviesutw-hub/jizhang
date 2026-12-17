import * as XLSX from "xlsx";

import type { EntryType, FinanceEntry, Installment, Subscription } from "@/lib/finance-data";

export type BackupImport = {
  entries: FinanceEntry[];
  installments: Installment[];
  subscriptions: Subscription[];
  fileName: string;
  period: string;
  counts: Record<EntryType, number>;
};

function text(value: unknown) {
  return value === null || value === undefined ? "" : String(value).trim();
}

function amount(value: unknown) {
  if (typeof value === "number") return value;
  const normalized = text(value).replace(/[,$\s]/g, "");
  const result = Number(normalized);
  return normalized && Number.isFinite(result) ? result : Number.NaN;
}

function normalizedDate(year: number, month: number, day: number) {
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (!Number.isInteger(year) || year < 1 || year > 9999 || !Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(day) || day < 1 || day > daysInMonth[month - 1]) return "";
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function dateString(value: unknown) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return normalizedDate(value.getFullYear(), value.getMonth() + 1, value.getDate());
  }
  const stringValue = text(value);
  const match = stringValue.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (match) return normalizedDate(Number(match[1]), Number(match[2]), Number(match[3]));
  if (typeof value === "number") {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed) return normalizedDate(parsed.y, parsed.m, parsed.d);
  }
  return "";
}

function categoryLabel(major: string, minor: string) {
  if (major && minor && major !== minor) return `${major}・${minor}`;
  return minor || major || "未分類";
}

function entryType(value: string): EntryType | null {
  if (value === "income") return "freelance";
  if (value === "expense") return "expense";
  if (value === "investment") return "stock-profit";
  if (value === "withdrawal") return "stock-withdrawal";
  return null;
}

function enabled(value: unknown) {
  const normalized = text(value).toLowerCase();
  return !normalized || ["是", "true", "1", "yes", "啟用"].includes(normalized);
}

function rowsFromSheet(workbook: XLSX.WorkBook, sheetName: string) {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) throw new Error(`備份缺少「${sheetName}」工作表。`);
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "", raw: true });
}

export function parseBackupWorkbook(data: ArrayBuffer, fileName: string): BackupImport {
  const workbook = XLSX.read(data, { type: "array", cellDates: true });
  const sourceRows = rowsFromSheet(workbook, "帳務紀錄");
  if (sourceRows.length === 0) throw new Error("「帳務紀錄」工作表裡沒有帳目。");

  const counts: Record<EntryType, number> = { freelance: 0, "stock-profit": 0, "stock-withdrawal": 0, expense: 0 };
  const entries: FinanceEntry[] = [];
  const seenIds = new Set<string>();

  sourceRows.forEach((row, index) => {
    const sourceId = text(row["編號"]);
    const id = sourceId ? `backup-${sourceId}` : `backup-row-${index + 1}`;
    const date = dateString(row["發生日期"]);
    const type = entryType(text(row["類型"]));
    const value = amount(row["金額"]);
    if (!date || !type || !Number.isFinite(value)) {
      throw new Error(`第 ${index + 2} 列的日期、類型或金額無法辨識；尚未更動目前帳本。`);
    }
    if (seenIds.has(id)) throw new Error(`備份中的編號「${sourceId}」重複；尚未更動目前帳本。`);
    seenIds.add(id);

    const major = text(row["大分類"]);
    const minor = text(row["細分類"]);
    const name = text(row["項目名稱"]);
    const account = text(row["帳戶"]);
    const originalNote = text(row["備註"]);
    const noteParts = [originalNote, account ? `帳戶：${account}` : "", text(row["固定收支來源編號"]) ? `固定收支來源編號：${text(row["固定收支來源編號"])}` : ""].filter(Boolean);
    entries.push({
      id,
      type,
      title: name || `${major || minor || "未命名"}紀錄`,
      category: categoryLabel(major, minor),
      amount: value,
      date,
      ...(noteParts.length ? { note: noteParts.join("｜") } : {}),
    });
    counts[type] += 1;
  });

  const dates = entries.map((entry) => entry.date).sort();
  const subscriptions: Subscription[] = rowsFromSheet(workbook, "固定收支")
    .filter((row) => enabled(row["啟用"]) && text(row["類型"]) === "expense")
    .map((row, index) => {
      const dueDay = Math.max(1, Math.min(31, Math.round(amount(row["每月日期"]))));
      const value = amount(row["金額"]);
      const title = text(row["名稱"]);
      if (!title || !Number.isFinite(value) || value < 0 || !Number.isFinite(dueDay)) {
        throw new Error(`固定收支第 ${index + 2} 列的名稱、金額或扣款日無法辨識；尚未更動目前帳本。`);
      }
      return {
        id: `backup-fixed-${text(row["編號"]) || index + 1}`,
        title,
        cycle: `每月 ${dueDay} 日`,
        amount: value,
        dueDay,
        accent: ["#2F766D", "#B1792B", "#8B5D3C", "#3567A7"][index % 4],
      };
    });

  return {
    entries,
    installments: [],
    subscriptions,
    fileName,
    period: `${dates[0]} 至 ${dates[dates.length - 1]}`,
    counts,
  };
}
