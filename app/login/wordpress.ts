import "server-only";

import { compare } from "bcryptjs";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { createConnection, type RowDataPacket } from "mysql2/promise";

export type WordPressUser = { id: string; displayName: string };

interface UserRow extends RowDataPacket {
  id: string;
  displayName: string;
  login: string;
  passwordHash: string;
}

const phpassAlphabet = "./0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

function checkPhpass(password: string, hash: string) {
  if (!/^\$P\$[./0-9A-Za-z]{31}$/.test(hash)) return false;
  const cost = phpassAlphabet.indexOf(hash[3]);
  if (cost < 7 || cost > 18) return false;

  const salt = hash.slice(4, 12);
  let digest = createHash("md5").update(salt).update(password).digest();
  for (let round = 0; round < 2 ** cost; round++) {
    digest = createHash("md5").update(digest).update(password).digest();
  }

  let encoded = "";
  for (let index = 0; index < 22; index++) {
    const bit = index * 6;
    const byte = Math.floor(bit / 8);
    const pair = digest[byte] | ((digest[byte + 1] ?? 0) << 8);
    encoded += phpassAlphabet[(pair >> (bit % 8)) & 63];
  }
  return timingSafeEqual(Buffer.from(encoded), Buffer.from(hash.slice(12)));
}

async function checkPassword(password: string, hash: string) {
  if (hash.startsWith("$P$")) return checkPhpass(password, hash);
  if (/^[0-9a-f]{32}$/.test(hash)) {
    const digest = createHash("md5").update(password).digest();
    return timingSafeEqual(digest, Buffer.from(hash, "hex"));
  }

  const wordpress = hash.startsWith("$wp");
  const bcryptHash = wordpress ? hash.slice(3) : hash;
  if (!/^\$2[aby]\$(?:0[4-9]|1[0-4])\$[./0-9A-Za-z]{53}$/.test(bcryptHash)) {
    return false;
  }
  const input = wordpress
    ? createHmac("sha384", "wp-sha384").update(password).digest("base64")
    : password;
  return compare(input, bcryptHash);
}

export async function authenticateWordPress(
  identifier: string,
  password: string,
): Promise<WordPressUser | null> {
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
  });
  try {
    const [users] = await client.execute<UserRow[]>(
      { sql: `SELECT CAST(ID AS CHAR) AS id, display_name AS displayName,
         user_login AS login, user_pass AS passwordHash
       FROM \`${prefix}users\`
       WHERE user_status = 0 AND (user_login = ? OR user_email = ?)
       ORDER BY (user_login = ?) DESC, ID
       LIMIT 1`, timeout: 2000 },
      [identifier, identifier, identifier],
    );
    const user = users[0];
    const hash = user?.passwordHash ?? "$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";
    const valid = await checkPassword(password, hash);
    return user && valid
      ? { id: user.id, displayName: user.displayName || user.login }
      : null;
  } finally {
    client.destroy();
  }
}
