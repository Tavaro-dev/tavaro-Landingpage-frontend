import type { ReactNode } from "react";

/** A "not found" page. It has no hero photo, so `no-hero-page` gives the header its dark-on-light look. */
export function NotFoundNotice({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section className="no-hero-page section on-dark tw:min-h-[70vh] tw:flex tw:items-center">
      <div className="container center-col">
        <p className="eyebrow center no-line tw:flex tw:justify-center">
          Tavaro
        </p>
        <h1 className="display-2 italic tw:mt-[24px]">{title}</h1>
        <p className="lede tw:mt-[20px] tw:max-w-[48ch] tw:ml-auto tw:mr-auto">{text}</p>
        <div className="tw:mt-[40px] tw:flex tw:gap-[18px] tw:justify-center tw:flex-wrap">{children}</div>
      </div>
    </section>
  );
}
