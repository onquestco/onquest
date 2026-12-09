# 0005: Notifications name people by @handle, likes included

- **Status:** Proposed. CTO decision of 8 Dec 2026 as relayed for OQ-23; becomes Accepted when the CTO approves the PR "Fix: show @handle in like, comment and follow notifications (OQ-23)" and applies migration 18 to production.
- **Applies to:** the bell (`list_my_notifications`, `features/notifications/notificationText.ts`) and the notification emails (`lib/email/content.ts`, `lib/email/notify.ts`), for likes, comments and follows on Quests and blogs.
- **Overrides:** spec B §3.5 ("The notification stores no actor, so the creator sees 'Someone liked your Quest', never who"), spec B §1 and §7 "likes anonymous … creator sees a count, not names", blogs spec §3.6 and §7 ("Like notifications carry no actor"), the PRD lines "the creator sees a count, not names" (`docs/prds/onquest-mvp.md`) and "Likes are anonymous" (`docs/prds/blogs.md`), and `docs/03-security-visibility-seo.md` ("anonymous … to the creator").

## Decision

1. A like notification names who liked. Likes stay anonymous to everyone else: public pages still show a count only (`get_trip_social`, `get_blog_social`), and the `likes` / `blog_likes` tables stay readable by the liker only.
2. Every notification names the person by **@handle only**, never the display name, in the app and in email:
   - "@alok18 liked Goa trip", "@alok18 and 1 other liked Goa trip", "@alok18 and 2 others liked Goa trip" (likes stay grouped per Quest or blog per day; the named person is the newest liker)
   - "@alok18 commented on Goa trip: "…"", "@alok18 started following you"
   - Emails: "@alok18 liked your Quest Goa trip", "@alok18 commented on Goa trip", "@alok18 started following you on OnQuest".
3. "Someone" only when the person is unknown or their account is gone ("Someone liked Goa trip", "3 people liked Goa trip" for a group with nobody to name).
4. Migration 18 (additive): drops the "likes store no actor" check, `set_like` and `set_blog_like` store the liker as `actor_key`, and `list_my_notifications` (same arguments, every field kept) returns `actor` on a like group. Like rows written earlier always recorded the liker in `saved_by`, so they are named too (`coalesce(actor_key, saved_by)`).

## Why

Creators asked who liked their Quest (OQ-23). @handle is short, unique and links to the profile; display names can be duplicated or blank.

## Consequences

- Likes made before this change were made when the product said the creator would not see who liked. With `coalesce(actor_key, saved_by)` those likers are now named to the creator (confirmed by the CTO, 8 Dec 2026).
- A like reaches the creator (bell, unread count, email) only once it is a minute old and still liked (CTO, 8 Dec 2026), and leaves the bell when unliked, so a quick like-then-unlike never notifies or names anyone. Like emails are claimed once by `claim_due_like_emails` and sent by `/api/cron/like-emails` (Supabase pg_cron every minute, `docs/runbooks/email.md` §6; Vercel daily as a backstop) and after each like.
- Account deletion already deletes every notification the person caused (`actor_key` or `saved_by`), so a deleted account is never named.
- Rollback: the previous release parses the new `actor` field on likes and ignores it ("Someone liked …"); comments and follows show the display name again. No data to undo.
- The PRDs and `docs/03-security-visibility-seo.md` keep their old lines until the founder updates them; this record overrides them.
