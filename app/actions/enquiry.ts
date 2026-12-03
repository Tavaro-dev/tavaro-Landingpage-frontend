"use server";

import { headers } from "next/headers";
import { EnquiryPayloadSchema, type EnquiryResult } from "../../lib/enquiry/types";
import { enquiryService, type EnquiryContext } from "../../lib/enquiry/service";
import { SECTIONS, type Section } from "../../lib/subdomains";

/** `site`: the brand site the form was sent from (lib/subdomains.ts), which picks the inbox it goes to. */
/** Bot protection from the form (lib/enquiry/EnquiryGuard.tsx). */
type Guard = { honeypot?: unknown; turnstileToken?: unknown };
const short = (v: unknown, max: number) => (typeof v === "string" && v ? v.slice(0, max) : undefined);

export async function submitEnquiryAction(payload: unknown, site?: unknown, guard?: Guard): Promise<EnquiryResult> {
  const result = EnquiryPayloadSchema.safeParse(payload);
  
  if (!result.success) {
    return {
      success: false,
      message: "Invalid enquiry data provided.",
      errors: result.error.flatten().fieldErrors,
    };
  }

  // At this point result.data is fully typed and validated as an EnquiryPayload
  const section = typeof site === "string" && Object.hasOwn(SECTIONS, site) ? (site as Section) : undefined;
  return enquiryService.submitEnquiry(result.data, section, {
    ...(await requestContext()),
    honeypot: short(guard?.honeypot, 500),
    turnstileToken: short(guard?.turnstileToken, 4096),
  });
}

/**
 * Who sent it, for the backend's per-visitor rate limits and the CRM record. Nginx sets
 * X-Real-IP / X-Forwarded-For to the visitor's address; the page is where the form was filled.
 */
async function requestContext(): Promise<EnquiryContext> {
  try {
    const h = await headers();
    const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim();
    const referer = h.get("referer");
    return {
      ip: ip || undefined,
      userAgent: h.get("user-agent")?.slice(0, 300) || undefined,
      pageUrl: referer && /^https?:\/\//.test(referer) ? referer.slice(0, 2000) : undefined,
    };
  } catch {
    // Outside a request (unit tests): nothing to add.
    return {};
  }
}
