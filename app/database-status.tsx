import "server-only";

import { createConnection } from "mysql2/promise";
import { connection } from "next/server";
import { Client } from "pg";

const statusStyles = {
  Connected:
    "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  Unreachable: "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200",
  "Not configured":
    "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200",
};

type Status = keyof typeof statusStyles;

async function checkPostgres(): Promise<Status> {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) return "Not configured";

  try {
    const client = new Client({
      connectionString,
      connectionTimeoutMillis: 2000,
      query_timeout: 2000,
    });
    try {
      await client.connect();
      await client.query("SELECT 1");
    } finally {
      await client.end();
    }
    return "Connected";
  } catch {
    return "Unreachable";
  }
}

async function checkMySql(): Promise<Status> {
  const uri = process.env.MYSQL_DATABASE_URL?.trim();
  if (!uri) return "Not configured";

  try {
    if (new URL(uri).protocol !== "mysql:") return "Unreachable";

    const client = await createConnection({ uri, connectTimeout: 2000 });
    try {
      await client.query({ sql: "SELECT 1", timeout: 2000 });
      return "Connected";
    } finally {
      client.destroy();
    }
  } catch {
    return "Unreachable";
  }
}

export default async function DatabaseStatus({
  database,
}: {
  database: "postgres" | "mysql";
}) {
  await connection();
  const status = await (database === "mysql" ? checkMySql() : checkPostgres());

  return (
    <dd className={`rounded-full px-3 py-1 ${statusStyles[status]}`}>
      {status}
    </dd>
  );
}
