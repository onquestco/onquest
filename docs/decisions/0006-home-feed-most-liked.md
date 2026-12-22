# 0006: The Home feed shows the most liked first

- **Status:** Accepted. Founder request of 22 Dec 2026 ("Sort the feed by most liked quest/blog"); shipped 22 Dec 2026 on the CTO's go after a Reviewer agent pass (PR "Home feed: most liked Quests and blogs first", migration 19 applied to production).
- **Applies to:** "From people you follow" on Home (`list_home_feed`, `features/home/HomeFeed.tsx`).
- **Overrides:** spec C §3.4 and PRD M21 for the Home feed only ("one combined score of likes, comments and recency"), and the blogs spec function table line "one list ordered by `quest_score`".

## Decision

1. The Home feed lists Quests and public blogs from people you follow by **like count, most first**. Quest likes and blog likes count the same way (the count on each card).
2. Ties (same number of likes) go **newest first** by publish time, then by key so paging never repeats or skips.
3. A brand-new post has no likes, so it starts below every liked post from people you follow, at the top of the posts with no likes. It moves up as it gets likes.
4. Comments and age no longer weigh in on the Home feed. `quest_score` is unchanged and still orders Suggested for you / Popular on OnQuest, Trending, Explore blogs and search.
5. Migration 19 replaces `list_home_feed` with the same arguments and the same returned fields. No table, index or grant changes.

## Why

The founder wants readers to see the best-received Quests and blogs first. Today a new post with one like beats an older one with five, because the score decays by age.

## Consequences

- New posts are harder to discover in the feed until someone likes them. If that becomes a problem, options are a "new in the last 24 hours" spot at the top, or keeping a small age factor.
- "Load more" keeps `p_now` fixed, but a like between pages can still move a post; the screen already skips posts it has shown.
- Rollback: the previous release calls the same function with the same arguments and reads the same fields. To restore the old order, re-run the migration 17 definition of `list_home_feed`.
