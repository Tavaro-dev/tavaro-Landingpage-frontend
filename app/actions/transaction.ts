"use server";

import type { PaymentResult } from "../../lib/payment/types";
import { PaymentRequestSchema } from "../../lib/payment/types";
import type { BookingResult } from "../../lib/booking/types";
import { BookingRequestSchema } from "../../lib/booking/types";
import { paymentService } from "../../lib/payment/service";
import { bookingService } from "../../lib/booking/service";
import type { BookingQuote } from "../../lib/booking/types";
import { QuoteRequestSchema, TicketDetailsSchema } from "../../lib/booking/types";
import { DEMO_SERVICES } from "../../lib/env";

export async function processPaymentAction(req: unknown): Promise<PaymentResult> {
  const result = PaymentRequestSchema.safeParse(req);
  if (!result.success) {
    return {
      success: false,
      error: "Invalid payment request data.",
      errorCode: "VALIDATION_ERROR",
    };
  }

  // This executes on the server. The underlying service handles the NODE_ENV check
  // and routes to the UnavailablePaymentService in production, ensuring mock
  // implementations are never executed in production.
  return paymentService.processPayment(result.data);
}

// Pricing is computed server-side so quote logic never ships to the browser.
export async function createQuoteAction(req: unknown): Promise<BookingQuote | null> {
  const result = QuoteRequestSchema.safeParse(req);
  if (!result.success) return null;
  try {
    return await bookingService.createQuote(result.data);
  } catch {
    return null; // unknown room/enhancement id, e.g. a stale cart
  }
}

export async function createBookingAction(req: unknown): Promise<BookingResult> {
  const result = BookingRequestSchema.safeParse(req);
  if (!result.success) {
    return {
      status: "failed",
      errorCode: "VALIDATION_ERROR",
      message: "Invalid booking request data.",
    };
  }

  return bookingService.createBooking(result.data);
}

export async function createTicketBookingAction(details?: unknown) {
  if (!DEMO_SERVICES) {
    return {
      success: false,
      error: "Ticket booking is disabled in production. Please contact us directly.",
    };
  }
  if (!TicketDetailsSchema.safeParse(details).success) {
    return { success: false, error: "Please check your details and try again." };
  }
  return {
    success: true,
    reference: `TAV-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
  };
}
