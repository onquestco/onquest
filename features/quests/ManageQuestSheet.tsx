'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { buttonClassName, Button } from '@/design-system/components/Button';
import { ConfirmDialog } from '@/design-system/components/ConfirmDialog';
import { Segmented } from '@/design-system/components/Segmented';
import { Sheet } from '@/design-system/components/Sheet';
import { Switch } from '@/design-system/components/Switch';
import { draftResumedProperties } from '@/features/editor/createFlowLaterProperties';
import { deleteQuest, setQuestComments, setQuestVisibility } from '@/features/editor/publishActions';
import { exportHref } from '@/features/export/exportEvents';
import { errorShownProperties, type ErrorType } from '@/features/shell/errorEvents';
import { manageMenuOpenProperties, questMenuFromScreen } from '@/features/shell/manageMenuEvents';
import { nativeOrCopy, shareClickProperties } from '@/features/shell/shareEvents';
import { currentFromScreen, track } from '@/lib/analytics/client';
import type { QuestCard } from '@/lib/trip/cards';
import type { Visibility } from '@/lib/trip/schema';

const VISIBILITY_HELP: Record<Visibility, string> = {
  public: 'Anyone can find it on your profile.',
  unlisted: 'Only people with the link.',
  private: 'Only you. To remove photos completely, delete the Quest.',
};
const CONFLICT = 'This Quest changed on another device. Showing the latest.';
const FAILED = "Couldn't save. Try again.";

type Props = {
  quest: QuestCard;
  onClose: () => void;
  /** A saved change: the card's new savedAt, visibility or comments switch. */
  onChange: (quest: QuestCard) => void;
  onDeleted: () => void;
};

/**
 * ⋯ on a published Quest (spec C §3.10): edit, share, Instagram, who can see it, comments, delete.
 * Each change is based on the card's savedAt; on a conflict the screen reloads the latest.
 */
export function ManageQuestSheet({ quest, onClose, onChange, onDeleted }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const [confirming, setConfirming] = useState(false);
  const [copied, setCopied] = useState(false);
  const counted = useRef(false);

  // Every ⋯ on a Quest (Home, Quests tab, profile, and the Quest page through ?manage=) opens this
  // sheet, so it counts manage_menu_open itself, once per open.
  useEffect(() => {
    if (counted.current) return;
    counted.current = true;
    track(
      'manage_menu_open',
      manageMenuOpenProperties({
        contentType: 'quest',
        key: quest.key,
        fromScreen: questMenuFromScreen(window.location.search, quest.key, currentFromScreen()),
        visibility: quest.visibility,
        isDraft: quest.status === 'draft',
      }),
    );
  }, [quest.key, quest.visibility, quest.status]);

  /** A message shown, with error_shown; `reloading` when the sheet loads the latest by itself. */
  function showError(text: string, type: ErrorType, reloading = false) {
    setMessage(text);
    track(
      'error_shown',
      errorShownProperties({
        type,
        action: reloading ? 'load_latest' : 'none',
        contentKey: quest.key,
        fromScreen: currentFromScreen(),
      }),
    );
  }

  async function save<Result extends { saved: boolean; savedAt?: string; error?: string }>(
    run: () => Promise<{ ok: true; data: Result } | { ok: false; error: string }>,
    change: Partial<QuestCard>,
  ) {
    setBusy(true);
    setMessage(undefined);
    const result = await run().catch(() => null);
    setBusy(false);
    if (!result?.ok) return showError(FAILED, 'publish_or_save');
    if (!result.data.saved || !result.data.savedAt) {
      const conflict = result.data.error === 'conflict';
      showError(conflict ? CONFLICT : FAILED, conflict ? 'conflict' : 'publish_or_save', true);
      router.refresh();
      return;
    }
    onChange({ ...quest, ...change, savedAt: result.data.savedAt });
  }

  async function share() {
    const url = `${window.location.origin}${quest.path ?? ''}`;
    track(
      'share_click',
      shareClickProperties(
        { contentType: 'quest', contentId: quest.key, isOwner: true },
        nativeOrCopy(Boolean(navigator.share)),
        'manage_menu',
      ),
    );
    try {
      if (navigator.share) await navigator.share({ title: quest.title, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      }
    } catch {
      // Closing the share sheet isn't an error.
    }
  }

  async function remove() {
    setBusy(true);
    const result = await deleteQuest({ key: quest.key }).catch(() => null);
    setBusy(false);
    setConfirming(false);
    if (!result?.ok || !result.data.deleted)
      return showError(
        quest.status === 'draft' ? "Couldn't delete the draft. Try again." : "Couldn't delete the Quest. Try again.",
        'publish_or_save',
      );
    onDeleted();
  }

  const draft = quest.status === 'draft';
  const confirm = (
    <ConfirmDialog
      open={confirming}
      title={draft ? 'Delete this draft?' : 'Delete this Quest?'}
      message={
        draft
          ? "This can't be undone. Its photos are deleted too."
          : "This can't be undone. Its link will say the Quest was removed."
      }
      confirmLabel={busy ? 'Deleting…' : draft ? 'Delete draft' : 'Delete Quest'}
      busy={busy}
      onConfirm={() => void remove()}
      onCancel={() => setConfirming(false)}
    />
  );

  // A draft has nothing to share or set yet: carry on with it, or delete it (OQ-2).
  if (draft)
    return (
      <>
        <Sheet open={!confirming} title={quest.title} onClose={onClose}>
          <Link
            href={`/quests/${quest.key}/review`}
            onClick={() =>
              track(
                'draft_resumed',
                draftResumedProperties({
                  contentType: 'quest',
                  key: quest.key,
                  source: 'manage_menu',
                  savedAt: quest.savedAt,
                  now: new Date(),
                }),
              )
            }
            className={buttonClassName({ variant: 'secondary', block: true })}
          >
            Continue editing
          </Link>
          {message && (
            <p role="alert" className="text-label text-danger">
              {message}
            </p>
          )}
          <Button variant="danger" block onClick={() => setConfirming(true)}>
            Delete draft
          </Button>
        </Sheet>
        {confirm}
      </>
    );

  return (
    <>
      <Sheet open={!confirming} title={quest.title} onClose={onClose}>
        <div className="flex flex-col gap-2">
          <Link
            href={`/quests/${quest.key}/review`}
            className={buttonClassName({ variant: 'secondary', block: true })}
          >
            Edit Quest
          </Link>
          <Button variant="secondary" block onClick={() => void share()}>
            {copied ? 'Link copied' : 'Share link'}
          </Button>
          <Link
            href={exportHref(quest.key, 'manage')}
            className={buttonClassName({ variant: 'secondary', block: true })}
          >
            Download for Instagram
          </Link>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-label text-ink-muted">Who can see it</p>
          <Segmented
            label="Who can see it"
            value={quest.visibility}
            onChange={(visibility) =>
              void save(() => setQuestVisibility({ key: quest.key, basedOn: quest.savedAt, visibility }), {
                visibility,
              })
            }
            options={[
              { value: 'public', label: 'Public' },
              { value: 'unlisted', label: 'Unlisted' },
              { value: 'private', label: 'Private' },
            ]}
          />
          <p className="text-label font-normal text-ink-muted">{VISIBILITY_HELP[quest.visibility]}</p>
        </div>

        <Switch
          label="Comments"
          help="Turning them off hides every comment."
          checked={quest.commentsOn ?? true}
          disabled={busy}
          onChange={(on) =>
            void save(() => setQuestComments({ key: quest.key, basedOn: quest.savedAt, on }), {
              commentsOn: on,
            })
          }
        />

        {message && (
          <p role="alert" className="text-label text-danger">
            {message}
          </p>
        )}
        <Button variant="danger" block onClick={() => setConfirming(true)}>
          Delete Quest
        </Button>
      </Sheet>
      {confirm}
    </>
  );
}
