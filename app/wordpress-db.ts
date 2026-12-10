import "server-only";

import { createConnection, type Connection } from "mysql2/promise";

export async function withWordPressDatabase<T>(
  query: (client: Connection, prefix: string) => Promise<T>,
): Promise<T> {
  const uri = process.env.MYSQL_DATABASE_URL?.trim();
  const prefix = process.env.WORDPRESS_TABLE_PREFIX ?? "zta_";
  if (!uri || !/^[a-zA-Z0-9_]+$/.test(prefix)) {
    throw new Error("WordPress database configuration is missing or invalid.");
  }

  const client = await createConnection({
    uri,
    connectTimeout: 2000,
    supportBigNumbers: true,
    bigNumberStrings: true,
    dateStrings: true,
  });
  try {
    return await query(client, prefix);
  } finally {
    client.destroy();
  }
}
