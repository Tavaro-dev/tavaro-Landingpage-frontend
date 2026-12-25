import Link from "next/link";
import { NotFoundNotice } from "@/components/shared/NotFoundNotice";

/** An event taken off sale: older links, and a copy of the list saved a moment ago, still point here. */
export default function ExperienceNotFound() {
  return (
    <NotFoundNotice
      title="This experience isn't available."
      text="It may be over, or no longer on sale. See what else is coming up at Tavaro."
    >
      <Link href="/experiences" className="btn solid">
        See Experiences
      </Link>
      <Link href="/contact" className="btn">
        Contact Us
      </Link>
    </NotFoundNotice>
  );
}
