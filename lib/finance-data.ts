export type EntryType = "freelance" | "stock-profit" | "stock-withdrawal" | "expense";

export type FinanceEntry = {
  id: string;
  type: EntryType;
  title: string;
  category: string;
  amount: number;
  date: string;
  note?: string;
};

export type Installment = {
  id: string;
  title: string;
  merchant: string;
  total: number;
  monthlyAmount: number;
  paid: number;
  totalTerms: number;
  dueDay: number;
};

export type Subscription = {
  id: string;
  title: string;
  cycle: string;
  amount: number;
  dueDay: number;
  accent: string;
};

export const entryMeta: Record<EntryType, { label: string; shortLabel: string; accent: string; soft: string; defaultCategory: string }> = {
  freelance: { label: "工作收入", shortLabel: "收入", accent: "#2F766D", soft: "#E3F0EB", defaultCategory: "接案收入" },
  "stock-profit": { label: "股票已實現損益", shortLabel: "股票損益", accent: "#B1792B", soft: "#F7EAD3", defaultCategory: "已實現損益" },
  "stock-withdrawal": { label: "股票帳戶提領", shortLabel: "股票提領", accent: "#8B5D3C", soft: "#F2E5DA", defaultCategory: "證券轉出" },
  expense: { label: "日常支出", shortLabel: "支出", accent: "#874C4C", soft: "#F5E4E1", defaultCategory: "餐飲" },
};

export const seedEntries: FinanceEntry[] = [];
export const installments: Installment[] = [];
export const subscriptions: Subscription[] = [];

export function formatMoney(value: number, withSign = false) {
  const sign = withSign ? (value >= 0 ? "+" : "−") : value < 0 ? "−" : "";
  return `${sign}$${Math.abs(Math.round(value)).toLocaleString("zh-TW")}`;
}

export function dateLabel(date: string) {
  const [, month, day] = date.split("-");
  return `${Number(month)}/${Number(day)}`;
}

export function monthKey(date: string | Date) {
  const value = typeof date === "string" ? new Date(`${date}T12:00:00`) : date;
  const month = `${value.getMonth() + 1}`.padStart(2, "0");
  return `${value.getFullYear()}-${month}`;
}

export function monthLabel(key: string) {
  const [year, month] = key.split("-");
  return `${year} 年 ${Number(month)} 月`;
}

export function shortMonthLabel(key: string) {
  return `${Number(key.split("-")[1])}月`;
}

export function recentMonthKeys(activeMonth: string, count = 6) {
  const [year, month] = activeMonth.split("-").map(Number);
  return Array.from({ length: count }, (_, index) => {
    const value = new Date(year, month - count + index, 1);
    return monthKey(value);
  });
}
