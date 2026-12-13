"use client";

import { createElement, useId, useState } from "react";
import { submitEnquiryAction } from "@/app/actions/enquiry";
import { CONTACT } from "@/lib/env";
import { currentSection } from "@/lib/subdomains";
import type { EnquiryPayload } from "./types";
import { EnquiryGuard, guardValues, TURNSTILE_SITE_KEY } from "./EnquiryGuard";

/**
 * Shared submit state for every enquiry form: submitting flag, error text,
 * success + demo flags. Catches thrown errors (e.g. network) so a form can
 * never get stuck on "Submitting…".
 */
export function useEnquirySubmit() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const guardId = useId();
  const [resetSignal, setResetSignal] = useState(0);

  /** Turnstile usually has a token within a second; wait a little if the visitor was quicker. */
  async function waitForToken(): Promise<string | undefined> {
    if (!TURNSTILE_SITE_KEY) return undefined;
    for (let i = 0; i < 40 && !guardValues(guardId).token && !guardValues(guardId).blocked; i++) {
      await new Promise((r) => setTimeout(r, 200));
    }
    return guardValues(guardId).token ?? undefined;
  }

  async function submit(payload: EnquiryPayload): Promise<boolean> {
    setIsSubmitting(true);
    setError(null);
    try {
      const turnstileToken = await waitForToken();
      if (TURNSTILE_SITE_KEY && !turnstileToken) {
        setError(
          guardValues(guardId).blocked
            ? `Our spam check couldn't load, often because of an ad blocker. Please allow challenges.cloudflare.com and reload, or reach us on ${CONTACT.phone} / ${CONTACT.email}.`
            : "Please complete the quick check below the form, then send again.",
        );
        return false;
      }
      const result = await submitEnquiryAction(payload, currentSection(), {
        honeypot: guardValues(guardId).honeypot || undefined,
        turnstileToken,
      });
      setResetSignal((n) => n + 1);
      if (result.success) {
        setIsDemo(Boolean(result.isDemo));
        setSubmitted(true);
        return true;
      }
      setError(result.message);
    } catch {
      setError(`We couldn't send this right now. Please try again, or reach us on ${CONTACT.phone} / ${CONTACT.email}.`);
    } finally {
      setIsSubmitting(false);
    }
    return false;
  }

  function reset() {
    setSubmitted(false);
    setError(null);
    setIsDemo(false);
  }

  /** Put inside the <form>: the honeypot field and, if configured, Turnstile. */
  const guard = createElement(EnquiryGuard, { id: guardId, resetSignal });

  return { submit, reset, isSubmitting, submitted, error, isDemo, guard };
}
