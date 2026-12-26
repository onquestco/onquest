'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { buttonClassName } from '@/design-system/components/Button';
import { Sheet } from '@/design-system/components/Sheet';
import { trackCreateClick } from '@/features/editor/trackCreateClick';
import { track } from '@/lib/analytics/client';
import { QUEST_SOURCE_CODE } from '@/lib/analytics/codes';
import { withSrc } from '@/lib/analytics/src';
import { EXAMPLE_QUEST_PATH } from '@/lib/site';
import { whatsAQuestProperties, type WhatsAQuestSource } from './homeEvents';
import { WELCOME_STEPS } from './welcomeSteps';

/** "What's a Quest?" from the Home banner or Settings: the same three steps as the welcome screens. */
export function WhatIsAQuestSheet({
  onClose,
  hasPublishedQuest,
  source,
}: {
  onClose: () => void;
  hasPublishedQuest?: boolean;
  /** whats_a_quest_click: where the sheet was opened. */
  source: WhatsAQuestSource;
}) {
  const sent = useRef(false);
  // The sheet opens when it mounts: counted once per open.
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    track('whats_a_quest_click', whatsAQuestProperties(source));
  }, [source]);

  return (
    <Sheet open title="What's a Quest?" onClose={onClose}>
      <ol className="flex flex-col gap-3">
        {WELCOME_STEPS.map((step, index) => (
          <li key={step.headline} className="flex gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-pill bg-brand-wash text-label font-semibold text-ink">
              {index + 1}
            </span>
            <span>
              <span className="block text-body font-semibold text-ink">{step.headline}</span>
              <span className="text-label font-normal text-ink-muted">{step.text}</span>
            </span>
          </li>
        ))}
      </ol>
      {/* Tagged so the draft counts it as the What's a Quest? sheet, not the Create menu. */}
      <Link
        href="/quests/new?source=whatis_sheet"
        onClick={() => trackCreateClick({ source: 'whatis_sheet', hasPublishedQuest })}
        className={buttonClassName({ block: true })}
      >
        Create a Quest
      </Link>
      {/* ?src=9 so quest_viewed counts it as opened from 'See an example'. */}
      <Link
        href={withSrc(EXAMPLE_QUEST_PATH, QUEST_SOURCE_CODE.example)}
        className={buttonClassName({ variant: 'quiet', block: true })}
      >
        See an example
      </Link>
    </Sheet>
  );
}
