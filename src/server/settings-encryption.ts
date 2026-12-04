import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from "node:crypto";
import { AppError } from "./access";

function key(namespace: string) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32)
    throw new AppError(
      503,
      "Set a stable BETTER_AUTH_SECRET before saving credentials.",
    );
  return createHmac("sha256", secret).update(namespace).digest();
}

export function encryptSetting(value: string, namespace: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(namespace), iv);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString(
    "base64url",
  );
}

export function decryptSetting(value: string, namespace: string) {
  try {
    const encrypted = Buffer.from(value, "base64url");
    const cipher = createDecipheriv(
      "aes-256-gcm",
      key(namespace),
      encrypted.subarray(0, 12),
    );
    cipher.setAuthTag(encrypted.subarray(12, 28));
    return Buffer.concat([
      cipher.update(encrypted.subarray(28)),
      cipher.final(),
    ]).toString("utf8");
  } catch {
    return "";
  }
}
