import { describe, it, expect } from 'vitest';
import { signedInAuthScreenRedirect } from '../src/app/landing.js';
import { hrefFor } from '../src/app/routes.js';

describe('signedInAuthScreenRedirect', () => {
  it('redirects signed-in users off #/login to their role home', () => {
    expect(signedInAuthScreenRedirect('student', 'login')).toBe(hrefFor.dashboard());
    expect(signedInAuthScreenRedirect('coach', 'login')).toBe(hrefFor.coach());
    expect(signedInAuthScreenRedirect('teacher', 'login')).toBe(hrefFor.coach());
    expect(signedInAuthScreenRedirect('parent', 'login')).toBe(hrefFor.spark());
    expect(signedInAuthScreenRedirect('admin', 'login')).toBe(hrefFor.spark());
    expect(signedInAuthScreenRedirect('supervisor', 'login')).toBe(hrefFor.spark());
  });

  it('leaves explicit landing preview and all in-app routes untouched', () => {
    for (const screen of ['landing', 'dashboard', 'coach', 'pbl', 'settings', 'spark', 'courses', undefined, null]) {
      expect(signedInAuthScreenRedirect('student', screen)).toBeNull();
      expect(signedInAuthScreenRedirect('coach', screen)).toBeNull();
      expect(signedInAuthScreenRedirect('parent', screen)).toBeNull();
    }
    expect(signedInAuthScreenRedirect(null, 'login')).toBeNull();
    expect(signedInAuthScreenRedirect('', 'login')).toBeNull();
  });
});
