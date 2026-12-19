import { z } from "zod";
import { isPhone, isVisitDate, isGuestCount, EMAIL_RE } from "./rules";

// Text is trimmed first, so "   " counts as empty.
const text = (max = 100) => z.string().trim().max(max);
const required = (message: string, max = 100) => z.string().trim().min(1, message).max(max);
const email = z.string().trim().max(100).regex(EMAIL_RE, "Please enter a valid email address");
const phone = z.string().trim().max(50).refine(isPhone, "Please enter a valid phone number");
const visitDate = z.string().trim().refine((v) => isVisitDate(v), "Please pick a date from today on");
const guests = z.string().trim().refine(isGuestCount, "Please enter the number of guests");

export const ContactEnquirySchema = z.object({
  name: required("Name is required"),
  email,
  phone,
  interest: text(),
  rooms: text().optional(),
  needCatering: z.boolean().optional(),
  message: text(2000).optional(),
  /** Things to do (resort): the experience asked about, preferred date (YYYY-MM-DD) and group size. */
  experience: text().optional(),
  preferredDate: visitDate.optional(),
  guestCount: guests.optional(),
}).strict();

export const DiningEnquirySchema = z.object({
  planningType: text(),
  requestType: text(),
  name: required("Name is required"),
  /** A phone number or an email address. */
  contact: z.string().trim().max(100).refine((v) => isPhone(v) || EMAIL_RE.test(v), "Please enter a phone number or email"),
  eventDate: visitDate,
  guestCount: guests,
  occasion: required("Occasion is required"),
  diningStyle: text(),
  gatheringDescription: required("Please tell us about the gathering", 2000),
}).strict();

export const PlanEventSchema = z.object({
  name: required("Name is required"),
  phone,
  email,
  eventType: text(),
  eventDate: visitDate,
  guestCount: guests,
  rooms: text(),
}).strict();

export const OffsiteEnquirySchema = z.object({
  planningType: required("Please select what you are planning"),
  afterHoursAddon: z.boolean(),
  purpose: z.array(text()).min(1).max(20),
  purposeOtherText: text(200).optional(),
  targetAudience: z.array(text()).min(1).max(20),
  audienceOtherText: text(200).optional(),
  expectedGuests: required("Please select expected guest count"),
  eventDuration: required("Please select event duration"),
  eventDate: visitDate,
  creativeDirection: required("Please select creative direction"),
  name: required("Name is required"),
  company: required("Company is required"),
  contactNumber: phone,
  email,
  designation: required("Designation is required"),
}).strict();

export const UnderTheSkyEnquirySchema = z.object({
  planningType: required("Please select what you are planning"),
  planningOtherText: text(200).optional(),
  occasionDetails: text(2000).optional(),
  preferredDate: visitDate,
  expectedGuests: guests,
  settingPreferences: z.array(text()).min(1).max(20),
  name: required("Name is required"),
  phoneNumber: phone,
  emailAddress: z.union([email, z.literal("")]).optional(),
}).strict();

export const EnquiryPayloadSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("contact"), data: ContactEnquirySchema }).strict(),
  z.object({ type: z.literal("dining"), data: DiningEnquirySchema }).strict(),
  z.object({ type: z.literal("plan_event"), data: PlanEventSchema }).strict(),
  z.object({ type: z.literal("offsite"), data: OffsiteEnquirySchema }).strict(),
  z.object({ type: z.literal("under_the_sky"), data: UnderTheSkyEnquirySchema }).strict(),
]);

export type EnquiryPayload = z.infer<typeof EnquiryPayloadSchema>;

export type EnquiryResult = {
  success: boolean;
  message: string;
  isDemo?: boolean;
  /** The backend's reference for this enquiry (e.g. TAV-7K3M-Q9PD), when it went through the backend. */
  referenceNo?: string;
  errors?: Record<string, string[]>;
};
