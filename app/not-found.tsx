import Link from "next/link";
import { NotFoundNotice } from "@/components/shared/NotFoundNotice";
import { siteUrl } from "@/lib/subdomains";

export default function NotFound() {
  return (
    <NotFoundNotice
      title="This path doesn't lead anywhere yet."
      text="The page you're looking for may have moved, or never existed. Let's get you back to somewhere real."
    >
      <Link href={siteUrl("/")} className="btn solid">
        Back to Home
      </Link>
      <Link href="/contact" className="btn">
        Contact Us
      </Link>
    </NotFoundNotice>
  );
}
