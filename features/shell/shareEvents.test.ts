import { describe, expect, it } from 'vitest';
import { expectNoProblems } from '@/lib/analytics/validate';
import { guideShareTarget, nativeOrCopy, shareClickProperties } from './shareEvents';

const KEY = '00000000-0000-4000-8000-000000000001';

describe('share_click', () => {
  it('your Quest from "Your Quest is live!", copied', () => {
    const properties = shareClickProperties(
      { contentType: 'quest', contentId: KEY, isOwner: true },
      'copy_link',
      'publish_success',
    );
    expect(properties).toEqual({ content_type: 0, content_id: KEY, channel: 0, source: 0, is_owner_flg: true });
    expectNoProblems('share_click', properties);
  });

  it('codes every content type, channel and source', () => {
    const cases = [
      [{ contentType: 'blog', contentId: KEY, isOwner: true }, 'whatsapp', 'publish_success', [1, 1, 0]],
      [{ contentType: 'quest', contentId: KEY, isOwner: false }, 'native', 'feed_card', [0, 2, 1]],
      [{ contentType: 'blog', contentId: KEY, isOwner: true }, 'copy_link', 'manage_menu', [1, 0, 2]],
      [{ contentType: 'guide', contentId: 'goa-in-3-days', isOwner: false }, 'native', 'top_bar', [3, 2, 3]],
      [{ contentType: 'profile', contentId: KEY, isOwner: true }, 'copy_link', 'profile', [2, 0, 4]],
    ] as const;
    for (const [target, channel, source, [contentType, channelCode, sourceCode]] of cases) {
      const properties = shareClickProperties(target, channel, source);
      expect([properties.content_type, properties.channel, properties.source]).toEqual([
        contentType,
        channelCode,
        sourceCode,
      ]);
      expectNoProblems('share_click', properties);
    }
  });

  it('the share sheet where the phone has one, else copy', () => {
    expect(nativeOrCopy(true)).toBe('native');
    expect(nativeOrCopy(false)).toBe('copy_link');
  });

  it("a guide's path names the guide; other paths name nothing", () => {
    expect(guideShareTarget('/guides/goa-in-3-days')).toEqual({
      contentType: 'guide',
      contentId: 'goa-in-3-days',
      isOwner: false,
    });
    expect(guideShareTarget('/@riya/blog/goa')).toBeUndefined();
    expect(guideShareTarget('/guides/Not A Slug')).toBeUndefined();
  });
});
