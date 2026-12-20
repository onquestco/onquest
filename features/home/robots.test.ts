import { describe, expect, it } from 'vitest';
import robots from '@/app/robots';

// onquest.in/ is the indexable landing page: crawlers must be allowed there, and no disallow
// rule (they're prefixes) may cover it. /home stays disallowed: it's the app screen.
describe('robots.txt and the landing page', () => {
  const [everyone] = [robots().rules].flat();
  const list = (value: string | string[] | undefined) => [value ?? []].flat();

  it('allows / for search engines', () => {
    expect(everyone?.userAgent).toBe('*');
    expect(list(everyone?.allow)).toContain('/');
    expect(list(everyone?.disallow)).not.toContain('/');
    expect(list(everyone?.disallow).filter((rule) => '/'.startsWith(rule))).toEqual([]);
  });

  it('still keeps crawlers off /home', () => {
    expect(list(everyone?.disallow)).toContain('/home');
  });
});
