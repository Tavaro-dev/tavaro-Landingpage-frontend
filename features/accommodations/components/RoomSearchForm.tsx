"use client";

import { useId, useState } from "react";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { CustomSelect } from "@/components/ui/CustomSelect";
import styles from "./accommodations.module.css";

/** Check-out is at least one night after check-in (YYYY-MM-DD). */
function dayAfter(date: string) {
  if (!date) return undefined;
  const [y, m, d] = date.split("-").map(Number);
  const next = new Date(y, m - 1, d + 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
}

const ROOM_TYPE_OPTIONS = [
  { value: "Any", label: "Any Room Type" },
  { value: "Executive Rooms", label: "Executive Rooms" },
  { value: "Suites", label: "Suites" },
  { value: "Tavaro House", label: "Tavaro House" },
];

interface RoomSearchFormProps {
  /**
   * RELEASE 1: Intercept search submit to open third-party booking modal
   * RELEASE 2: Omit onSearchSubmit to revert to native GET navigation to /resorts/accommodations
   */
  onSearchSubmit?: (data: {
    checkin: string;
    checkout: string;
    guests: number;
    roomType: string;
  }) => void;
}

export function RoomSearchForm({ onSearchSubmit }: RoomSearchFormProps = {}) {
  const [checkin, setCheckin] = useState("");
  const [checkout, setCheckout] = useState("");
  const [roomType, setRoomType] = useState("Any");

  const uid = useId();
  const fieldId = (field: string) => `${uid}-${field}`;

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    if (onSearchSubmit) {
      e.preventDefault();
      const form = e.currentTarget;
      const guestsInput = form.elements.namedItem("guests") as HTMLInputElement | null;
      const guestsNum = guestsInput ? parseInt(guestsInput.value, 10) || 2 : 2;

      onSearchSubmit({
        checkin,
        checkout,
        guests: guestsNum,
        roomType,
      });
    }
    // RELEASE 2 RESTORATION:
    // If onSearchSubmit is not provided, form submits naturally to action="/resorts/accommodations" method="get"
  };

  return (
    <form
      className={styles["availability-search"]}
      action="/resorts/accommodations"
      method="get"
      onSubmit={handleSubmit}
    >
      <div className="availability-field">
        <label htmlFor={fieldId("checkin")}>Check-in</label>
        <CustomDatePicker
          id={fieldId("checkin")}
          name="checkin"
          value={checkin}
          placeholder="Select check-in"
          required
          onChange={(val) => setCheckin(val)}
        />
      </div>
      <div className="availability-field">
        <label htmlFor={fieldId("checkout")}>Check-out</label>
        <CustomDatePicker
          id={fieldId("checkout")}
          name="checkout"
          value={checkout}
          placeholder="Select check-out"
          minDate={dayAfter(checkin)}
          required
          onChange={(val) => setCheckout(val)}
        />
      </div>
      <div className="availability-field">
        <label htmlFor={fieldId("guests")}>Guests</label>
        <input id={fieldId("guests")} name="guests" type="number" min={1} max={20} step={1} required defaultValue={2} suppressHydrationWarning />
      </div>
      <div className="availability-field">
        <label htmlFor={fieldId("roomType")}>Room Type</label>
        <CustomSelect
          id={fieldId("roomType")}
          name="roomType"
          value={roomType}
          options={ROOM_TYPE_OPTIONS}
          onChange={(val) => setRoomType(val)}
        />
      </div>
      <button type="submit" className={`btn solid ${styles["availability-submit"]}`} suppressHydrationWarning>
        Check Availability
      </button>
    </form>
  );
}
