import type { EnquiryPayload, EnquiryResult } from "./types";
import { CONTACT, LEKVYA, TAVARO_API } from "../env";
import type { Section } from "../subdomains";

/** About the visitor, read from the request by the server action (never sent by the browser). */
export type EnquiryContext = {
  ip?: string;
  userAgent?: string;
  pageUrl?: string;
  /** The hidden field: filled in only by bots. */
  honeypot?: string;
  /** Cloudflare Turnstile token, checked by the backend. */
  turnstileToken?: string;
};

export interface EnquiryService {
  submitEnquiry(payload: EnquiryPayload, site?: Section, context?: EnquiryContext): Promise<EnquiryResult>;
}

const failed = () => ({
  success: false,
  message: `We couldn't send this right now. Please try again, or reach us on ${CONTACT.phone} / ${CONTACT.email}.`,
  isDemo: false,
});

const FORM_NAMES: Record<EnquiryPayload["type"], string> = {
  contact: "Contact",
  dining: "Dining Enquiry",
  plan_event: "Plan an Event",
  offsite: "Offsite Enquiry",
  under_the_sky: "Under the Sky",
};

/** Flatten enquiry fields for Lekvya (arrays → comma-separated strings). */
function flattenFields(data: Record<string, unknown>): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};

  for (const [key, value] of Object.entries(data)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      out[key] = value.map(String).join(", ");
    } else if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    } else {
      out[key] = String(value);
    }
  }

  // Normalise alternate contact keys so Lekvya always gets name / email / phone when present
  if (!out.phone) {
    const alt = out.contact ?? out.contactNumber ?? out.phoneNumber;
    if (typeof alt === "string" && alt) out.phone = alt;
  }
  if (!out.email && typeof out.emailAddress === "string" && out.emailAddress) {
    out.email = out.emailAddress;
  }

  return out;
}

/** Kept for unit tests that spy on a predictable local success path. */
export class MockEnquiryService implements EnquiryService {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async submitEnquiry(_payload: EnquiryPayload): Promise<EnquiryResult> {
    await new Promise((resolve) => setTimeout(resolve, 800));

    return {
      success: true,
      message: "Thank you for your enquiry. This is a DEMO response; your request was not delivered to a real system.",
      isDemo: true,
    };
  }
}

export class LekvyaEnquiryService implements EnquiryService {
  async submitEnquiry(payload: EnquiryPayload, site?: Section, context: EnquiryContext = {}): Promise<EnquiryResult> {
    // A filled honeypot is a bot: tell it "thanks" and send nothing.
    if (context.honeypot) {
      return { success: true, message: "Thank you for your enquiry.", isDemo: false };
    }
    const formName = FORM_NAMES[payload.type];
    const publicKey = (site && LEKVYA.siteKeys[site]) || LEKVYA.siteKeys.resort;
    const fields = flattenFields(payload.data as Record<string, unknown>);

    try {
      if (!publicKey) throw new Error("No Lekvya key: set LEKVYA_KEY_RESORT");
      const res = await fetch(LEKVYA.sendFormUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publicKey,
          formName,
          enquiryType: payload.type,
          ...fields,
        }),
      });

      if (!res.ok) {
        return {
          success: false,
          message: `We couldn't send this right now. Please try again, or reach us on ${CONTACT.phone} / ${CONTACT.email}.`,
          isDemo: false,
        };
      }

      return {
        success: true,
        message: "Thank you for your enquiry. We've received your request and will be in touch shortly.",
        isDemo: false,
      };
    } catch (err) {
      console.error("Enquiry not sent:", err);
      return {
        success: false,
        message: `We couldn't send this right now. Please try again, or reach us on ${CONTACT.phone} / ${CONTACT.email}.`,
        isDemo: false,
      };
    }
  }
}

/**
 * Sends the enquiry to the Tavaro backend, which saves it first and then delivers it to Zoho CRM
 * and Lekvya in the background (with retries), so the visitor never waits on either.
 */
export class BackendEnquiryService implements EnquiryService {
  async submitEnquiry(payload: EnquiryPayload, site?: Section, context: EnquiryContext = {}): Promise<EnquiryResult> {
    try {
      const res = await fetch(`${TAVARO_API.url}/public/forms`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Api-Key": TAVARO_API.key },
        body: JSON.stringify({
          form: payload,
          site: site ?? null,
          pageUrl: context.pageUrl,
          utm: utmFrom(context.pageUrl),
          client: { ip: context.ip, userAgent: context.userAgent },
          honeypot: context.honeypot,
          turnstileToken: context.turnstileToken,
        }),
        signal: AbortSignal.timeout(10_000),
        cache: "no-store",
      });
      if (res.status === 202) {
        const { referenceNo } = (await res.json()) as { referenceNo: string };
        return {
          success: true,
          message: `Thank you for your enquiry. We've received your request (reference ${referenceNo}) and will be in touch shortly.`,
          isDemo: false,
          referenceNo,
        };
      }
      if (res.status === 429 || res.status === 400) {
        const body = (await res.json().catch(() => ({}))) as { message?: string; code?: string };
        if ((res.status === 429 || body.code === "VERIFICATION_FAILED") && body.message) {
          return { success: false, message: body.message, isDemo: false };
        }
      }
      console.error(`Enquiry not accepted by the backend: HTTP ${res.status}`);
      return res.status >= 500 ? directToLekvya(payload, site, context) : failed();
    } catch (err) {
      console.error("Enquiry not sent to the backend:", err);
      return directToLekvya(payload, site, context);
    }
  }
}

/**
 * The backend is down or broken: rather than lose the lead, send it straight to the Lekvya inbox when this
 * server still has a key for it. It is then not saved or sent to Zoho, and the backend's rate limits and
 * Turnstile check don't apply. ponytail: a timeout after the backend saved it means the lead arrives twice;
 * a duplicate beats a lost enquiry.
 */
function directToLekvya(payload: EnquiryPayload, site: Section | undefined, context: EnquiryContext) {
  if (!LEKVYA.siteKeys.resort && !(site && LEKVYA.siteKeys[site])) return failed();
  return new LekvyaEnquiryService().submitEnquiry(payload, site, context);
}

/** utm_* parameters from the page address, for campaign tracking in the CRM. */
function utmFrom(pageUrl?: string): Record<string, string> | undefined {
  if (!pageUrl) return undefined;
  try {
    const utm: Record<string, string> = {};
    for (const [key, value] of new URL(pageUrl).searchParams) {
      if (/^utm_[a-z]{1,20}$/.test(key) && value) utm[key] = value.slice(0, 200);
    }
    return Object.keys(utm).length ? utm : undefined;
  } catch {
    return undefined;
  }
}

export const enquiryService: EnquiryService =
  TAVARO_API.url && TAVARO_API.key ? new BackendEnquiryService() : new LekvyaEnquiryService();
