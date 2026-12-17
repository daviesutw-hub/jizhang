import "@/global.css";
import { useEffect } from "react";

import WebApp from "@/app/web-app";
import { FinanceProvider } from "@/lib/finance-store";
import { initManusRuntime } from "@/lib/_core/manus-runtime";
import { ThemeProvider } from "@/lib/theme-provider";
import { WebRouter } from "@/lib/web-router";

export default function RootLayout() {
  useEffect(() => {
    initManusRuntime();
  }, []);

  return (
    <ThemeProvider>
      <FinanceProvider>
        <WebRouter><WebApp /></WebRouter>
      </FinanceProvider>
    </ThemeProvider>
  );
}
