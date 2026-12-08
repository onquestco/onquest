import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveProfile, saveSettings, signOut } from './actions';

// profile_updated, setting_changed and user_signed_out go out only after the save succeeded and
// only for a real change (analytics v2 §10), with a fake database. The builders' values are in
// profileEvents.test.ts and settingsEvents.test.ts.

const BASED_ON = '2026-12-01 09:00:00+00';

const { USER, mocks } = vi.hoisted(() => ({
  USER: '00000000-0000-4000-8000-0000000000aa',
  mocks: {
    calls: [] as string[],
    rpc: vi.fn(),
    /** What profiles.select(...).maybeSingle() answers. */
    profileRow: vi.fn(),
    trackServer: vi.fn(),
    signOut: vi.fn(),
    afterWork: [] as unknown[],
  },
}));

/** A query that answers empty lists, except maybeSingle() on profiles. */
function query(table: string) {
  const chain = {
    select: () => chain,
    eq: () => chain,
    not: () => chain,
    maybeSingle: async () => (table === 'profiles' ? mocks.profileRow() : { data: null, error: null }),
    then: (resolve: (value: unknown) => unknown) => resolve({ data: [], error: null }),
  };
  return chain;
}

vi.mock('next/server', () => ({ after: (work: () => unknown) => void mocks.afterWork.push(work()) }));
vi.mock('next/cache', () => ({ updateTag: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabase: async () => ({
    auth: {
      getUser: async () => ({ data: { user: { id: USER } } }),
      signOut: mocks.signOut,
    },
    from: query,
    rpc: mocks.rpc,
  }),
}));
vi.mock('@/lib/storage', () => ({ avatarUrl: (owner: string, id: string) => `https://cdn.example/${owner}/${id}` }));
vi.mock('./accountDeletion', () => ({ deleteAccount: vi.fn() }));
vi.mock('@/lib/analytics/server', () => ({ trackServer: mocks.trackServer }));

async function settled<T>(result: Promise<T>): Promise<T> {
  const value = await result;
  await Promise.all(mocks.afterWork);
  return value;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.calls.length = 0;
  mocks.afterWork.length = 0;
  mocks.rpc.mockImplementation(async (name: string) =>
    name === 'save_profile' || name === 'save_profile_settings'
      ? { data: '2026-12-01 10:00:00+00', error: null }
      : { data: [], error: null },
  );
});

describe('saveSettings → setting_changed', () => {
  const stored = (settings: unknown, savedAt = BASED_ON) =>
    mocks.profileRow.mockResolvedValue({ data: { settings, saved_at_text: savedAt }, error: null });

  it('is sent when the switch changed', async () => {
    stored({ emailOnLike: true });
    await settled(saveSettings({ basedOn: BASED_ON, settings: { emailOnLike: false } }));
    expect(mocks.trackServer).toHaveBeenCalledWith('setting_changed', USER, { setting: 0, value: 'false', source: 0 });
  });

  it('is not sent when the current value is tapped again', async () => {
    stored({ defaultVisibility: 'private' });
    const result = await settled(saveSettings({ basedOn: BASED_ON, settings: { defaultVisibility: 'private' } }));
    expect(result).toMatchObject({ ok: true, data: { saved: true } });
    expect(mocks.trackServer).not.toHaveBeenCalled();
  });

  it('is not sent when the save conflicts', async () => {
    stored({ emailOnLike: true });
    mocks.rpc.mockResolvedValue({ data: null, error: { code: 'OQ409' } });
    await settled(saveSettings({ basedOn: BASED_ON, settings: { emailOnLike: false } }));
    expect(mocks.trackServer).not.toHaveBeenCalled();
  });

  it('counts the change when the settings couldn’t be read, and still saves', async () => {
    mocks.profileRow.mockRejectedValue(new Error('network'));
    const result = await settled(saveSettings({ basedOn: BASED_ON, settings: { showPlaces: false } }));
    expect(result).toMatchObject({ ok: true, data: { saved: true } });
    expect(mocks.trackServer).toHaveBeenCalledWith('setting_changed', USER, { setting: 4, value: 'false', source: 0 });
  });
});

describe('saveProfile → profile_updated', () => {
  const current = { handle: 'riya', name: 'Riya', avatar_url: 'https://cdn.example/old', bio: 'Beaches', home_city: null };
  const input = { basedOn: BASED_ON, name: 'Riya', handle: 'riya', bio: 'Beaches', homeCity: '', avatarPhotoId: 'keep' };

  beforeEach(() => mocks.profileRow.mockResolvedValue({ data: current, error: null }));

  it('names the changed fields after the save', async () => {
    await settled(saveProfile({ ...input, bio: 'Hills', avatarPhotoId: null }));
    expect(mocks.trackServer).toHaveBeenCalledWith('profile_updated', USER, {
      fields_changed: 'photo,bio',
      photo_removed_flg: true,
    });
  });

  it('sends nothing for a save without changes', async () => {
    await settled(saveProfile(input));
    expect(mocks.trackServer).not.toHaveBeenCalled();
  });

  it('sends nothing when the username is taken', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: 'OQ423' } });
    await settled(saveProfile({ ...input, handle: 'sam' }));
    expect(mocks.trackServer).not.toHaveBeenCalled();
  });
});

describe('signOut → user_signed_out', () => {
  it('is sent while the session still identifies the person, then signs out', async () => {
    mocks.trackServer.mockImplementation(async (event: string) => void mocks.calls.push(event));
    mocks.signOut.mockImplementation(async () => void mocks.calls.push('signOut'));
    await settled(signOut({}));
    expect(mocks.trackServer).toHaveBeenCalledWith('user_signed_out', USER, {});
    expect(mocks.calls).toEqual(['user_signed_out', 'signOut']);
  });
});
