import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual, type ScryptOptions } from "node:crypto";

const N = 16_384;
const r = 8;
const p = 1;
const keyLength = 64;
const maxmem = 64 * 1024 * 1024;

function deriveKey(value: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const options: ScryptOptions = { N, r, p, maxmem };
    scryptCallback(value, salt, keyLength, options, (error, derived) => {
      if (error) reject(error);
      else resolve(derived as Buffer);
    });
  });
}

export async function hashPassword(value: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await deriveKey(value, salt);
  return `scrypt$${N}$${r}$${p}$${salt.toString("base64url")}$${derived.toString("base64url")}`;
}

export async function verifyPassword(value: string, encoded: string): Promise<boolean> {
  try {
    const [algorithm, nText, rText, pText, saltText, hashText, extra] = encoded.split("$");
    if (algorithm !== "scrypt" || extra !== undefined || !saltText || !hashText) return false;
    const n = Number(nText);
    const blockSize = Number(rText);
    const parallelization = Number(pText);
    if (n !== N || blockSize !== r || parallelization !== p) return false;
    const salt = Buffer.from(saltText, "base64url");
    const expected = Buffer.from(hashText, "base64url");
    if (salt.length !== 16 || expected.length !== keyLength) return false;
    const actual = await deriveKey(value, salt);
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function verifyPlainSecret(input: string, expected: string): boolean {
  const a = createHash("sha256").update(input, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}
