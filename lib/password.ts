import { randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from "node:crypto";

/**
 * `promisify` picks the overload without options, so the cost parameters are
 * wrapped by hand instead.
 */
function scrypt(
  password: string,
  salt: Buffer,
  keylen: number,
  options: ScryptOptions = {}
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCb(password, salt, keylen, options, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
}

const KEY_LENGTH = 64;
const SALT_BYTES = 16;

/**
 * scrypt cost. Node's defaults are N=16384, r=8, p=1, which is at the bottom of
 * what OWASP still considers acceptable; 2^16 is four times the work for about
 * a tenth of a second per hash, which a login path can afford and a cracker
 * cannot. `maxmem` has to be raised to match, because 128 * N * r is ~67 MB and
 * Node refuses above 32 MB by default.
 */
const COST = { N: 65_536, r: 8, p: 1 } as const;
const MAXMEM = 128 * COST.N * COST.r * 2;

/**
 * Stored formats, newest first:
 *   scrypt2$<N>$<r>$<p>$<saltHex>$<hashHex>   — parameters recorded, so the
 *                                               cost can be raised again later
 *                                               without locking anyone out
 *   scrypt$<saltHex>$<hashHex>                — original, Node's default cost
 *
 * Both verify. Only the new one is written. No plaintext password is ever
 * stored, logged, or returned.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const derived = await scrypt(password, salt, KEY_LENGTH, { ...COST, maxmem: MAXMEM });
  return [
    "scrypt2",
    COST.N,
    COST.r,
    COST.p,
    salt.toString("hex"),
    derived.toString("hex"),
  ].join("$");
}

function parseInteger(value: string | undefined, min: number, max: number): number | null {
  if (!value || !/^\d{1,8}$/.test(value)) return null;
  const parsed = Number.parseInt(value, 10);
  return parsed >= min && parsed <= max ? parsed : null;
}

export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  if (!stored) return false;
  const parts = stored.split("$");

  try {
    if (parts[0] === "scrypt2") {
      if (parts.length !== 6) return false;
      const N = parseInteger(parts[1], 1_024, 1_048_576);
      const r = parseInteger(parts[2], 1, 32);
      const p = parseInteger(parts[3], 1, 16);
      if (N === null || r === null || p === null) return false;
      const salt = Buffer.from(parts[4]!, "hex");
      const expected = Buffer.from(parts[5]!, "hex");
      if (salt.length === 0 || expected.length === 0) return false;
      const derived = await scrypt(password, salt, expected.length, {
        N,
        r,
        p,
        maxmem: 128 * N * r * 2 + 1024 * 1024,
      });
      return derived.length === expected.length && timingSafeEqual(derived, expected);
    }

    if (parts[0] === "scrypt") {
      if (parts.length !== 3) return false;
      const salt = Buffer.from(parts[1]!, "hex");
      const expected = Buffer.from(parts[2]!, "hex");
      if (salt.length === 0 || expected.length === 0) return false;
      // Node's defaults, which is what the original format was written with.
      const derived = await scrypt(password, salt, expected.length);
      return derived.length === expected.length && timingSafeEqual(derived, expected);
    }

    return false;
  } catch {
    return false;
  }
}

/** True when a stored hash was written with a weaker scheme than we use now. */
export function needsRehash(stored: string | null): boolean {
  if (!stored) return false;
  const parts = stored.split("$");
  if (parts[0] !== "scrypt2") return true;
  const N = parseInteger(parts[1], 1_024, 1_048_576);
  return N === null || N < COST.N;
}

export function passwordProblem(password: string): string | null {
  if (typeof password !== "string" || password.length < 8) {
    return "Password must be at least 8 characters.";
  }
  if (password.length > 200) return "Password is too long.";
  return null;
}
