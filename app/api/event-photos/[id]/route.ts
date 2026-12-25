import { BOOKING_URL } from "@/lib/env";

/** An event photo from the booking site, passed through so the image optimizer treats it like our own. */
export async function GET(_request: Request, ctx: RouteContext<"/api/event-photos/[id]">) {
  const { id } = await ctx.params;
  if (!BOOKING_URL || !/^[0-9a-f-]{36}$/.test(id)) return new Response(null, { status: 404 });
  const res = await fetch(`${BOOKING_URL}/photos/${id}`, { signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!res?.ok) return new Response(null, { status: res?.status === 404 ? 404 : 502 });
  return new Response(res.body, {
    headers: { "Content-Type": res.headers.get("content-type") ?? "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
