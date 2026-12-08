import { CONTENT_TYPE_CODE } from '@/lib/analytics/codes';
import type { EventProps } from '@/lib/analytics/taxonomy';

// comment_box_open (analytics v2, docs/analytics/v2/events.csv): "Add a comment" is tapped on a
// Quest or blog, before sign-in when signed out. Never anything typed.

export function commentBoxOpenProperties(box: {
  subject: 'quest' | 'blog';
  contentKey: string;
  signedIn: boolean;
  isOwner: boolean;
}): EventProps<'comment_box_open'> {
  return {
    content_type: CONTENT_TYPE_CODE[box.subject],
    content_id: box.contentKey,
    signed_in_flg: box.signedIn,
    is_owner_flg: box.isOwner,
  };
}
