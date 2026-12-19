/**
 * Field rules shared by the forms (browser) and the enquiry schemas (server), so both say the same thing.
 * The *_PATTERN strings go in an input's `pattern` attribute: the browser then blocks the submit and says why.
 * They're written for the `v` regex flag that browsers use for `pattern`, hence the escapes inside [ ].
 */

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** At least one character that isn't a space: `required` alone lets "   " through. */
export const TEXT_PATTERN = ".*\\S.*";

/** Digits, spaces, + ( ) . -: "+91 98765 43210", "040-2345 6789". The digit count is checked on submit. */
export const PHONE_PATTERN = "\\s*\\+?[0-9 \\(\\)\\.\\-]{7,20}\\s*";
export const PHONE_TITLE = "Please enter a phone number, e.g. +91 98765 43210";

/** Dining asks for "phone or email" in one field. */
export const CONTACT_PATTERN = `\\s*[^\\s@]+@[^\\s@]+\\.[^\\s@]+\\s*|${PHONE_PATTERN}`;

/** An Indian PIN code: 6 digits, the first not 0. */
export const POSTAL_PATTERN = "\\s*[1-9][0-9]{5}\\s*";
export const POSTAL_RE = new RegExp(`^${POSTAL_PATTERN}$`);

export const MAX_GUESTS = 9999;

export function isPhone(v: string): boolean {
  const digits = v.replace(/\D/g, "").length;
  return /^\+?[\d\s().-]+$/.test(v) && digits >= 7 && digits <= 15;
}

export function isGuestCount(v: string): boolean {
  return /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= MAX_GUESTS;
}

/**
 * A real YYYY-MM-DD date, today or later. "Today" is taken a day early: the server runs on UTC while
 * visitors are in India (UTC+5:30), so just after midnight there it is still yesterday here.
 */
export function isVisitDate(v: string, now = Date.now()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const date = new Date(`${v}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== v) return false; // 2026-02-31
  return v >= new Date(now - 86_400_000).toISOString().slice(0, 10);
}
