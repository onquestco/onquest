'use client';

import { useEffect } from 'react';
import { isBot } from './bots';
import { anonId } from './ids';
import { replayConfig, replayEnabled } from './replayConfig';

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const ON = replayEnabled(process.env.NEXT_PUBLIC_SESSION_REPLAY, KEY);

let started = false;

/**
 * Starts the session recorder once per page load (decision 0007). Renders nothing. Off unless
 * NEXT_PUBLIC_SESSION_REPLAY=on, and then posthog-js loads only after the page is up, in its own
 * chunk; the bundle with the recorder built in loads no outside scripts.
 */
export function SessionReplay() {
  useEffect(() => {
    if (!ON || !KEY || started || isBot(navigator.userAgent, navigator.webdriver)) return;
    started = true;
    let storage: Pick<Storage, 'getItem' | 'setItem'> | null = null;
    try {
      storage = window.localStorage;
    } catch {
      // Blocked storage: no recording, rather than a recording no event can be joined to.
      return;
    }
    const distinctId = anonId(storage, () => crypto.randomUUID()).id;
    void import('posthog-js/full/no-external')
      .then(({ default: posthog }) => posthog.init(KEY, replayConfig(distinctId)))
      .catch(() => undefined);
  }, []);
  return null;
}
