import { describe, it, expect } from 'vitest';
import { isPhone, isGuestCount, isVisitDate, PHONE_PATTERN, TEXT_PATTERN, CONTACT_PATTERN, POSTAL_PATTERN } from '../../lib/enquiry/rules';
import { EnquiryPayloadSchema } from '../../lib/enquiry/types';
import { TicketDetailsSchema } from '../../lib/booking/types';

// Browsers compile `pattern` with the v flag, anchored to the whole value.
const html = (pattern: string) => new RegExp(`^(?:${pattern})$`, 'v');
const NOW = Date.parse('2026-12-19T10:00:00Z');

describe('form rules', () => {
  it('phone: real numbers pass, junk does not', () => {
    for (const ok of ['+91 98765 43210', '040-2345 6789', '(040) 2345.6789', '9876543210']) expect(isPhone(ok), ok).toBe(true);
    for (const bad of ['', 'abc', '12345', '+91 98765 43210 1234 567', '98765x43210']) expect(isPhone(bad), bad).toBe(false);
  });

  it('guest count: whole numbers 1 to 9999', () => {
    expect(['1', '50', '9999'].every(isGuestCount)).toBe(true);
    expect(['0', '-5', '2.5', 'lots', '', '10000'].some(isGuestCount)).toBe(false);
  });

  it('visit date: real dates from today (a day of slack for India time) on', () => {
    expect(isVisitDate('2026-12-19', NOW)).toBe(true);
    expect(isVisitDate('2026-12-18', NOW)).toBe(true); // still the 18th on a UTC server just after midnight IST
    expect(isVisitDate('2026-12-17', NOW)).toBe(false);
    expect(isVisitDate('2027-02-31', NOW)).toBe(false);
    expect(isVisitDate('', NOW)).toBe(false);
  });

  it('HTML patterns compile under the v flag and agree with the server', () => {
    expect(html(PHONE_PATTERN).test('+91 98765 43210')).toBe(true);
    expect(html(PHONE_PATTERN).test('abc')).toBe(false);
    expect(html(TEXT_PATTERN).test('   ')).toBe(false);
    expect(html(TEXT_PATTERN).test(' Ananya ')).toBe(true);
    expect(html(CONTACT_PATTERN).test('a@b.in')).toBe(true);
    expect(html(CONTACT_PATTERN).test('+91 998 998 3029')).toBe(true);
    expect(html(CONTACT_PATTERN).test('call me')).toBe(false);
    expect(html(POSTAL_PATTERN).test('500032')).toBe(true);
    expect(html(POSTAL_PATTERN).test('050003')).toBe(false);
  });
});

describe('enquiry schemas', () => {
  const contact = { name: 'Ananya', email: 'a@b.in', phone: '+91 98765 43210', interest: 'Booking a Stay' };
  const parse = (data: object) => EnquiryPayloadSchema.safeParse({ type: 'contact', data });

  it('accepts a good enquiry and trims it', () => {
    const r = parse({ ...contact, name: '  Ananya  ' });
    expect(r.success && r.data.data.name).toBe('Ananya');
  });

  it('rejects blank names, bad phones and bad guest counts', () => {
    expect(parse({ ...contact, name: '   ' }).success).toBe(false);
    expect(parse({ ...contact, phone: 'abc' }).success).toBe(false);
    expect(parse({ ...contact, guestCount: '0' }).success).toBe(false);
    expect(parse({ ...contact, preferredDate: '2020-01-01' }).success).toBe(false);
  });

  it('plan an event needs a date', () => {
    const data = { name: 'A', phone: '9876543210', email: 'a@b.in', eventType: 'Wedding', eventDate: '', guestCount: '50', rooms: '' };
    expect(EnquiryPayloadSchema.safeParse({ type: 'plan_event', data }).success).toBe(false);
  });

  it('dining contact takes a phone or an email', () => {
    const data = { planningType: 'x', requestType: 'x', name: 'A', contact: 'a@b.in', eventDate: '2099-01-01', guestCount: '10', occasion: 'Anniversary', diningStyle: 'x', gatheringDescription: 'Dinner' };
    expect(EnquiryPayloadSchema.safeParse({ type: 'dining', data }).success).toBe(true);
    expect(EnquiryPayloadSchema.safeParse({ type: 'dining', data: { ...data, contact: '+91 98765 43210' } }).success).toBe(true);
    expect(EnquiryPayloadSchema.safeParse({ type: 'dining', data: { ...data, contact: 'tomorrow' } }).success).toBe(false);
  });

  it('ticket details need every field and a PIN code', () => {
    const d = { name: 'A', email: 'a@b.in', phone: '9876543210', address: '1 Road', city: 'Hyderabad', state: 'Telangana', postal: '500032' };
    expect(TicketDetailsSchema.safeParse(d).success).toBe(true);
    expect(TicketDetailsSchema.safeParse({ ...d, city: ' ' }).success).toBe(false);
    expect(TicketDetailsSchema.safeParse({ ...d, postal: '123' }).success).toBe(false);
  });
});
