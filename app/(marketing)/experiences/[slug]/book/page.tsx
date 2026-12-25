import { notFound, redirect } from "next/navigation";
import { BOOKING_URL } from "@/lib/env";
import { isBookable } from "@/lib/content/events";
import { findEvent } from "@/lib/content/ticketed";

/** Booking happens on its own site; this address is what search engines and older links know. */
export default async function BookTicketsPage(props: PageProps<"/experiences/[slug]/book">) {
  const event = await findEvent((await props.params).slug);
  if (!event) notFound();
  redirect(BOOKING_URL && isBookable(event) ? `${BOOKING_URL}/events/${event.id}` : `/experiences/${event.id}`);
}
