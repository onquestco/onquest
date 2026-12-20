import { describe, expect, it } from 'vitest';
import { siteVerification } from './siteVerification';

describe('siteVerification', () => {
  it('adds nothing when neither token is set', () => {
    expect(siteVerification({})).toBeUndefined();
    expect(siteVerification({ GOOGLE_SITE_VERIFICATION: ' ', BING_SITE_VERIFICATION: '' })).toBeUndefined();
  });

  it('puts the Google token in verification.google and Bing in msvalidate.01', () => {
    expect(siteVerification({ GOOGLE_SITE_VERIFICATION: 'g-token', BING_SITE_VERIFICATION: 'b-token' })).toEqual({
      google: 'g-token',
      other: { 'msvalidate.01': 'b-token' },
    });
  });

  it('works with only one of them', () => {
    expect(siteVerification({ GOOGLE_SITE_VERIFICATION: 'g-token' })).toEqual({ google: 'g-token' });
    expect(siteVerification({ BING_SITE_VERIFICATION: 'b-token' })).toEqual({ other: { 'msvalidate.01': 'b-token' } });
  });
});
