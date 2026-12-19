"use client";

import { useId, useRef, useState } from "react";
import { ThankYouModal } from "@/components/shared/ThankYou";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { useEnquirySubmit } from "@/lib/enquiry/useEnquirySubmit";
import styles from "./ContactForm.module.css";
import { INTEREST_OPTIONS } from "../interests";
import { TEXT_PATTERN, PHONE_PATTERN, PHONE_TITLE } from "@/lib/enquiry/rules";

const ROOM_OPTIONS = [
  { value: "", label: "Select no. of rooms" },
  { value: "No rooms required", label: "No rooms required" },
  { value: "1 Room", label: "1 Room" },
  { value: "2 - 4 Rooms", label: "2 - 4 Rooms" },
  { value: "5 - 8 Rooms", label: "5 - 8 Rooms" },
  { value: "9 - 12 Rooms", label: "9 - 12 Rooms" },
  { value: "Entire Estate (13 Rooms)", label: "Entire Estate (13 Rooms)" },
];

export default function ContactForm() {
  const [interest, setInterest] = useState("Booking a Stay");
  const [rooms, setRooms] = useState("");
  const [needCatering, setNeedCatering] = useState(false);
  const { submit, reset, isSubmitting, submitted, error: submitError, isDemo, guard } = useEnquirySubmit();
  const formRef = useRef<HTMLFormElement>(null);

  const uid = useId();
  const fieldId = (field: string) => `${uid}-${field}`;

  const isEvent = interest === "Planning an Event";

  return (
    <form
      ref={formRef}
      className={`split-body ${styles.card}`}
      onSubmit={async (e) => {
        e.preventDefault();
        
        const form = new FormData(e.currentTarget);
        await submit({
          type: "contact",
          data: {
            name: String(form.get("name") || ""),
            email: String(form.get("email") || ""),
            phone: String(form.get("phone") || ""),
            interest,
            rooms: isEvent ? rooms : undefined,
            needCatering: isEvent ? needCatering : undefined,
            message: String(form.get("message") || ""),
          },
        });
      }}
    >
      <div className={styles.head}>
        <p className="eyebrow">Enquiry form</p>
        <p className={styles.note}>
          Fields marked <span className={styles.required} aria-hidden="true">*</span> are required.
        </p>
      </div>

      <div className="form-grid">
        <div className="field">
          <label htmlFor={fieldId("name")}>
            Full Name <span className={styles.required} aria-hidden="true">*</span>
          </label>
          <input id={fieldId("name")} name="name" type="text" autoComplete="name" placeholder="Your full name" required pattern={TEXT_PATTERN} title="Please fill in this field." disabled={submitted} suppressHydrationWarning />
        </div>
        <div className="field">
          <label htmlFor={fieldId("email")}>
            Email <span className={styles.required} aria-hidden="true">*</span>
          </label>
          <input id={fieldId("email")} name="email" type="email" autoComplete="email" placeholder="you@example.com" required disabled={submitted} suppressHydrationWarning />
        </div>
        <div className="field">
          <label htmlFor={fieldId("phone")}>
            Phone / WhatsApp <span className={styles.required} aria-hidden="true">*</span>
          </label>
          <input id={fieldId("phone")} name="phone" type="tel" autoComplete="tel" placeholder="+91 98765 43210" required pattern={PHONE_PATTERN} title={PHONE_TITLE} disabled={submitted} suppressHydrationWarning />
        </div>
        <div className="field">
          <label htmlFor={fieldId("interest")}>I&apos;m interested in</label>
          <CustomSelect
            id={fieldId("interest")}
            value={interest}
            options={INTEREST_OPTIONS}
            onChange={(val) => setInterest(val)}
          />
        </div>

        {isEvent && (
          <>
            <div className="field">
              <label htmlFor={fieldId("rooms")}>Rooms</label>
              <CustomSelect
                id={fieldId("rooms")}
                value={rooms}
                options={ROOM_OPTIONS}
                placeholder="Select no. of rooms"
                onChange={(val) => setRooms(val)}
              />
            </div>
            <div className={`field ${styles["checkbox-field"]} tw:self-end tw:pb-[10px]`}>
              <label className={styles["checkbox-label"]}>
                <input
                  type="checkbox"
                  checked={needCatering}
                  onChange={(e) => setNeedCatering(e.target.checked)}
                  disabled={submitted}
                  suppressHydrationWarning
                />
                <span>I need catering</span>
              </label>
            </div>
          </>
        )}

        <div className="field full">
          <label htmlFor={fieldId("message")}>Message / Details</label>
          <textarea id={fieldId("message")} name="message" rows={4} placeholder="Dates, number of guests, the occasion, or anything else we should know" disabled={submitted || isSubmitting} suppressHydrationWarning />
        </div>
      </div>
      
      {submitError && (
        <div className="form-error tw:mt-[20px] tw:text-(color:--danger)">
          {submitError}
        </div>
      )}

      <div className={styles.actions}>
        <button type="submit" className="btn solid" disabled={submitted || isSubmitting} suppressHydrationWarning>
          {isSubmitting ? "SUBMITTING..." : "ENQUIRE"} <span className="btn-arrow">→</span>
        </button>
      </div>
      <ThankYouModal
        open={submitted}
        isDemo={isDemo}
        onClose={() => {
          // A clean form for the next enquiry.
          formRef.current?.reset();
          setInterest("Booking a Stay");
          setRooms("");
          setNeedCatering(false);
          reset();
        }}
      />
      {guard}
    </form>
  );
}
