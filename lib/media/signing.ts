import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Shared with the backend (its LANDING_SHARED_SECRET): proves a refresh request or a preview link
 * came from Tavaro Management. Unset = both features off.
 */
export const SHARED_SECRET = process.env.TAVARO_SHARED_SECRET ?? "";

const MAX_SKEW_S = 300;

function equal(a: Buffer, b: Buffer) {
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Checks the backend's X-Tavaro-Signature over `${timestamp}.${body}`, within 5 minutes. */
export function verifyRequest(timestamp: string | null, signature: string | null, body: string, now = Date.now()) {
  if (!SHARED_SECRET || !timestamp || !signature || !/^\d+$/.test(timestamp)) return false;
  if (Math.abs(now / 1000 - Number(timestamp)) > MAX_SKEW_S) return false;
  const expected = createHmac("sha256", SHARED_SECRET).update(`${timestamp}.${body}`).digest();
  return equal(Buffer.from(signature, "hex"), expected);
}

/** A preview link's token → the app/ path it opens, or null if forged or expired. */
export function verifyPreviewToken(token: string | null, now = Date.now()): string | null {
  if (!SHARED_SECRET || !token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", SHARED_SECRET).update(payload).digest();
  if (!equal(Buffer.from(sig, "base64url"), expected)) return null;
  try {
    const { path, exp } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { path: unknown; exp: unknown };
    // Only paths on this site: "/x", never "//evil.example" or "http://…".
    if (typeof path !== "string" || !/^\/(?!\/)/.test(path) || typeof exp !== "number") return null;
    return exp * 1000 > now ? path : null;
  } catch {
    return null;
  }
}
