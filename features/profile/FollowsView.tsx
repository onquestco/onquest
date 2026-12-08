import { TopBar } from '@/design-system/components/TopBar';
import { TrackView } from '@/features/shell/TrackView';
import type { Person } from '@/lib/social/schema';
import { FollowList } from './FollowList';
import type { ProfileView } from './getProfile';
import { followListViewedProperties } from './profileEvents';

type Props = { kind: 'followers' | 'following'; profile: ProfileView; people: Person[]; me: string };

/** Screen 18: someone's followers, or who they follow. */
export function FollowsView({ kind, profile, people, me }: Props) {
  return (
    <>
      <TopBar title={kind === 'followers' ? 'Followers' : 'Following'} fallback={`/@${profile.handle}`} />
      <TrackView event="follow_list_viewed" properties={followListViewedProperties(profile.key, kind, me)} />
      <main className="mx-auto flex min-h-svh max-w-lg flex-col gap-4 bg-surface-page px-4 py-4">
        <FollowList kind={kind} people={people} me={me} />
      </main>
    </>
  );
}
