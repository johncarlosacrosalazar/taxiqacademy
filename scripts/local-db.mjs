import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  unlinkSync,
} from "node:fs";
import { resolve, join } from "node:path";
import { randomBytes } from "node:crypto";
const root = resolve(import.meta.dirname, "..");
const local = join(root, ".local");
const data = join(local, "postgres");
const bin =
  process.env.PG_BIN ||
  (process.platform === "win32" ? "C:/Program Files/PostgreSQL/18/bin" : "");
const command = (name, args) => {
  const result = spawnSync(
    bin ? join(bin, name + (process.platform === "win32" ? ".exe" : "")) : name,
    args,
    {
      encoding: "utf8",
      windowsHide: true,
      cwd: root,
      ...(name === "pg_ctl" ? { stdio: "ignore" } : {}),
    },
  );
  if (result.status !== 0)
    throw new Error(
      `${name}: ${result.stderr || result.stdout || result.error}`,
    );
  return result.stdout;
};
mkdirSync(local, { recursive: true });
if (process.argv[2] === "stop") {
  if (existsSync(join(data, "postmaster.pid")))
    command("pg_ctl", ["-D", data, "-m", "fast", "-w", "stop"]);
  console.log("TAX IQ ACADEMY development database stopped.");
} else {
  if (!existsSync(join(data, "PG_VERSION"))) {
    if (existsSync(join(root, ".env")))
      throw new Error(
        "Existing .env found. Configure your database explicitly before initializing a new cluster.",
      );
    const password = randomBytes(32).toString("hex");
    const pwfile = join(local, "init-password");
    writeFileSync(pwfile, password, { mode: 0o600 });
    try {
      command("initdb", [
        "-D",
        data,
        "-U",
        "academy",
        "--pwfile",
        pwfile,
        "--auth=scram-sha-256",
        "--encoding=UTF8",
        "--locale=C",
      ]);
    } finally {
      unlinkSync(pwfile);
    }
    writeFileSync(
      join(data, "postgresql.auto.conf"),
      "listen_addresses = '127.0.0.1'\nport = 55432\n",
    );
    writeFileSync(
      join(root, ".env"),
      `DATABASE_URL=postgresql://academy:${password}@127.0.0.1:55432/theacademy\nBETTER_AUTH_SECRET=${randomBytes(48).toString("base64url")}\nBETTER_AUTH_URL=http://localhost:3000\nMAIL_MODE=local\n`,
      { mode: 0o600 },
    );
  }
  if (!existsSync(join(data, "postmaster.pid")))
    command("pg_ctl", [
      "-D",
      data,
      "-l",
      join(local, "postgres.log"),
      "-w",
      "start",
    ]);
  const env = readFileSync(join(root, ".env"), "utf8");
  const url = new URL(env.match(/^DATABASE_URL=(.+)$/m)[1].replaceAll('"', ""));
  process.env.PGPASSWORD = decodeURIComponent(url.password);
  const found = command("psql", [
    "-h",
    "127.0.0.1",
    "-p",
    "55432",
    "-U",
    "academy",
    "-d",
    "postgres",
    "-tAc",
    "SELECT 1 FROM pg_database WHERE datname='theacademy'",
  ]);
  if (!found.trim())
    command("createdb", [
      "-h",
      "127.0.0.1",
      "-p",
      "55432",
      "-U",
      "academy",
      "theacademy",
    ]);
  console.log(
    "theAcademy PostgreSQL is ready at 127.0.0.1:55432. Credentials are in the ignored .env file.",
  );
}
