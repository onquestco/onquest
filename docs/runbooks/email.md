# Runbook: notification emails (Resend)

Spec B §3.5. Do this on **preview first, then production**.

## 1. Resend account and domain

1. Create the Resend account (free plan: 100 emails a day, shared by notifications **and** sign-in links).
2. **Domains → Add domain** `onquest.in`. Resend shows DNS records: an SPF `TXT`, DKIM `CNAME`/`TXT`
   records and an optional return-path `MX`. Add them at the DNS host (Hostinger), then **Verify**.
3. Add a **DMARC** record if there isn't one: `TXT` on `_dmarc.onquest.in`, value
   `v=DMARC1; p=none; rua=mailto:<CTO's address>` (start with `p=none`, tighten later).
4. **API Keys → Create**, permission "Sending access", domain `onquest.in`. The key goes straight into
   Vercel (step 3). Never paste it into code, chat or a ticket.

## 2. Supabase Auth uses the same sender (F-A8)

Supabase → **Authentication → Emails → SMTP Settings**: enable custom SMTP with Resend's SMTP details
(host `smtp.resend.com`, port 465, user `resend`, password = a Resend API key), sender
`OnQuest <signin@onquest.in>`. Supabase's built-in sender is rate-limited too hard for real users.
The email templates themselves are in `docs/runbooks/auth.md`.

## 3. Environment variables (Vercel → Settings → Environment Variables)

| Name | Value | Environments |
|---|---|---|
| `RESEND_API_KEY` | the key from step 1.4 | Production, Preview |
| `NOTIFY_EMAIL_DAILY_BUDGET` | `70` | Production, Preview |
| `EMAIL_LINK_SECRET` | `v1:` + 32+ random characters (`openssl rand -hex 32`) | Production, Preview (different values) |
| `SUPABASE_SECRET_KEY` | already set (A-05) | Production, Preview |

Rotating `EMAIL_LINK_SECRET`: append `,v2:<new random>` and keep `v1` for a few months, so stop links
in old emails keep working. New emails sign with the last one listed.

## 4. Check it

1. Comment on someone else's Quest → the owner gets "{name} commented on {title}: …" within a minute,
   with a working "Open your Quest" link (ends `?n=email`) and a stop link.
2. Tap the stop link → one-button page → "Done". Settings shows that switch off; a new comment shows in
   the bell but sends no email.
3. Gmail shows an "Unsubscribe" button next to the sender (the `List-Unsubscribe` header works).
4. Like then unlike then like again from the same account → one email only, about a minute after the
   first like (§6). Like then unlike within a minute → no email.

## 5. When the budget runs out

After 70 notification emails in a UTC day, emails stop until the next UTC day; the bell keeps working,
and the server logs "Notification email budget reached for today" once that day. At the first one in the
friends test, upgrade Resend to Pro and raise `NOTIFY_EMAIL_DAILY_BUDGET`. (B-06 note: Resend's own
daily limit resets on a UTC day boundary per their docs at the time of writing; check the dashboard's
usage page if emails stop earlier than expected.)

## 6. Like emails a minute late (migration 18, decision 0005)

A like's email goes out only once the like is a minute old and still liked, so a quick
like-then-unlike never emails anyone. `claim_due_like_emails` (migration 18) picks the due likes and
records each in `email_send_log` so it is sent once; `/api/cron/like-emails` sends them. It runs:

- after every like (each like sends the earlier ones that are due);
- daily from Vercel (`vercel.json`, 02:30 UTC): Hobby crons run at most once a day, so this is
  only a backstop;
- **every minute from Supabase**, once the steps below are done. Until then a like's email waits
  for the next like on the site, or the daily run.

On **preview first, then production**, after migration 18 is applied and `CRON_SECRET` is set in
Vercel (it already is for `finish-deletions`):

1. Supabase → **Database → Extensions**: enable `pg_net` (pg_cron is already on: weekly retention).
2. Supabase → **Project Settings → Vault → Add secret**: `like_emails_url` =
   `https://onquest.in/api/cron/like-emails` (preview: the preview's own URL), and `cron_secret` =
   the same value as Vercel's `CRON_SECRET` for that environment. Never paste either anywhere else.
3. SQL editor:
   ```sql
   select cron.schedule('onquest-like-emails', '* * * * *', $$
     select net.http_get(
       url := (select decrypted_secret from vault.decrypted_secrets where name = 'like_emails_url'),
       headers := jsonb_build_object('Authorization', 'Bearer ' ||
         (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
       timeout_milliseconds := 30000)
   $$);
   ```
4. Check: like someone else's Quest, wait two minutes → one email "@{handle} liked your Quest …".
   Like then unlike within a minute → no email, and nothing in the owner's bell.
   `select * from cron.job_run_details order by start_time desc limit 5;` shows the runs, and
   `select status_code from net._http_response order by created desc limit 5;` shows 200s.

To stop it: `select cron.unschedule('onquest-like-emails');`. On rollback to the previous release
the route 404s (harmless); unschedule it anyway.
