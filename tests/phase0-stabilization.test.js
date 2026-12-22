import { describe, it, expect } from 'vitest';
import { createApp } from '../server/app.js';
import ltiRouter from '../server/routes/lti.js';
import { getOrCreateKeyPair } from '../server/lib/lti.js';

function dispatchRouter(router, { method = 'GET', url = '/', headers = {}, body = {} }) {
  return new Promise((resolve) => {
    let statusCode = 200;
    const req = { method, url, headers, body, query: {} };
    const res = {
      setHeader() {},
      set() {},
      status(s) { statusCode = s; return this; },
      json(payload) { resolve({ statusCode, body: payload }); return this; },
      send(payload) { resolve({ statusCode, body: payload }); return this; }
    };
    router.handle(req, res, (err) => {
      resolve({ statusCode: err ? 500 : 404, body: err || null });
    });
  });
}

describe('Phase 0 Technical Stabilization Guards', () => {
  it('wires a real Gemini adapter into createApp when geminiApiKey is provided', () => {
    const app = createApp({ geminiApiKey: 'synthetic-test-key-12345', geminiModel: 'gemini-3.5-flash-lite' });
    expect(app.locals.geminiConfig.configured).toBe(true);
    expect(app.locals.geminiConfig.model).toBe('gemini-3.5-flash-lite');
  });

  it('requires authentication on POST /api/lti/diagnostics when LTI is enabled', async () => {
    const prev = process.env.EDMENTUM_LTI_ENABLED;
    process.env.EDMENTUM_LTI_ENABLED = 'true';
    try {
      const res = await dispatchRouter(ltiRouter, {
        method: 'POST',
        url: '/diagnostics',
        headers: {}
      });
      expect([401, 500]).toContain(res.statusCode);
    } finally {
      if (prev !== undefined) process.env.EDMENTUM_LTI_ENABLED = prev;
      else delete process.env.EDMENTUM_LTI_ENABLED;
    }
  });

  it('keeps LTI keypair generation working in non-production test environments', () => {
    const kp = getOrCreateKeyPair();
    expect(kp.jwk.kty).toBe('RSA');
    expect(kp.jwk.alg).toBe('RS256');
  });
});
