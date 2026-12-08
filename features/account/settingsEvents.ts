import { SETTING_CODE, SETTING_SOURCE_CODE, SETTINGS_SOURCE_CODE, VISIBILITY_CODE } from '@/lib/analytics/codes';
import type { EventProps } from '@/lib/analytics/taxonomy';
import { ProfileSettingsSchema, type ProfileSettings } from '@/lib/profile/schema';

// setting_changed (analytics v2, docs/analytics/v2/events.csv): one per setting whose value really
// changed, from Settings or an email's stop link. The value is a switch's true / false or the
// visibility code, never anything typed.

export type SettingName = keyof typeof SETTING_CODE;
export type SettingSource = keyof typeof SETTING_SOURCE_CODE;

/**
 * The settings in `change` that differ from the stored ones (old rows take the defaults). With
 * `stored` unknown (the read failed), every setting in the change counts, so none is lost.
 */
export function changedSettings(stored: unknown, change: Partial<ProfileSettings>): SettingName[] {
  const parsed = stored === undefined ? undefined : ProfileSettingsSchema.safeParse(stored ?? {});
  const before = parsed?.success ? parsed.data : undefined;
  return (Object.keys(SETTING_CODE) as SettingName[]).filter(
    (name) => change[name] !== undefined && (before === undefined || before[name] !== change[name]),
  );
}

export function settingChangedProperties<Name extends SettingName>(
  name: Name,
  value: ProfileSettings[Name],
  source: SettingSource,
): EventProps<'setting_changed'> {
  const sent =
    typeof value === 'boolean' ? String(value) : String(VISIBILITY_CODE[value as ProfileSettings['defaultVisibility']]);
  return {
    setting: SETTING_CODE[name],
    value: sent as EventProps<'setting_changed'>['value'],
    source: SETTING_SOURCE_CODE[source],
  };
}

/** settings_viewed: the gear on your own profile links with ?from=profile; anything else is other. */
export function settingsViewedProperties(from: string | null): EventProps<'settings_viewed'> {
  return { source: from === 'profile' ? SETTINGS_SOURCE_CODE.profile_gear : SETTINGS_SOURCE_CODE.other };
}
