import {
  createHash,
  createHmac,
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";
import { cookies } from "next/headers";
export function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
async function sessionKey() {
  const token = (await cookies()).get("edu_session")?.value;
  if (!token) throw Error();
  if (process.env.VERCEL) {
    const wrap = process.env.SESSION_WRAP_KEY;
    if (!wrap) throw Error();
    return createHmac("sha256", wrap).update(token).digest();
  }
  return createHash("sha256")
    .update("edu:key:" + token)
    .digest();
}
export async function seal(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", await sessionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
}
export async function unlock(buffer: Buffer) {
  const decipher = createDecipheriv(
    "aes-256-gcm",
    await sessionKey(),
    buffer.subarray(0, 12),
  );
  decipher.setAuthTag(buffer.subarray(12, 28));
  return Buffer.concat([
    decipher.update(buffer.subarray(28)),
    decipher.final(),
  ]).toString();
}
export function weekStart(timestamp = Date.now()) {
  const kst = new Date(timestamp + 9 * 3600000);
  kst.setUTCDate(kst.getUTCDate() - ((kst.getUTCDay() + 6) % 7));
  return kst.toISOString().slice(0, 10);
}
