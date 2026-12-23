import { BOOKING_URL } from "../env";
import { EVENTS, type EventItem } from "./events";

/** One published event, as the booking site's /api/events gives it. Prices are in paise. */
type Published = {
  id: string; title: string; description: string; about: string; category: string; venue: string; duration: string | null;
  imageSrc: string; imageAlt: string; slots: string[];
  ticketTypes: { id: string; name: string; description: string; price: number }[];
};

const inIndia = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
/** ["2027-02-13", "18:00"] */
function dateAndTime(iso: string): [string, string] {
  const p = Object.fromEntries(inIndia.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return [`${p.year}-${p.month}-${p.day}`, `${p.hour}:${p.minute}`];
}

export function toEventItem(e: Published, now = Date.now()): EventItem {
  const upcoming = e.slots.filter((s) => Date.parse(s) > now);
  const when = (upcoming.length ? upcoming : e.slots).map(dateAndTime);
  const [date, ...extraDates] = [...new Set(when.map(([d]) => d))];
  return {
    id: e.id,
    date,
    extraDates,
    times: [...new Set(when.map(([, t]) => t))],
    ticketTypes: e.ticketTypes.map((t) => ({ ...t, price: t.price / 100 })),
    category: e.category,
    title: e.title,
    description: e.description,
    about: e.about,
    placeholder: "ph-gold",
    src: `/api/event-photos/${e.imageSrc.split("/").pop()}`,
    alt: e.imageAlt,
    venue: e.venue,
    duration: e.duration ?? undefined,
  };
}

/**
 * Events published from the organizer dashboard, plus the past ones kept in this project. If the booking site
 * can't be reached, a live page keeps its last good copy (the error stops it from being replaced); a build, or
 * local development, goes on without them.
 */
export async function getAllEvents(): Promise<EventItem[]> {
  if (!BOOKING_URL) return [...EVENTS];
  try {
    // Live, a copy up to a minute old is fine. In development, publishing an event shows at once.
    const fresh = process.env.NODE_ENV === "development" ? { cache: "no-store" as const } : { next: { revalidate: 60 } };
    const res = await fetch(`${BOOKING_URL}/api/events`, { ...fresh, signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`Booking site answered ${res.status}`);
    const published = ((await res.json()) as Published[]).map((e) => toEventItem(e));
    return [...EVENTS, ...published.filter((p) => !EVENTS.some((e) => e.id === p.id))];
  } catch (e) {
    if (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") throw e;
    console.warn("Ticketed events left out:", e instanceof Error ? e.message : e);
    return [...EVENTS];
  }
}

export async function findEvent(id: string): Promise<EventItem | undefined> {
  return EVENTS.find((e) => e.id === id) ?? (await getAllEvents()).find((e) => e.id === id);
}
