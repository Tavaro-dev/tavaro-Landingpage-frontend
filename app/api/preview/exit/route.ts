import { draftMode } from "next/headers";
import { redirect } from "next/navigation";

/** Ends the draft-photo preview and goes back to the live site. */
export async function GET(request: Request) {
  (await draftMode()).disable();
  const back = request.headers.get("referer");
  redirect(back && new URL(back).host === new URL(request.url).host ? new URL(back).pathname : "/");
}
