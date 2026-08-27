#!/usr/bin/env node
/**
 * Runs scripts/verify-migration.sql against DATABASE_URL.
 * Refuses production-looking hosts. Does nothing if DATABASE_URL is unset.
 */
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const url = process.env.DATABASE_URL ?? "";
if (!url) {
  console.log("DATABASE_URL unset — skipping live verify (SQL file is still in scripts/verify-migration.sql)");
  process.exit(0);
}

let host = "";
try {
  host = new URL(url.replace(/^postgres(ql)?:/, "http:")).hostname;
} catch {
  host = url;
}
const blocked = /(prod|pika\.mx|amazonaws|neon\.tech|supabase\.co)/i;
if (blocked.test(host) || blocked.test(url)) {
  console.error("Refusing to run migration verification against a production-looking database:", host);
  process.exit(2);
}

const sql = readFileSync(new URL("./verify-migration.sql", import.meta.url), "utf8");
const r = spawnSync("psql", [url, "-v", "ON_ERROR_STOP=1", "-c", sql], { stdio: "inherit" });
process.exit(r.status ?? 1);
