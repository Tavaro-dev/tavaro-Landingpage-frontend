import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { submitEnquiryAction as SubmitEnquiryActionType } from '../../app/actions/enquiry';
import { LEKVYA } from '../../lib/env';

// Stand-in keys: the real ones live in .env, which tests never read.
const KEYS = { resort: 'pk_test_resort', experiences: 'pk_test_experiences' };

describe('Enquiry Service', () => {
  let submitEnquiryAction: typeof SubmitEnquiryActionType;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    vi.resetModules();
    vi.stubEnv('LEKVYA_KEY_RESORT', KEYS.resort);
    vi.stubEnv('LEKVYA_KEY_EXPERIENCES', KEYS.experiences);
    fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('should send contact enquiries to Lekvya', async () => {
    const { submitEnquiryAction: action } = await import('../../app/actions/enquiry');
    submitEnquiryAction = action;

    const result = await submitEnquiryAction({
      type: 'contact',
      data: {
        name: 'Jane Doe',
        email: 'jane@example.com',
        phone: '1234567890',
        interest: 'Booking a Stay',
        message: 'Hello'
      }
    });

    expect(result.success).toBe(true);
    expect(result.isDemo).toBe(false);
    expect(fetchMock).toHaveBeenCalledOnce();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(LEKVYA.sendFormUrl);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toMatchObject({
      publicKey: KEYS.resort,
      formName: 'Contact',
      enquiryType: 'contact',
      name: 'Jane Doe',
      email: 'jane@example.com',
      phone: '1234567890',
      interest: 'Booking a Stay',
      message: 'Hello',
    });
  });

  it('sends each brand site to its own inbox, and everything else to the resort one', async () => {
    const { submitEnquiryAction: action } = await import('../../app/actions/enquiry');
    const data = { name: 'Jane Doe', email: 'jane@example.com', phone: '1234567890', interest: 'Booking a Stay' };
    const keyFor = async (site?: string) => {
      fetchMock.mockClear();
      await action({ type: 'contact', data }, site);
      return JSON.parse(fetchMock.mock.calls[0][1].body).publicKey;
    };

    expect(await keyFor('resort')).toBe(KEYS.resort);
    expect(await keyFor('experiences')).toBe(KEYS.experiences);
    expect(await keyFor('mare')).toBe(KEYS.resort); // no key of its own yet
    expect(await keyFor(undefined)).toBe(KEYS.resort); // group pages
    expect(await keyFor('toString')).toBe(KEYS.resort); // not a site
  });

  it('does not send, and says so, when no key is set', async () => {
    vi.stubEnv('LEKVYA_KEY_RESORT', '');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { submitEnquiryAction: action } = await import('../../app/actions/enquiry');
    const data = { name: 'Jane Doe', email: 'jane@example.com', phone: '1234567890', interest: 'Booking a Stay' };

    const result = await action({ type: 'contact', data });
    expect(result.success).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('should return a friendly error when Lekvya responds with a failure', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });

    const { submitEnquiryAction: action } = await import('../../app/actions/enquiry');
    submitEnquiryAction = action;

    const result = await submitEnquiryAction({
      type: 'contact',
      data: {
        name: 'Jane Doe',
        email: 'jane@example.com',
        phone: '1234567890',
        interest: 'Booking a Stay',
        message: 'Hello'
      }
    });

    expect(result.success).toBe(false);
    expect(result.isDemo).toBe(false);
    expect(result.message).toContain('celebrate@tavaro.in');
  });

  it('should return validation errors for malformed input and strictly reject unknowns', async () => {
    const { submitEnquiryAction: action } = await import('../../app/actions/enquiry');
    submitEnquiryAction = action;
    const { enquiryService } = await import('../../lib/enquiry/service');

    const spy = vi.spyOn(enquiryService, 'submitEnquiry');

    try {
      // 1. Missing required field / malformed
      let result = await submitEnquiryAction({
        type: 'contact',
        data: {
          name: '', // Invalid: empty
          email: 'not-an-email', // Invalid email
          phone: '1234567890',
          interest: 'Booking a Stay',
        }
      });

      expect(result.success).toBe(false);
      expect(result.errors).toBeDefined();

      // 2. Extra unknown key (strict validation)
      result = await submitEnquiryAction({
        type: 'contact',
        data: {
          name: 'Jane Doe',
          email: 'jane@example.com',
          phone: '1234567890',
          interest: 'Booking a Stay',
          message: 'Hello',
          extraUnknownField: true, // Should cause failure
        }
      });

      expect(result.success).toBe(false);
      expect(result.errors).toBeDefined();

      expect(spy).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });

  it('should handle all valid enquiry types', async () => {
    const { submitEnquiryAction: action } = await import('../../app/actions/enquiry');
    submitEnquiryAction = action;

    const validDining = {
      type: 'dining',
      data: {
        planningType: 'Private Dining',
        requestType: 'Event Menu',
        name: 'Jane Doe',
        contact: '1234567890',
        eventDate: '2027-10-10',
        guestCount: '10',
        occasion: 'Birthday',
        diningStyle: 'Plated',
        gatheringDescription: 'Looking forward to it'
      }
    };

    const result = await submitEnquiryAction(validDining);
    expect(result.success).toBe(true);
    expect(result.isDemo).toBe(false);

    expect(fetchMock).toHaveBeenCalledOnce();
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).toMatchObject({
      formName: 'Dining Enquiry',
      enquiryType: 'dining',
      name: 'Jane Doe',
      contact: '1234567890',
      phone: '1234567890',
    });
  });
});

describe('Enquire page inbox routing', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('sends the root-domain Contact form by the interest picked; a brand site still wins', async () => {
    vi.resetModules();
    vi.stubEnv('LEKVYA_KEY_RESORT', 'pk_resort');
    vi.stubEnv('LEKVYA_KEY_RESIDENCES', 'pk_residences');
    vi.stubEnv('LEKVYA_KEY_MARE', 'pk_mare');
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    const { submitEnquiryAction } = await import('../../app/actions/enquiry');
    const send = (interest: string, site?: string) =>
      submitEnquiryAction({ type: 'contact', data: { name: 'J', email: 'j@example.com', phone: '9876543210', interest } }, site);
    const keyOf = (i: number) => JSON.parse(fetchMock.mock.calls[i][1].body).publicKey;

    await send('A Residence');
    await send('Màre');
    await send('Something Else');
    await send('A Residence', 'mare');
    expect([0, 1, 2, 3].map(keyOf)).toEqual(['pk_residences', 'pk_mare', 'pk_resort', 'pk_mare']);
  });
});

describe('Enquiry Service via the Tavaro backend', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  const payload = {
    type: 'contact' as const,
    data: { name: 'Jane Doe', email: 'jane@example.com', phone: '1234567890', interest: 'Booking a Stay' },
  };

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('TAVARO_API_URL', 'http://api:3000/');
    vi.stubEnv('TAVARO_API_KEY', 'k'.repeat(64));
    vi.stubEnv('LEKVYA_KEY_RESORT', 'pk_should_not_be_used');
    fetchMock = vi.fn().mockResolvedValue({ status: 202, json: async () => ({ referenceNo: 'TAV-ABCD-2345' }) });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('sends the enquiry to the backend with the API key and returns its reference', async () => {
    const { enquiryService, BackendEnquiryService } = await import('../../lib/enquiry/service');
    expect(enquiryService).toBeInstanceOf(BackendEnquiryService);

    const result = await enquiryService.submitEnquiry(payload, 'residences', {
      ip: '203.0.113.9',
      pageUrl: 'https://residences.tavaro.in/?utm_source=instagram&x=1',
    });

    expect(result).toMatchObject({ success: true, referenceNo: 'TAV-ABCD-2345' });
    expect(result.message).toContain('TAV-ABCD-2345');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://api:3000/public/forms');
    expect(init.headers['X-Api-Key']).toBe('k'.repeat(64));
    expect(JSON.parse(init.body)).toEqual({
      form: payload,
      site: 'residences',
      pageUrl: 'https://residences.tavaro.in/?utm_source=instagram&x=1',
      utm: { utm_source: 'instagram' },
      client: { ip: '203.0.113.9' },
    });
  });

  it('passes on the backend’s "too many enquiries" message', async () => {
    fetchMock.mockResolvedValue({ status: 429, json: async () => ({ message: 'Please try again a little later.' }) });
    const { enquiryService } = await import('../../lib/enquiry/service');
    expect(await enquiryService.submitEnquiry(payload)).toMatchObject({
      success: false,
      message: 'Please try again a little later.',
    });
  });

  it('sends straight to Lekvya when the backend is unreachable or failing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { enquiryService } = await import('../../lib/enquiry/service');
    for (const backend of [() => Promise.reject(new Error('ECONNREFUSED')), () => Promise.resolve({ status: 502 })]) {
      fetchMock.mockReset();
      fetchMock.mockImplementationOnce(backend).mockResolvedValueOnce({ ok: true });
      const result = await enquiryService.submitEnquiry(payload);
      expect(result.success).toBe(true);
      expect(fetchMock.mock.calls[1][0]).toBe(LEKVYA.sendFormUrl);
      expect(JSON.parse(fetchMock.mock.calls[1][1].body).publicKey).toBe('pk_should_not_be_used');
    }
  });

  it('does not fall back on a rejected enquiry (4xx), and fails kindly with no Lekvya key', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchMock.mockResolvedValue({ status: 422, json: async () => ({}) });
    let { enquiryService } = await import('../../lib/enquiry/service');
    expect((await enquiryService.submitEnquiry(payload)).success).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.resetModules();
    vi.stubEnv('LEKVYA_KEY_RESORT', '');
    fetchMock.mockReset().mockRejectedValue(new Error('ECONNREFUSED'));
    ({ enquiryService } = await import('../../lib/enquiry/service'));
    const result = await enquiryService.submitEnquiry(payload);
    expect(result.success).toBe(false);
    expect(result.message).toContain('+91');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('Enquiry bot protection', () => {
  const payload = {
    type: 'contact' as const,
    data: { name: 'Bot', email: 'bot@example.com', phone: '1', interest: 'x' },
  };
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('quietly ignores a filled honeypot when sending to Lekvya directly', async () => {
    vi.resetModules();
    vi.stubEnv('TAVARO_API_URL', '');
    vi.stubEnv('LEKVYA_KEY_RESORT', 'pk_test');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { enquiryService } = await import('../../lib/enquiry/service');
    const result = await enquiryService.submitEnquiry(payload, undefined, { honeypot: 'http://spam' });
    expect(result.success).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('passes the honeypot and Turnstile token to the backend, and its verification message back', async () => {
    vi.resetModules();
    vi.stubEnv('TAVARO_API_URL', 'http://api:3000');
    vi.stubEnv('TAVARO_API_KEY', 'k'.repeat(64));
    const fetchMock = vi.fn().mockResolvedValue({
      status: 400,
      json: async () => ({ code: 'VERIFICATION_FAILED', message: 'Please complete the verification and try again.' }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const { enquiryService } = await import('../../lib/enquiry/service');
    const result = await enquiryService.submitEnquiry(payload, undefined, { turnstileToken: 'tok', honeypot: 'x' });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({ turnstileToken: 'tok', honeypot: 'x' });
    expect(result).toEqual({ success: false, message: 'Please complete the verification and try again.', isDemo: false });
  });
});
