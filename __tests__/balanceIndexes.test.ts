import type Database from "better-sqlite3";

import { closeTestDb, createTestDb, type TestDb } from "./testDb";

// Migration 0023: getAccountBalanceMinor's two sums (services/balance.ts, and
// the widget copy in WidgetSqliteReader.kt) must be index range scans, not
// full table scans — they run per account on the Dashboard, Accounts,
// Analytics and every widget refresh.
describe("balance query indexes (0023)", () => {
  let db: TestDb;
  let sqlite: Database.Database;
  beforeEach(() => {
    db = createTestDb();
    sqlite = (db as unknown as { $client: Database.Database }).$client;
  });
  afterEach(() => closeTestDb(db));

  const plan = (sql: string) =>
    (sqlite.prepare(`EXPLAIN QUERY PLAN ${sql}`).all() as { detail: string }[]).map((r) => r.detail).join(" | ");

  it("sums an account's own rows before a cutoff via (account_id, date)", () => {
    expect(plan("SELECT sum(amount_minor) FROM transactions WHERE account_id = 1 AND date < 1000")).toMatch(
      /transactions_account_date_idx/,
    );
  });

  it("sums incoming transfers before a cutoff via (to_account_id, date)", () => {
    expect(
      plan("SELECT sum(amount_minor) FROM transactions WHERE type = 'transfer' AND to_account_id = 1 AND date < 1000"),
    ).toMatch(/transactions_to_account_date_idx/);
  });
});
