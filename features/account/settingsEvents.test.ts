import { describe, expect, it } from 'vitest';
import { expectNoProblems } from '@/lib/analytics/validate';
import { changedSettings, settingChangedProperties, settingsViewedProperties } from './settingsEvents';

describe('setting_changed', () => {
  it('each switch as true / false, from Settings or an email stop link', () => {
    const like = settingChangedProperties('emailOnLike', false, 'email_link');
    expect(like).toEqual({ setting: 0, value: 'false', source: 1 });
    expectNoProblems('setting_changed', like);
    expect(settingChangedProperties('emailOnComment', true, 'settings')).toEqual({ setting: 1, value: 'true', source: 0 });
    expect(settingChangedProperties('emailOnFollow', false, 'settings')).toMatchObject({ setting: 2 });
    expect(settingChangedProperties('showPlaces', false, 'settings')).toMatchObject({ setting: 4, value: 'false' });
  });

  it('"New Quests start as" sends the visibility code', () => {
    const properties = settingChangedProperties('defaultVisibility', 'unlisted', 'settings');
    expect(properties).toEqual({ setting: 3, value: '1', source: 0 });
    expectNoProblems('setting_changed', properties);
    expect(settingChangedProperties('defaultVisibility', 'private', 'settings').value).toBe('2');
    expect(settingChangedProperties('defaultVisibility', 'public', 'settings').value).toBe('0');
  });

  it('counts only a value that differs from the stored one', () => {
    const stored = { emailOnLike: false, defaultVisibility: 'unlisted' };
    expect(changedSettings(stored, { emailOnLike: false })).toEqual([]);
    expect(changedSettings(stored, { emailOnLike: true })).toEqual(['emailOnLike']);
    expect(changedSettings(stored, { defaultVisibility: 'unlisted' })).toEqual([]);
    expect(changedSettings(stored, { defaultVisibility: 'private' })).toEqual(['defaultVisibility']);
  });

  it('an old row without a setting has its default (all on, public)', () => {
    expect(changedSettings({}, { emailOnFollow: true })).toEqual([]);
    expect(changedSettings(null, { showPlaces: false })).toEqual(['showPlaces']);
    expect(changedSettings({}, { defaultVisibility: 'public' })).toEqual([]);
  });

  it('settings that couldn’t be read: every setting in the change counts', () => {
    expect(changedSettings(undefined, { emailOnLike: true, showPlaces: true })).toEqual(['emailOnLike', 'showPlaces']);
    expect(changedSettings({ emailOnLike: 'not a boolean' }, { emailOnLike: true })).toEqual(['emailOnLike']);
  });
});

describe('settings_viewed', () => {
  it('the gear on your profile (?from=profile), else other', () => {
    expect(settingsViewedProperties('profile')).toEqual({ source: 0 });
    expect(settingsViewedProperties(null)).toEqual({ source: 1 });
    expect(settingsViewedProperties('elsewhere')).toEqual({ source: 1 });
    expectNoProblems('settings_viewed', settingsViewedProperties('profile'));
  });
});
