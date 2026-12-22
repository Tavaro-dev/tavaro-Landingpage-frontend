import { describe, it, expect } from "vitest";
import { toEventItem } from "../../lib/content/ticketed";
import { EVENTS, getPastEvents, isBookable, type EventItem } from "../../lib/content/events";

describe("Event booking window", () => {
  it("keeps a multi-date event bookable until its last date", () => {
    const rain: EventItem = {
      ...EVENTS[0],
      date: "2026-09-05",
      extraDates: ["2026-09-12", "2026-09-19"],
      ticketTypes: [{ id: "t", name: "Ticket", price: 800, description: "" }],
    };
    expect(isBookable(rain, new Date("2026-09-10T12:00:00"))).toBe(true);
    expect(isBookable(rain, new Date("2026-09-19T20:00:00"))).toBe(true);
    expect(isBookable(rain, new Date("2026-09-20T00:00:01"))).toBe(false);
  });
});

describe("Past experiences", () => {
  it("lists the newest first and the undated ones last", () => {
    const dates = getPastEvents(EVENTS, new Date("2026-11-24")).map((e) => e.date);
    expect(dates.slice(-2)).toEqual([undefined, undefined]);
    const dated = dates.filter(Boolean) as string[];
    expect(dated).toEqual([...dated].sort().reverse());
  });
});

describe("Events published from the dashboard", () => {
  const event = {
    id: "e", title: "E", description: "", about: "", category: "", venue: "", duration: null, imageSrc: "/photos/abc", imageAlt: "",
    slots: ["2027-02-13T12:30:00+00:00", "2027-02-13T19:00:00+00:00"], ticketTypes: [{ id: "t", name: "T", description: "", price: 80050 }],
  };
  it("shows India dates and rupees, and drops dates that have gone", () => {
    const item = toEventItem(event, Date.parse("2027-01-01"));
    expect([item.date, item.extraDates, item.times]).toEqual(["2027-02-13", ["2027-02-14"], ["18:00", "00:30"]]);
    expect(item.ticketTypes?.[0].price).toBe(800.5);
    expect(toEventItem(event, Date.parse("2027-02-13T13:00:00Z")).date).toBe("2027-02-14");
  });
});
