import { NextResponse, type NextRequest } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { sendDueLikeEmails } from '@/lib/email/notifyServer';

// Sends the like emails that are a minute old and still liked (decision 0005, migration 18).
// Called every minute by Supabase pg_cron (docs/runbooks/email.md §6) and daily by Vercel
// (vercel.json) as a backstop; each like also sends what is due. Needs Authorization:
// Bearer $CRON_SECRET; anything else is refused.

function authorised(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get('authorization') ?? '';
  const expected = `Bearer ${secret}`;
  return (
    Boolean(secret) &&
    given.length === expected.length &&
    timingSafeEqual(Buffer.from(given), Buffer.from(expected))
  );
}

export async function GET(request: NextRequest) {
  if (!authorised(request)) return NextResponse.json({ error: 'unauthorised' }, { status: 401 });
  return NextResponse.json(await sendDueLikeEmails());
}
