import { describe, expect, it } from 'vitest';
import { QUEST_SOURCE_CODE } from './analytics/codes';
import { withSrc } from './analytics/src';
import { EXAMPLE_QUEST_PATH } from './site';

describe("What's a Quest? 'See an example'", () => {
  it('opens a real Quest page, not the /demo sample', () => {
    expect(EXAMPLE_QUEST_PATH).toBe('/@alok/the-madikeri-diary');
    expect(EXAMPLE_QUEST_PATH).toMatch(/^\/@[a-z0-9_]+\/[a-z0-9-]+$/);
  });

  it("is tagged as the 'example' source for quest_viewed", () => {
    expect(withSrc(EXAMPLE_QUEST_PATH, QUEST_SOURCE_CODE.example)).toBe('/@alok/the-madikeri-diary?src=9');
  });
});
