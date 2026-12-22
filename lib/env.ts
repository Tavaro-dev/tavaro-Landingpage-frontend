import type { Section } from "./subdomains";

// Outside production the app runs against mock services (demo cart, checkout).
// Enquiries go through Lekvya in production; booking/payment stay mock locally.
export const DEMO_SERVICES = process.env.NODE_ENV !== "production";

/**
 * The ticket booking site (the tavaro-booking project): "Book Tickets" opens BOOKING_URL/events/<event id>.
 * Unset in production = tickets are not on sale, and events show "Tickets Coming Soon".
 */
export const BOOKING_URL = (process.env.BOOKING_URL || (DEMO_SERVICES ? "http://localhost:3001" : "")).replace(/\/+$/, "");

export const CONTACT = {
  phone: "+91 998 998 3029",
  phoneHref: "tel:+919989983029",
  whatsappHref: "https://wa.me/919989983029",
  email: "celebrate@tavaro.in",
} as const;

/**
 * Each section's own phone (also its WhatsApp) and email, shown in the footer on that section's pages.
 * Leave one blank and the section shows the group's (CONTACT above). Write the phone as it should read,
 * e.g. "+91 98765 43210": the call and WhatsApp links are made from its digits.
 * Emails from the client (Dec 2026). TODO: phone numbers for resort, experiences, wellness and mare, and
 * wellness's email: none given yet, so those show the group's.
 */
const SECTION_CONTACTS: Record<Section, { phone: string; email: string }> = {
  resort: { phone: "", email: "celebrate@tavaro.in" },
  // Phone from the Project Leela brochure (Bhairavi Realty, the developer).
  residences: { phone: "+91 77028 89926", email: "residences@tavaro.in" },
  experiences: { phone: "", email: "exp@tavaro.in" },
  wellness: { phone: "", email: "" },
  mare: { phone: "", email: "marecoffee.hyd@gmail.com" },
};

/** The contact details for a section's pages; the group's on the group pages or for any blank. */
export function contactFor(section?: Section) {
  const own = section ? SECTION_CONTACTS[section] : undefined;
  if (!own?.phone) return { ...CONTACT, email: own?.email || CONTACT.email };
  const digits = own.phone.replace(/\D/g, "");
  return {
    phone: own.phone,
    phoneHref: `tel:+${digits}`,
    whatsappHref: `https://wa.me/${digits}`,
    email: own.email || CONTACT.email,
  };
}

/**
 * Lekvya public form API — safe for server-side enquiry submissions. Each key delivers to its own inbox:
 * a form sent from a brand site (lib/subdomains.ts) uses that brand's key. The resort key is the default:
 * it also takes the group pages (home, About, Contact) and any brand without a key of its own.
 * The keys live in .env (and the host's environment variables), never in the code: see .env.example.
 */
export const LEKVYA = {
  siteKeys: {
    resort: process.env.LEKVYA_KEY_RESORT,
    residences: process.env.LEKVYA_KEY_RESIDENCES,
    experiences: process.env.LEKVYA_KEY_EXPERIENCES,
    wellness: process.env.LEKVYA_KEY_WELLNESS,
    mare: process.env.LEKVYA_KEY_MARE,
  } as Record<Section, string | undefined>,
  sendFormUrl: "https://api.lekvya.yugminds.org/api/v1/send-form",
} as const;

/**
 * The Tavaro backend (server-only). When both are set, enquiries go to the backend, which saves
 * them and delivers them to Zoho CRM and the Lekvya inboxes. When unset, the site keeps sending to
 * Lekvya directly, as before. On the VPS the URL is the private address http://api:3000.
 */
export const TAVARO_API = {
  url: process.env.TAVARO_API_URL?.replace(/\/+$/, "") || "",
  key: process.env.TAVARO_API_KEY || "",
} as const;
