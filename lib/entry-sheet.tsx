import { createContext, useContext } from "react";

import type { FinanceEntry } from "@/lib/finance-data";

/** 讓任何頁面都能開啟記帳表單：不帶參數為新增，帶入帳目為編輯。 */
export const EntrySheetContext = createContext<(entry?: FinanceEntry) => void>(() => {});

export function useOpenEntrySheet() {
  return useContext(EntrySheetContext);
}
