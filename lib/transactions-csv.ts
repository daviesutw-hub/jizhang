import type { EntryType, FinanceEntry } from "@/lib/finance-data";

export type CsvEntryDraft = Omit<FinanceEntry, "id">;

const typeLabels: Record<EntryType, string> = {
  freelance: "收入",
  expense: "支出",
  "stock-profit": "股票損益",
  "stock-withdrawal": "投資提領",
};

function parseRows(source: string): string[][] {
  const input = source.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quoted) {
      if (char === '"' && input[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"' && cell.length === 0) {
      quoted = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[index + 1] === "\n") index += 1;
      row.push(cell);
      if (row.some((value) => value.trim() !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  if (quoted) throw new Error("CSV 引號格式不完整，請確認檔案內容。");
  row.push(cell);
  if (row.some((value) => value.trim() !== "")) rows.push(row);
  return rows;
}

function normalizeHeader(value: string) {
  return value.trim().toLocaleLowerCase().replace(/[\s_\-]/g, "");
}

function findColumn(headers: string[], names: string[]) {
  const accepted = new Set(names.map(normalizeHeader));
  return headers.findIndex((header) => accepted.has(normalizeHeader(header)));
}

function parseEntryType(value: string): EntryType | null {
  const normalized = value.trim().toLocaleLowerCase();
  if (["支出", "expense"].includes(normalized)) return "expense";
  if (["收入", "接案收入", "freelance", "income"].includes(normalized)) return "freelance";
  if (["股票損益", "投資損益", "stock-profit", "investment"].includes(normalized)) return "stock-profit";
  if (["投資提領", "股票提領", "stock-withdrawal", "withdrawal"].includes(normalized)) return "stock-withdrawal";
  return null;
}

function normalizeDate(value: string) {
  const match = value.trim().match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return `${match[1]}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export type CsvSubscriptionDraft = { title: string; amount: number; dueDay: number };
const SUBSCRIPTION_TYPES = new Set(["固定訂閱", "固定支出", "subscription"]);

/** 帳目之外，也讀取「類型＝固定訂閱」的列，當作固定訂閱設定（日期的「日」為每月扣款日）。 */
export function parseCsvBundle(source: string): { entries: CsvEntryDraft[]; subscriptions: CsvSubscriptionDraft[] } {
  const rows = parseRows(source);
  const headers = rows[0] ?? [];
  const typeColumn = findColumn(headers, ["類型", "type", "交易類型"]);
  const subscriptionRows = typeColumn >= 0 ? rows.slice(1).filter((row) => SUBSCRIPTION_TYPES.has((row[typeColumn] ?? "").trim().toLowerCase())) : [];
  const entryRows = typeColumn >= 0 ? rows.slice(1).filter((row) => !SUBSCRIPTION_TYPES.has((row[typeColumn] ?? "").trim().toLowerCase())) : rows.slice(1);
  const titleColumn = findColumn(headers, ["帳目名稱", "title", "項目名稱", "名稱", "merchant"]);
  const amountColumn = findColumn(headers, ["金額", "amount"]);
  const dateColumn = findColumn(headers, ["日期", "date", "發生日期"]);
  const subscriptions = subscriptionRows.map((row) => {
    const title = (row[titleColumn] ?? "").trim();
    const amount = Math.abs(Number((row[amountColumn] ?? "").replace(/[,$\sNT＄]/g, "")));
    const date = normalizeDate(row[dateColumn] ?? "");
    const dueDay = date ? Number(date.slice(8, 10)) : NaN;
    if (!title || !amount || !Number.isFinite(dueDay)) throw new Error(`固定訂閱「${title || "未命名"}」的名稱、金額或日期無法辨識。`);
    return { title, amount, dueDay };
  });
  const entries = entryRows.length ? parseTransactionsCsv([headers, ...entryRows].map((row) => row.map((cell) => /[",\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell).join(",")).join("\n")) : [];
  if (!entries.length && !subscriptions.length) throw new Error("CSV 沒有可匯入的資料。");
  return { entries, subscriptions };
}

export function parseTransactionsCsv(source: string): CsvEntryDraft[] {
  const rows = parseRows(source);
  if (rows.length < 2) throw new Error("CSV 沒有可匯入的帳目資料。");
  const headers = rows[0];
  const columns = {
    date: findColumn(headers, ["日期", "date", "發生日期"]),
    type: findColumn(headers, ["類型", "type", "交易類型"]),
    category: findColumn(headers, ["分類", "category", "大分類"]),
    title: findColumn(headers, ["帳目名稱", "title", "項目名稱", "名稱", "merchant"]),
    amount: findColumn(headers, ["金額", "amount"]),
    note: findColumn(headers, ["備註", "note"]),
  };
  const required = [columns.date, columns.type, columns.category, columns.title, columns.amount];
  if (required.some((column) => column < 0)) {
    throw new Error("CSV 標題列需包含：日期、類型、分類、帳目名稱、金額；備註可留空。");
  }

  return rows.slice(1).map((row, index) => {
    const rowNumber = index + 2;
    if (row.length > headers.length && columns.title >= 0 && columns.amount > columns.title) {
      const extraTitleCells = row.length - headers.length;
      const titleEnd = columns.title + extraTitleCells + 1;
      row = [...row.slice(0, columns.title), row.slice(columns.title, titleEnd).join(","), ...row.slice(titleEnd)];
    }
    const date = normalizeDate(row[columns.date] ?? "");
    const type = parseEntryType(row[columns.type] ?? "");
    const category = (row[columns.category] ?? "").trim();
    const title = (row[columns.title] ?? "").trim();
    const rawAmount = (row[columns.amount] ?? "").replace(/[,$\sNT＄]/g, "");
    const parsedAmount = Number(rawAmount);
    if (!date || !type || !category || !title || !rawAmount || !Number.isFinite(parsedAmount)) {
      throw new Error(`第 ${rowNumber} 列的日期、類型、分類、帳目名稱或金額無法辨識。`);
    }
    const amount = type === "expense" || type === "stock-withdrawal" ? Math.abs(parsedAmount) : parsedAmount;
    const note = columns.note >= 0 ? (row[columns.note] ?? "").trim() : "";
    return { date, type, category, title, amount, ...(note ? { note } : {}) };
  });
}

export function transactionKey(entry: Omit<FinanceEntry, "id"> | FinanceEntry) {
  return [
    entry.date,
    entry.type,
    entry.category.trim().toLocaleLowerCase(),
    entry.title.trim().toLocaleLowerCase(),
    String(entry.amount),
    (entry.note ?? "").trim().toLocaleLowerCase(),
  ].join("\u001f");
}

function escapeCell(value: string) {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function escapeTextCell(value: string) {
  const safeValue = /^[\u0000-\u0020\uFEFF]*[=+\-@]/.test(value) ? `'${value}` : value;
  return escapeCell(safeValue);
}

export function serializeTransactionsCsv(entries: FinanceEntry[]) {
  const headers = ["日期", "類型", "分類", "帳目名稱", "金額", "備註"];
  const rows = [...entries]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((entry) => [entry.date, typeLabels[entry.type], entry.category, entry.title, String(entry.amount), entry.note ?? ""]);
  return [headers, ...rows].map((row) => row.map((value, index) => index === 4 ? escapeCell(value) : escapeTextCell(value)).join(",")).join("\r\n");
}
