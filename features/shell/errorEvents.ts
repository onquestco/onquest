import { ERROR_ACTION_CODE, ERROR_TYPE_CODE } from '@/lib/analytics/codes';
import type { EventProps } from '@/lib/analytics/taxonomy';

// error_shown (analytics v2, docs/analytics/v2/events.csv): an error message is shown. Codes and
// a key only, never the message. action_taken is what the app does as the message shows: 3 when
// it loads the latest by itself (the ⋯ menu's conflict), else 0. The event fires when the message
// shows, before the person has tapped anything.

export type ErrorType = keyof typeof ERROR_TYPE_CODE;

export function errorShownProperties(error: {
  type: ErrorType;
  action?: keyof typeof ERROR_ACTION_CODE;
  /** Upload attempts so far (photo_upload only). */
  attempt?: number;
  /** The Quest or blog the error is about, if there is one. */
  contentKey?: string;
  fromScreen: number;
}): EventProps<'error_shown'> {
  return {
    error_type: ERROR_TYPE_CODE[error.type],
    action_taken: ERROR_ACTION_CODE[error.action ?? 'none'],
    ...(error.attempt === undefined ? {} : { attempt: error.attempt }),
    ...(error.contentKey === undefined ? {} : { content_id: error.contentKey }),
    from_screen: error.fromScreen,
  };
}
