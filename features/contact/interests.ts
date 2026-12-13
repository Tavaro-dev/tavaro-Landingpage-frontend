import type { Section } from "@/lib/subdomains";

/**
 * The Enquire page's "I'm interested in" choices, and the brand inbox each one goes to. The page sits on the
 * root domain, so the visitor's pick is the only sign of which team should answer. Unlisted (Something Else)
 * takes the resort inbox, the default.
 */
export const INTERESTS = {
  "Booking a Stay": "resort",
  "Planning an Event": "resort",
  "A Corporate Experience": "experiences",
  "A Residence": "residences",
  "An Upcoming Experience": "experiences",
  "Màre": "mare",
  "Something Else": undefined,
} as const satisfies Record<string, Section | undefined>;

export const INTEREST_OPTIONS = Object.keys(INTERESTS).map((value) => ({ value, label: value }));

export const inboxFor = (interest: string): Section | undefined =>
  Object.hasOwn(INTERESTS, interest) ? INTERESTS[interest as keyof typeof INTERESTS] : undefined;
