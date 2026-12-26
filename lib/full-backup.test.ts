import assert from "node:assert/strict";
import test from "node:test";

import { looksLikeFullBackup, parseFullBackup, serializeFullBackup, type FullBackup } from "./full-backup";

const sample: FullBackup = {
  entries: [{ id: "a", type: "expense", title: "午餐, \"便當\"", category: "餐飲", amount: 120, date: "2026-12-20", note: "第一行\n第二行" }],
  installments: [{ id: "b", title: "相機", merchant: "店家", total: 12000, monthlyAmount: 1000, paid: 3, totalTerms: 12, dueDay: 10 }],
  subscriptions: [{ id: "c", title: "Icloud", cycle: "每月 14 日", amount: 100, dueDay: 14, accent: "#2F766D" }],
  settlements: [{ month: "2026-11", closedAt: "2026-12-01T00:00:00.000Z", entries: 1, income: 0, expense: 120 }],
  billingOccurrences: ["2026-12:subscription:c"],
};

test("a backup restores exactly what was saved", () => {
  const text = serializeFullBackup(sample);
  assert.equal(looksLikeFullBackup(text), true);
  assert.deepEqual(parseFullBackup(text), sample);
  assert.deepEqual(parseFullBackup(`\uFEFF${text}`), sample);
});

test("a CSV is not mistaken for a backup", () => {
  assert.equal(looksLikeFullBackup("日期,類型,分類,帳目名稱,金額,備註"), false);
});

test("damaged or foreign files are rejected", () => {
  const text = serializeFullBackup(sample);
  assert.throws(() => parseFullBackup(text.slice(0, -20)));
  assert.throws(() => parseFullBackup("{}"));
  assert.throws(() => parseFullBackup(text.replace('"amount":120', '"amount":"120"')));
  assert.throws(() => parseFullBackup(text.replace("2026-12-20", "12/20")));
  assert.throws(() => parseFullBackup(serializeFullBackup({ ...sample, entries: [...sample.entries, ...sample.entries] })));
});
