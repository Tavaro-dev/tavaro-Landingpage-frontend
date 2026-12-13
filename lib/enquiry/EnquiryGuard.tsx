"use client";

import { useEffect, useRef } from "react";

/** Cloudflare Turnstile site key (public). Unset = no Turnstile; the honeypot still applies. */
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

type Turnstile = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let scriptLoading: Promise<void> | null = null;
function loadTurnstile(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  scriptLoading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      scriptLoading = null;
      reject(new Error("Turnstile failed to load"));
    };
    document.head.appendChild(s);
  });
  return scriptLoading;
}

/** Visually hidden, but still in the form for bots that fill in every field. */
const HIDDEN: React.CSSProperties = {
  position: "absolute",
  left: "-10000px",
  width: 1,
  height: 1,
  overflow: "hidden",
};

/**
 * Bot protection placed inside every enquiry form (via useEnquirySubmit's `guard`):
 * - a honeypot field people never see or fill in; a bot that fills it is quietly ignored;
 * - Cloudflare Turnstile when NEXT_PUBLIC_TURNSTILE_SITE_KEY is set. It's invisible for almost
 *   everyone and only asks for a click when Cloudflare is unsure.
 */
/** `blocked`: the Turnstile script could not load (often an ad blocker), so no token will ever come. */
type GuardValues = { honeypot: string; token: string | null; blocked?: boolean };

/** Per form (by its useId): written from events here, read by useEnquirySubmit when sending. */
const values = new Map<string, GuardValues>();
const update = (id: string, patch: Partial<GuardValues>) =>
  values.set(id, { honeypot: "", token: null, ...values.get(id), ...patch });
export const guardValues = (id: string): GuardValues => values.get(id) ?? { honeypot: "", token: null };

export function EnquiryGuard({
  id,
  resetSignal,
}: {
  id: string;
  /** Changes after each submit: tokens are single-use. */
  resetSignal: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !box.current) return;
    let cancelled = false;
    loadTurnstile()
      .then(() => {
        if (cancelled || !box.current || !window.turnstile) return;
        widget.current = window.turnstile.render(box.current, {
          sitekey: TURNSTILE_SITE_KEY,
          appearance: "interaction-only",
          callback: (t: string) => update(id, { token: t }),
          "expired-callback": () => update(id, { token: null }),
          "error-callback": () => update(id, { token: null }),
        });
      })
      .catch(() => update(id, { token: null, blocked: true }));
    return () => {
      cancelled = true;
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = null;
      values.delete(id);
    };
  }, [id]);

  useEffect(() => {
    if (resetSignal && widget.current) {
      update(id, { token: null });
      window.turnstile?.reset(widget.current);
    }
  }, [resetSignal, id]);

  return (
    <>
      <div style={HIDDEN} aria-hidden="true">
        <label>
          Leave this field empty
          <input
            type="text"
            name="company_website"
            tabIndex={-1}
            autoComplete="off"
            onChange={(e) => update(id, { honeypot: e.target.value })}
          />
        </label>
      </div>
      {TURNSTILE_SITE_KEY && <div ref={box} style={{ marginTop: 8 }} />}
    </>
  );
}
