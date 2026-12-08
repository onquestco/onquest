'use client';

import Link from 'next/link';
import { useId, useState } from 'react';
import { Button } from '@/design-system/components/Button';
import { track } from '@/lib/analytics/client';
import { COMMENT_MAX } from '@/lib/social/schema';
import { commentBoxOpenProperties } from './commentBoxEvents';
import { charactersLeft } from './likeCopy';
import { signInPath } from './socialActions';
import { subjectNoun, useQuestSocial, type SocialSubject } from './useQuestSocial';

function errorMessages(subject: SocialSubject): Record<string, string> {
  const noun = subjectNoun(subject);
  return {
    too_fast: 'Too many comments in a minute. Wait a moment and try again.',
    comments_off: `Comments are off for this ${noun}.`,
    not_visible: `This ${noun} isn't available any more.`,
  };
}

// Closed, the composer looks like the comment box it opens (the prototype's pill field).
const COMPOSER_PROMPT =
  'flex min-h-11 w-full items-center rounded-pill border border-line-control bg-surface px-4 text-left text-body text-ink-subtle focus-visible:outline-2 focus-visible:outline-brand-strong';

/** "Add a comment". Signed out it signs in first and comes back with the box open (M11). */
export function CommentComposer() {
  const {
    viewer,
    path,
    tripKey,
    subject,
    actions,
    addComment,
    composerOpen: open,
    setComposerOpen: setOpen,
  } = useQuestSocial();
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fieldId = useId();

  // "Add a comment" tapped: signed out, the link to sign in; signed in, the first focus of the
  // closed box. Coming back from sign-in the box is already open, so that tap isn't counted twice.
  function opened() {
    track(
      'comment_box_open',
      commentBoxOpenProperties({ subject, contentKey: tripKey, signedIn: viewer.signedIn, isOwner: viewer.isOwner }),
    );
  }

  if (!viewer.signedIn) {
    return (
      <Link href={signInPath('comment', path, tripKey)} onClick={opened} className={COMPOSER_PROMPT}>
        Add a comment
      </Link>
    );
  }
  const text = body.trim();
  const left = charactersLeft(body, COMMENT_MAX);

  async function send() {
    setSending(true);
    setError(null);
    const result = await actions.postComment(text).catch(() => null);
    setSending(false);
    if (result === null || !result.ok) {
      setError((result && errorMessages(subject)[result.error]) ?? "Couldn't post your comment. Try again.");
      return;
    }
    addComment(result.data);
    setBody('');
  }

  // The prototype's composer: a pill field and Post beside it.
  return (
    <form
      className="flex flex-col gap-1"
      onSubmit={(event) => {
        event.preventDefault();
        if (text && !sending) void send();
      }}
    >
      <div className="flex gap-2">
        <label htmlFor={fieldId} className="sr-only">
          Add a comment
        </label>
        <input
          id={fieldId}
          autoFocus={open}
          maxLength={COMMENT_MAX}
          value={body}
          placeholder="Add a comment"
          onFocus={() => {
            if (!open) opened();
            setOpen(true);
          }}
          onChange={(event) => setBody(event.target.value)}
          className="min-h-11 min-w-0 flex-1 rounded-pill border border-line-control bg-surface px-4 text-body text-ink placeholder:text-ink-subtle focus:border-brand-strong focus:outline-2 focus:outline-brand-strong"
        />
        <Button type="submit" className="min-h-11 px-4.5 py-2" disabled={!text || sending}>
          {sending ? 'Posting…' : 'Post'}
        </Button>
      </div>
      {left !== null && (
        <span className="text-caption text-ink-muted" aria-live="polite">
          {left} characters left
        </span>
      )}
      {error && (
        <p role="alert" className="text-label text-danger">
          {error}
        </p>
      )}
    </form>
  );
}
