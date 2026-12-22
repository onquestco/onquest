import { describe, expect, it } from 'vitest';
import { keepSnapshotsOnly, maskAttribute, maskPageUrl, replayConfig, replayEnabled } from './replayConfig';

describe('replayEnabled', () => {
  it('needs both the key and the flag', () => {
    expect(replayEnabled('on', 'phc_x')).toBe(true);
    expect(replayEnabled(' ON ', 'phc_x')).toBe(true);
    expect(replayEnabled(undefined, 'phc_x')).toBe(false);
    expect(replayEnabled('off', 'phc_x')).toBe(false);
    expect(replayEnabled('on', undefined)).toBe(false);
    expect(replayEnabled('on', '')).toBe(false);
  });
});

describe('maskPageUrl', () => {
  it('keeps the route pattern only, never a handle, slug, key, query or hash', () => {
    expect(maskPageUrl('https://onquest.in/@riya/goa-k3f9x2?utm_source=x#day-2')).toBe(
      'https://onquest.in/@[handle]/[slug]',
    );
    expect(maskPageUrl('https://onquest.in/@riya')).toBe('https://onquest.in/@[handle]');
    expect(maskPageUrl('/quests/0f8c06e0-ff8e-4996-ada5-c17de627ae88/review')).toBe(
      'https://onquest.in/quests/[key]/review',
    );
    expect(maskPageUrl('https://onquest-git-x-on-quest.vercel.app/@riya/blog/monsoon-x1y2z3')).toBe(
      'https://onquest.in/@[handle]/blog/[slug]',
    );
  });

  it('keeps only the origin of other sites', () => {
    expect(maskPageUrl('https://abc.supabase.co/storage/v1/object/public/photos/u/1.webp')).toBe(
      'https://abc.supabase.co',
    );
  });
});

describe('maskAttribute', () => {
  it('turns links into route patterns', () => {
    expect(maskAttribute('href', '/@riya/goa-k3f9x2')).toBe('https://onquest.in/@[handle]/[slug]');
    expect(maskAttribute('HREF', 'https://onquest.in/@riya')).toBe('https://onquest.in/@[handle]');
    expect(maskAttribute('href', '#day-2')).toBe('#day-2');
  });

  it('drops photo links and background images', () => {
    expect(maskAttribute('src', 'https://abc.supabase.co/storage/v1/object/public/photos/1.webp')).toBe('');
    expect(maskAttribute('srcset', '/a.webp 1x, /b.webp 2x')).toBe('');
    expect(maskAttribute('style', 'width: 10px; background-image: url("https://x.co/p.webp")')).toBe(
      'width: 10px; background-image: none',
    );
  });

  it('hides text that can sit in attributes', () => {
    expect(maskAttribute('alt', 'Riya at Baga beach')).toBe('*');
    expect(maskAttribute('aria-label', 'Like Riya’s Quest')).toBe('*');
    expect(maskAttribute('title', 'Goa in 3 days')).toBe('*');
    expect(maskAttribute('value', 'my caption')).toBe('*');
    expect(maskAttribute('class', 'rounded-pill bg-brand-strong')).toBe('rounded-pill bg-brand-strong');
  });
});

describe('replayConfig', () => {
  const config = replayConfig('anon_0f8c06e0-ff8e-4996-ada5-c17de627ae88');

  it('records through our route and sends no events of its own', () => {
    expect(config.api_host).toBe('/ingest/replay');
    expect(config.autocapture).toBe(false);
    expect(config.capture_pageview).toBe(false);
    expect(config.capture_pageleave).toBe(false);
    expect(config.capture_performance).toBe(false);
    expect(config.disable_external_dependency_loading).toBe(true);
    expect(config.bootstrap?.distinctID).toBe('anon_0f8c06e0-ff8e-4996-ada5-c17de627ae88');
  });

  it('hides all text, inputs and images', () => {
    expect(config.session_recording?.maskAllInputs).toBe(true);
    expect(config.session_recording?.maskTextSelector).toBe('*');
    expect(config.session_recording?.blockSelector).toContain('img');
    expect(config.session_recording?.blockSelector).toContain('input[type="file"]');
    expect(config.session_recording?.recordBody).toBe(false);
    expect(config.enable_recording_console_log).toBe(false);
  });

  it('lets only $snapshot events out', () => {
    const snapshot = { uuid: 'u', event: '$snapshot', properties: {} };
    expect(keepSnapshotsOnly(snapshot)).toBe(snapshot);
    expect(keepSnapshotsOnly({ uuid: 'u', event: '$pageview', properties: {} })).toBeNull();
    expect(keepSnapshotsOnly({ uuid: 'u', event: '$autocapture', properties: {} })).toBeNull();
  });
});
