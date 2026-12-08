import type { EventProps } from '@/lib/analytics/taxonomy';

// profile_updated (analytics v2, docs/analytics/v2/events.csv): which fields an Edit profile save
// changed, never their values.

export type ProfileFields = {
  name: string;
  handle: string;
  /** The stored photo's URL, or null. Compared only, never sent. */
  avatarUrl: string | null;
  homeCity: string | null;
  bio: string | null;
};

/** The sheet's order: name, username, photo, city, bio. Empty and null are the same. */
export function changedProfileFields(before: ProfileFields, after: ProfileFields): string[] {
  const same = (first: string | null, second: string | null) => (first ?? '') === (second ?? '');
  return [
    !same(before.name, after.name) && 'name',
    !same(before.handle, after.handle) && 'username',
    !same(before.avatarUrl, after.avatarUrl) && 'photo',
    !same(before.homeCity, after.homeCity) && 'city',
    !same(before.bio, after.bio) && 'bio',
  ].filter((field): field is string => typeof field === 'string');
}

/** null when the save changed nothing (the event is for a save with changes). */
export function profileUpdatedProperties(
  before: ProfileFields,
  after: ProfileFields,
): EventProps<'profile_updated'> | null {
  const fields = changedProfileFields(before, after);
  if (fields.length === 0) return null;
  return {
    fields_changed: fields.join(','),
    photo_removed_flg: before.avatarUrl !== null && after.avatarUrl === null,
  };
}
