import { INSTAGRAM_EXPORT_ACTION_CODE, INSTAGRAM_EXPORT_SOURCE_CODE } from '@/lib/analytics/codes';
import type { EventProps } from '@/lib/analytics/taxonomy';

// instagram_export (analytics v2, docs/analytics/v2/events.csv): the export screen opens, or
// "Download all" is tapped. The links to the screen say where they were: ?from=share on "Your
// Quest is live!", ?from=manage in the ⋯ menu.

export type ExportSource = keyof typeof INSTAGRAM_EXPORT_SOURCE_CODE;

const FROM: Record<string, ExportSource> = { share: 'publish_success', manage: 'manage_menu' };

/** The export link for a screen: `/quests/<key>/export?from=share|manage`. */
export function exportHref(questKey: string, from: 'share' | 'manage'): string {
  return `/quests/${questKey}/export?from=${from}`;
}

/** Where the export screen was opened from, or undefined for a link without ?from= (still sent). */
export function exportSourceFrom(search: string): ExportSource | undefined {
  return FROM[new URLSearchParams(search).get('from') ?? ''];
}

export function exportOpenedProperties(
  questKey: string,
  source: ExportSource | undefined,
): EventProps<'instagram_export'> {
  return {
    quest_id: questKey,
    action: INSTAGRAM_EXPORT_ACTION_CODE.opened,
    source: source === undefined ? undefined : INSTAGRAM_EXPORT_SOURCE_CODE[source],
  } as EventProps<'instagram_export'>;
}

/** "Download all": the images it saves, 1 story + the carousel's slides. */
export function exportDownloadAllProperties(
  questKey: string,
  source: ExportSource | undefined,
  imageCount: number,
): EventProps<'instagram_export'> {
  return {
    quest_id: questKey,
    action: INSTAGRAM_EXPORT_ACTION_CODE.download_all,
    slide_count: imageCount,
    source: source === undefined ? undefined : INSTAGRAM_EXPORT_SOURCE_CODE[source],
  } as EventProps<'instagram_export'>;
}
