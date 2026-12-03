import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SECRET = 's'.repeat(40);

// Same format the backend makes (Tavaro-backend src/slots/landing-link.service.ts).
const token = (path: string, exp: number, secret = SECRET) => {
  const payload = Buffer.from(JSON.stringify({ path, exp })).toString('base64url');
  return `${payload}.${createHmac('sha256', secret).update(payload).digest('base64url')}`;
};

describe('Tavaro Management signing', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('TAVARO_SHARED_SECRET', SECRET);
  });
  afterEach(() => vi.unstubAllEnvs());

  it('accepts a fresh, correctly signed refresh request only', async () => {
    const { verifyRequest } = await import('../../lib/media/signing');
    const ts = String(Math.floor(Date.now() / 1000));
    const body = '{"tags":["media-manifest"]}';
    const sig = createHmac('sha256', SECRET).update(`${ts}.${body}`).digest('hex');
    expect(verifyRequest(ts, sig, body)).toBe(true);
    expect(verifyRequest(ts, sig, body + ' ')).toBe(false);
    expect(verifyRequest(ts, 'ab'.repeat(32), body)).toBe(false);
    expect(verifyRequest(ts, sig, body, Date.now() + 10 * 60_000)).toBe(false); // replayed later
    expect(verifyRequest(null, sig, body)).toBe(false);
  });

  it('opens valid preview links on this site only', async () => {
    const { verifyPreviewToken } = await import('../../lib/media/signing');
    const exp = Math.floor(Date.now() / 1000) + 600;
    expect(verifyPreviewToken(token('/resorts/venues', exp))).toBe('/resorts/venues');
    expect(verifyPreviewToken(token('/resorts', exp - 1200))).toBeNull(); // expired
    expect(verifyPreviewToken(token('/resorts', exp, 'x'.repeat(40)))).toBeNull(); // forged
    expect(verifyPreviewToken(token('//evil.example', exp))).toBeNull();
    expect(verifyPreviewToken(token('https://evil.example', exp))).toBeNull();
    expect(verifyPreviewToken('garbage')).toBeNull();
  });

  it('is off without a shared secret', async () => {
    vi.stubEnv('TAVARO_SHARED_SECRET', '');
    const { verifyPreviewToken } = await import('../../lib/media/signing');
    expect(verifyPreviewToken(token('/', Math.floor(Date.now() / 1000) + 600))).toBeNull();
  });
});
