import type { FinanceEntry } from "@/lib/finance-data";

/** 由網址參數或剪貼簿帶進來、要預先填入「記一筆」的內容。 */
export type EntryPrefill = {
  amount?: number;
  title?: string;
  category?: string;
  /** 從哪裡來，用來顯示提示。 */
  source?: "link" | "clipboard";
};

/** 「NT$1,234.00」「$120」「120」→ 1234 / 120；找不到數字回傳 undefined。 */
export function parseAmount(raw: string | null | undefined): number | undefined {
  if (!raw) return undefined;
  const match = raw.replace(/，/g, ",").match(/\d[\d,]*(?:\.\d+)?/);
  if (!match) return undefined;
  const value = Math.round(Math.abs(Number(match[0].replace(/,/g, ""))));
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

const keywordCategories: [string, RegExp][] = [
  ["交通", /停車|嘟嘟房|車旅|台灣聯通|俥|加油|中油|台塑石油|全國加油|高鐵|台鐵|臺鐵|捷運|metro|uber(?!\s*eats)|計程車|taxi|youbike|irent|gogoro|悠遊|一卡通|etag|遠通/i],
  ["餐飲", /foodpanda|uber\s*eats|7-?eleven|統一超商|全家|familymart|萊爾富|hi-?life|ok\s*mart|星巴克|starbucks|路易莎|louisa|cama|85度c|麥當勞|mcdonald|肯德基|kfc|摩斯|mos burger|漢堡王|八方雲集|四海遊龍|迷客夏|50嵐|可不可|清心|茶|咖啡|coffee|cafe|café|餐|食|飯|麵|鍋|飲|早午|早餐|便當|烘焙|麵包|bakery|壽司|燒肉|拉麵|小吃/i],
  ["居住", /台電|台灣電力|自來水|瓦斯|欣.*天然氣|管理費|房租|中華電信|台灣大哥大|遠傳|亞太電信|台灣之星/i],
  ["購物", /全聯|家樂福|carrefour|costco|好市多|ikea|宜家|momo|蝦皮|shopee|pchome|uniqlo|zara|屈臣氏|watsons|康是美|cosmed|寶雅|大創|daiso|無印|muji|誠品|百貨|漢神|新光三越|遠百|sogo|微風|outlet|小北|特力屋|nitori|宜得利/i],
];

/** 依店名猜分類：先找自己過去用過同名帳目的分類，再用關鍵字。 */
export function guessCategory(merchant: string, entries: FinanceEntry[] = []): string | undefined {
  const name = merchant.trim().toLowerCase();
  if (!name) return undefined;
  const past = [...entries]
    .filter((entry) => entry.type === "expense")
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .find((entry) => {
      const title = entry.title.trim().toLowerCase();
      return title.length >= 2 && (title === name || name.includes(title) || title.includes(name));
    });
  if (past) return past.category;
  return keywordCategories.find(([, pattern]) => pattern.test(merchant))?.[0];
}

/** 讀網址上的 ?add=1&amount=…&merchant=…；不是記帳連結時回傳 null。 */
export function prefillFromParams(params: URLSearchParams): EntryPrefill | null {
  const hasAdd = params.has("add");
  const amount = parseAmount(params.get("amount"));
  const title = (params.get("merchant") ?? params.get("title") ?? params.get("name") ?? "").trim();
  if (!hasAdd && amount === undefined && !title) return null;
  const category = (params.get("category") ?? "").trim();
  return { amount, title: title || undefined, category: category || undefined, source: "link" };
}

/**
 * 解析捷徑複製到剪貼簿的文字，例如「記帳 NT$120.00 全家便利商店」或分行的「120\n全家」。
 * 第一個數字當金額，其餘文字當店名。沒有金額時回傳 null。
 */
export function prefillFromText(text: string): EntryPrefill | null {
  const cleaned = text.replace(/^\s*記帳[:：|｜\s]*/, "");
  const amountMatch = cleaned.match(/(?:NT\s*\$|NTD|TWD|\$|＄)?\s*\d[\d,，]*(?:\.\d+)?\s*(?:元|NTD|TWD)?/i);
  const amount = parseAmount(amountMatch?.[0]);
  if (amount === undefined || !amountMatch) return null;
  const title = cleaned
    .replace(amountMatch[0], " ")
    .split(/[\n|｜]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);
  return { amount, title: title || undefined, source: "clipboard" };
}

/** 是否從主畫面打開（而不是在 Safari 分頁裡）。 */
export function isStandalone() {
  if (typeof window === "undefined") return true;
  return window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}
