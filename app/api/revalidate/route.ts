import { revalidatePath, revalidateTag } from "next/cache";
import { MANIFEST_TAG } from "@/lib/media/types";
import { verifyRequest } from "@/lib/media/signing";

/**
 * Called by the Tavaro backend after a photo is published, over the private network, so the site
 * shows it on the next visit instead of within 5 minutes. Signed with the shared secret.
 */
export async function POST(request: Request) {
  const body = await request.text();
  if (!verifyRequest(request.headers.get("x-tavaro-timestamp"), request.headers.get("x-tavaro-signature"), body)) {
    return new Response(null, { status: 401 });
  }
  let tags: unknown;
  try {
    tags = (JSON.parse(body) as { tags?: unknown }).tags;
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!Array.isArray(tags) || !tags.every((t) => t === MANIFEST_TAG)) return new Response(null, { status: 400 });
  // "max": the next visitor still gets the cached page while the fresh one renders in the background.
  revalidateTag(MANIFEST_TAG, "max");
  // Pages built without the backend never fetched the manifest, so they carry no tag: refresh every page too.
  revalidatePath("/", "layout");
  return Response.json({ revalidated: true });
}
