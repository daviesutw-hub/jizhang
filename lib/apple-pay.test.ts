import { describe, expect, it } from "vitest";
import { guessCategory, parseAmount, prefillFromParams, prefillFromText } from "./apple-pay";

describe("apple pay prefill", () => {
  it("parses amounts", () => {
    expect(parseAmount("NT$1,234.00")).toBe(1234);
    expect(parseAmount("$120")).toBe(120);
    expect(parseAmount("abc")).toBeUndefined();
  });
  it("parses clipboard text", () => {
    expect(prefillFromText("記帳 NT$120.00 全家便利商店")).toMatchObject({ amount: 120, title: "全家便利商店" });
    expect(prefillFromText("記帳|$1,299|7-ELEVEN 鑫鑫門市")).toMatchObject({ amount: 1299, title: "7-ELEVEN 鑫鑫門市" });
    expect(prefillFromText("沒有金額")).toBeNull();
  });
  it("reads url params", () => {
    expect(prefillFromParams(new URLSearchParams("add=1&amount=NT%2485.00&merchant=foodpanda"))).toMatchObject({ amount: 85, title: "foodpanda" });
    expect(prefillFromParams(new URLSearchParams(""))).toBeNull();
  });
  it("guesses categories", () => {
    const past = [{ id: "x1", type: "expense" as const, title: "日曜天地", category: "工作", amount: 1, date: "2026-12-15" }];
    expect(guessCategory("日曜天地 高雄", past)).toBe("工作");
    expect(guessCategory("嘟嘟房停車場")).toBe("交通");
    expect(guessCategory("FamilyMart")).toBe("餐飲");
    expect(guessCategory("IKEA高雄")).toBe("購物");
    expect(guessCategory("神秘商店")).toBeUndefined();
  });
});
