import { describe, expect, it } from 'vitest';
import { expectNoProblems } from '@/lib/analytics/validate';
import { profileUpdatedProperties, type ProfileFields } from './profileEvents';

const before: ProfileFields = {
  name: 'Riya',
  handle: 'riya',
  avatarUrl: 'https://cdn.example/avatar/1/display.webp',
  homeCity: null,
  bio: 'Beaches',
};

describe('profile_updated', () => {
  it('names the fields that changed, in the sheet’s order, never the values', () => {
    const properties = profileUpdatedProperties(before, { ...before, bio: 'Hills', name: 'Riya S', homeCity: 'Pune' });
    expect(properties).toEqual({ fields_changed: 'name,city,bio', photo_removed_flg: false });
    if (properties) expectNoProblems('profile_updated', properties);
    for (const value of ['Hills', 'Riya S', 'Pune']) expect(JSON.stringify(properties)).not.toContain(value);
  });

  it('a new username and a removed photo', () => {
    const properties = profileUpdatedProperties(before, { ...before, handle: 'riya_s', avatarUrl: null });
    expect(properties).toEqual({ fields_changed: 'username,photo', photo_removed_flg: true });
    if (properties) expectNoProblems('profile_updated', properties);
  });

  it('a new photo is a change, not a removal', () => {
    expect(profileUpdatedProperties(before, { ...before, avatarUrl: 'https://cdn.example/avatar/2/display.webp' })).toEqual({
      fields_changed: 'photo',
      photo_removed_flg: false,
    });
  });

  it('nothing for a save that changed nothing; empty and missing are the same', () => {
    expect(profileUpdatedProperties(before, { ...before })).toBeNull();
    expect(profileUpdatedProperties(before, { ...before, homeCity: '' })).toBeNull();
  });
});
