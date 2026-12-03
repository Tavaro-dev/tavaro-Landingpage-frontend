import { draftMode } from "next/headers";
import { TAVARO_API } from "../env";
import { MANIFEST_TAG, type MediaManifest } from "./types";

/**
 * The photos published from Tavaro Management. Cached and shared by every page; the backend asks
 * for a refresh when something is published (app/api/revalidate), and it refreshes by itself every
 * 5 minutes anyway. In preview (draft mode) it shows drafts and is never cached.
 *
 * Never fails a page: if the backend is unset or unreachable, every photo stays the built-in file.
 */
export async function getMediaManifest(): Promise<{ manifest: MediaManifest; preview: boolean }> {
  const preview = (await draftMode()).isEnabled;
  if (!TAVARO_API.url || !TAVARO_API.key) return { manifest: {}, preview };
  try {
    const res = await fetch(`${TAVARO_API.url}/public/media/manifest${preview ? "?preview=1" : ""}`, {
      headers: { "X-Api-Key": TAVARO_API.key },
      signal: AbortSignal.timeout(3000),
      ...(preview ? { cache: "no-store" as const } : { next: { revalidate: 300, tags: [MANIFEST_TAG] } }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { slots } = (await res.json()) as { slots: MediaManifest };
    return { manifest: slots ?? {}, preview };
  } catch (err) {
    console.warn("Page images: using built-in photos;", (err as Error).message);
    return { manifest: {}, preview };
  }
}
