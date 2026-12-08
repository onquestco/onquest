import { describe, expect, it } from 'vitest';
import { expectNoProblems, validateEvent } from '@/lib/analytics/validate';
import { exportDownloadAllProperties, exportHref, exportOpenedProperties, exportSourceFrom } from './exportEvents';

const KEY = '00000000-0000-4000-8000-000000000001';

describe('instagram_export', () => {
  it('the links say where they were, and the screen reads it back', () => {
    expect(exportHref(KEY, 'share')).toBe(`/quests/${KEY}/export?from=share`);
    expect(exportSourceFrom(new URL(exportHref(KEY, 'share'), 'https://onquest.in').search)).toBe('publish_success');
    expect(exportSourceFrom('?from=manage')).toBe('manage_menu');
    expect(exportSourceFrom('')).toBeUndefined();
    expect(exportSourceFrom('?from=elsewhere')).toBeUndefined();
  });

  it('opened from "Your Quest is live!": no slide count', () => {
    const properties = exportOpenedProperties(KEY, 'publish_success');
    expect(properties).toEqual({ quest_id: KEY, action: 0, source: 0 });
    expectNoProblems('instagram_export', properties);
  });

  it('"Download all" from the ⋯ menu: 1 story + the slides', () => {
    const properties = exportDownloadAllProperties(KEY, 'manage_menu', 6);
    expect(properties).toEqual({ quest_id: KEY, action: 1, slide_count: 6, source: 1 });
    expectNoProblems('instagram_export', properties);
  });

  it('a link without ?from= is still sent, with only the source missing', () => {
    const { properties, problems } = validateEvent('instagram_export', exportOpenedProperties(KEY, undefined));
    expect(properties).toMatchObject({ quest_id: KEY, action: 0 });
    expect(problems).toEqual(['source: missing']);
  });
});
