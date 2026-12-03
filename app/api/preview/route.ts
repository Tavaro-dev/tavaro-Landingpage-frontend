import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { siteUrl } from "@/lib/subdomains";
import { verifyPreviewToken } from "@/lib/media/signing";

/**
 * Opens the site with draft photos from Tavaro Management (a signed, 30-minute link). The preview
 * cookie belongs to one host, so with brand subdomains on, the link first moves to the host that
 * serves the page (resort.tavaro.in for /resorts/…), then switches preview on there.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  const path = verifyPreviewToken(token);
  if (!path) return new Response("This preview link is invalid or has expired.", { status: 401 });

  // With subdomains off, siteUrl returns the path itself; with them on, a full address.
  const target = siteUrl(path);
  if (/^https?:\/\//.test(target)) {
    const host = request.headers.get("host") ?? url.host;
    const targetUrl = new URL(target);
    if (targetUrl.host !== host) {
      redirect(`${targetUrl.origin}/api/preview?token=${encodeURIComponent(token!)}`);
    }
  }

  (await draftMode()).enable();
  redirect(target);
}
