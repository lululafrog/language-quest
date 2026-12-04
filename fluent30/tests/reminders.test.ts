import { test } from "node:test";
import assert from "node:assert/strict";
import { REMINDERS, availableReminders, daySeed, localDay, needsReminder, pickReminder } from "../src/lib/reminders";

test("reminders: plenty of messages, each one complete", () => {
  assert.ok(REMINDERS.length >= 30, `${REMINDERS.length} messages`);
  for (const r of REMINDERS) {
    assert.ok(r.title.length > 3 && r.title.length <= 48, `title length: ${r.title}`);
    assert.ok(r.body.length > 20 && r.body.length <= 160, `body length (fits a notification): ${r.body}`);
  }
});

test("reminders: kind, never guilt-tripping", () => {
  const harsh = /honte|nul\b|paresse|décevant|déçu|tu as échoué|mauvais|perdu ta série|rate tout/i;
  for (const r of REMINDERS) assert.ok(!harsh.test(r.title + r.body), `tone: ${r.title} — ${r.body}`);
});

test("reminders: personalised only when the data exists, placeholders always filled", () => {
  assert.equal(availableReminders({}).filter((r) => r.needs).length, 0);
  assert.ok(availableReminders({ streak: 5, word: "overwhelmed", wordFr: "débordé", dest: "Japon", name: "Léa" }).some((r) => r.needs));
  assert.equal(availableReminders({ streak: 1 }).filter((r) => r.needs?.includes("streak")).length, 0, "a 1-day streak is not worth a message");
  for (let seed = 0; seed < 120; seed++) {
    for (const ctx of [{}, { streak: 7 }, { word: "borrow", wordFr: "emprunter" }, { dest: "Italie", name: "Sam", streak: 3 }]) {
      const m = pickReminder(ctx, seed);
      assert.ok(!/\{\w+\}/.test(m.title + m.body), `unfilled: ${m.title} ${m.body}`);
    }
  }
});

test("reminders: a different message from one day to the next", () => {
  const days = Array.from({ length: 14 }, (_, i) => pickReminder({}, daySeed(new Date(2026, 11, 1 + i))).title);
  for (let i = 1; i < days.length; i++) assert.notEqual(days[i], days[i - 1]);
  assert.ok(new Set(days).size >= 10, `${new Set(days).size} different messages in 14 days`);
});

test("server rule: one reminder in the evening, only if nothing was practised", () => {
  const evening = new Date("2026-12-04T18:30:00Z"); // 19:30 in Paris
  const morning = new Date("2026-12-04T08:00:00Z");
  const row = { tz: "Europe/Paris", last_active: null, last_sent: null };
  assert.deepEqual(localDay("Europe/Paris", evening), { day: "2026-12-04", hour: 19 });
  assert.equal(needsReminder(row, evening), true);
  assert.equal(needsReminder(row, morning), false, "never in the morning");
  assert.equal(needsReminder({ ...row, last_active: "2026-12-04" }, evening), false, "practised today → silence");
  assert.equal(needsReminder({ ...row, last_sent: "2026-12-04" }, evening), false, "one per day max");
  assert.equal(needsReminder({ ...row, last_active: "2026-12-03" }, evening), true, "yesterday's practice doesn't count");
  assert.equal(needsReminder({ ...row, tz: "Not/AZone" }, evening), true, "unknown time zone → Paris");
  // the daily cron runs at 17:00 UTC: 18:00 in Paris in winter, 19:00 in summer → both receive it
  assert.equal(needsReminder(row, new Date("2026-12-04T17:05:00Z")), true);
  assert.equal(needsReminder(row, new Date("2026-07-04T17:05:00Z")), true);
});
