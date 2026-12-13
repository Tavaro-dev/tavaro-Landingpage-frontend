import { draftMode } from "next/headers";
import { redirect } from "next/navigation";

/** Ends the draft-photo preview and goes back to the live site. */
export async function GET(request: Request) {
  (await draftMode()).disable();
  const back = URL.parse(request.headers.get("referer") ?? "");
  redirect(back && back.host === new URL(request.url).host ? back.pathname : "/");
}
