import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ARRANGE_MODE_CODE,
  BLOG_CLICK_LOC_CODE,
  BLOG_EDITOR_ACTION_CODE,
  BLOG_LIKE_SOURCE_CODE,
  COMMENT_DELETED_BY_CODE,
  CONTENT_TYPE_CODE,
  CREATE_OPTION_CODE,
  CREATE_STEP_CODE,
  DRAFT_RESUMED_SOURCE_CODE,
  ENTRY_TYPE_CODE,
  FOLLOW_SOURCE_CODE,
  FROM_SCREEN_CODE,
  FULLSCREEN_VIA_CODE,
  INSTAGRAM_EXPORT_ACTION_CODE,
  INSTAGRAM_EXPORT_SOURCE_CODE,
  LANDING_PAGE_CODE,
  LEGAL_PAGE_CODE,
  LEGAL_SOURCE_CODE,
  NOTIFICATION_CHANNEL_CODE,
  NOTIFICATION_CLICK_ACTION_CODE,
  NOTIFICATION_KIND_CODE,
  PAGE_TURN_DIRECTION_CODE,
  PAGE_TURN_VIA_CODE,
  PHOTO_LIMIT_CODE,
  PHOTO_LIMIT_SCREEN_CODE,
  PLATFORM_CODE,
  PREVIEW_EXIT_CODE,
  QUEST_CLICK_LOC_CODE,
  QUEST_EDIT_ACTION_CODE,
  QUEST_LIKE_SOURCE_CODE,
  QUEST_PHOTO_ACTION_CODE,
  QUEST_SOURCE_CODE,
  REFERRER_CODE,
  SHARE_CHANNEL_CODE,
  SETTING_CODE,
  SETTING_SOURCE_CODE,
  SHARE_SOURCE_CODE,
  SIGN_IN_SOURCE_CODE,
  TEMPLATE_CODE,
  UNAVAILABLE_REASON_CODE,
  USERNAME_FORM_CODE,
  USERNAME_REJECTED_REASON_CODE,
  VIEW_EXIT_CODE,
  VISIBILITY_CODE,
  WELCOME_ACTION_CODE,
  GUIDE_SOURCE_CODE,
  SEARCH_RESULT_TYPE_CODE,
  SEARCH_TRIGGER_CODE,
  TAB_CODE,
  WHATS_A_QUEST_SOURCE_CODE,
  BLOG_FORMAT_CODE,
  BLOG_START_CLICK_LOC_CODE,
  ERROR_ACTION_CODE,
  ERROR_TYPE_CODE,
  FOLLOW_LIST_CODE,
  FORMAT_VIA_CODE,
  PROFILE_SOURCE_CODE,
  PROFILE_TAB_CODE,
  PROFILE_TAB_SCREEN_CODE,
  QUEST_FILTER_CODE,
  SETTINGS_SOURCE_CODE,
} from './codes';
import { parseCsv, readEventRows } from './taxonomyFromCsv';

// Every code the app sends means what the sheet says it means (docs/analytics/v2/codes.csv).

const read = (name: string) =>
  readFileSync(join(process.cwd(), 'docs', 'analytics', 'v2', `${name}.csv`), 'utf8');
const [, ...codeRows] = parseCsv(read('codes'));

/** The sheet's meaning of `code` in `list`, or undefined if the sheet has no such code. */
function meaning(list: string, code: number): string | undefined {
  return codeRows.find(([name, value]) => name?.trim() === list && Number(value) === code)?.[2];
}

/** [code list, our mapping, a word of the sheet's meaning for each of our values] */
const CASES: [string, Record<string, number>, Record<string, string>][] = [
  ['content_type', CONTENT_TYPE_CODE, { quest: 'Quest', blog: 'Blog', profile: 'Profile', guide: 'Guide' }],
  ['visibility', VISIBILITY_CODE, { public: 'Public', unlisted: 'Unlisted', private: 'Private' }],
  ['referrer', REFERRER_CODE, { none: 'None', whatsapp: 'WhatsApp', instagram: 'Instagram', other: 'Other' }],
  [
    'like source',
    BLOG_LIKE_SOURCE_CODE,
    { blog_page: 'blog page', feed: 'Feed', after_sign_in: 'after sign-in' },
  ],
  ['blog click_loc', BLOG_CLICK_LOC_CODE, { create: 'Write a blog', write_your_own: 'Write your own' }],
  [
    'blog_editor_action',
    BLOG_EDITOR_ACTION_CODE,
    {
      add_photos: 'Add photos',
      remove_photo: 'Remove photo',
      add_place: 'Add a place',
      link_quest: 'Link a Quest',
      create_quest: 'Create a Quest',
      preview: 'Preview',
      close: 'Close',
      remove_quest: 'Remove linked Quest',
      reorder_photos: 'Reorder',
      remove_place: 'Remove place',
    },
  ],
  ['legal page / source', LEGAL_PAGE_CODE, { privacy: 'page: Privacy', terms: 'page: Terms' }],
  [
    'legal page / source',
    LEGAL_SOURCE_CODE,
    {
      sign_in: 'source: Sign-in',
      settings: 'source: Settings',
      footer: 'source: Page footer',
      direct: 'source: Direct',
    },
  ],
  // AN-03
  [
    'from_screen',
    FROM_SCREEN_CODE,
    {
      home: 'Home',
      explore: 'Explore',
      quests_tab: 'Quests tab',
      profile: 'Profile',
      quest_page: 'Quest page',
      blog_page: 'Blog page',
      settings: 'Settings',
      notifications: 'Notifications',
      create_flow: 'Create flow',
      other: 'Other',
      create_page: 'Create page',
      blog_composer: 'Blog composer',
      guide_page: 'Guide page',
      sign_in: 'Sign-in',
      welcome: 'Welcome screens',
      legal: 'Privacy / Terms',
    },
  ],
  [
    'landing_page',
    LANDING_PAGE_CODE,
    {
      home: 'Home',
      quest_page: 'Quest page',
      blog_page: 'Blog page',
      profile: 'Profile',
      explore: 'Explore',
      quests: 'Quests',
      create: 'Create',
    },
  ],
  ['entry_type', ENTRY_TYPE_CODE, { default: 'Default', shared_link: 'Shared link', email: 'Email', other: 'Other' }],
  // AN-05
  [
    'template',
    TEMPLATE_CODE,
    {
      coastal: 'id coastal',
      alpine: 'id alpine',
      roadtrip: 'Roadtrip',
      winter: 'Winter',
      monsoon: 'Monsoon',
      desert: 'Desert',
      beach: 'id beach',
      mountain: 'id mountain',
      christmas: 'Christmas',
    },
  ],
  [
    'quest_viewed source',
    QUEST_SOURCE_CODE,
    {
      shared_link: 'Shared link',
      home_feed: 'Home feed',
      suggested: 'Suggested for you',
      explore_trending: 'Explore Trending Quests',
      search: 'Search',
      profile: 'Profile',
      blog_or_guide: "Blog 'View Quest' or guide",
      notification: 'Notification',
      quests_tab: 'Quests tab',
      example: "'See an example'",
      your_quests_home: 'Your Quests on Home',
    },
  ],
  ['unavailable reason', UNAVAILABLE_REASON_CODE, { private: 'Private', removed: 'Removed', not_found: 'Not found' }],
  // AN-06
  [
    'click_loc',
    QUEST_CLICK_LOC_CODE,
    {
      home_banner: "Home banner 'Create a Quest'",
      create_menu: "Create (+) → 'Start a Quest'",
      make_your_own: "'Make your own Quest' on someone's Quest",
      make_your_own_unavailable: 'on a private / removed Quest page',
      your_quests_tile: "'+ Create a Quest' tile in Your Quests on Home",
      quests_tab_card: "'Create a Quest' card on the Quests tab",
      empty_state: 'Empty-state button',
      welcome: 'Welcome screen',
      whats_a_quest: "What's a Quest? sheet",
      blog_link_quest: 'Blog composer → Link a Quest',
      feed_explore: 'Feed / Explore',
    },
  ],
  // AN-07
  [
    'quest_edit action',
    QUEST_EDIT_ACTION_CODE,
    {
      title: 'Title',
      caption: 'Caption',
      date: 'Date',
      place: 'Place',
      move_photo: 'Move photo',
      swap_photos: 'Swap photos',
      new_page: 'New page',
      remove_photo: 'Remove photo',
      replace_photo: 'Replace photo',
      add_photos: 'Add photos',
      rename_page: 'Rename page',
      undo: 'Undo',
    },
  ],
  [
    'create step',
    CREATE_STEP_CODE,
    {
      pick: 'Pick photos',
      arranging: 'Arranging',
      review: 'Review',
      template: 'Template',
      preview: 'Preview',
      publish_sheet: 'Who can see it sheet',
    },
  ],  // AN-08
  [
    'sign_in source',
    SIGN_IN_SOURCE_CODE,
    {
      button: 'Sign in button',
      make_your_own_quest: 'Make your own Quest',
      make_your_own_blog: 'Make your own Blog',
      other: 'Other interactions',
    },
  ],
  // AN-09
  [
    'like source',
    QUEST_LIKE_SOURCE_CODE,
    { quest_page: 'Quest or blog page', fullscreen: 'Full screen', feed: 'Feed card', after_sign_in: 'after sign-in' },
  ],
  [
    'follow source',
    FOLLOW_SOURCE_CODE,
    {
      profile: 'Profile',
      quest: 'Quest or blog page',
      explore: "Explore 'Travellers to follow'",
      search: 'Search',
      followers_list: 'Followers or Following list',
    },
  ],
  ['notification kind', NOTIFICATION_KIND_CODE, { like: 'Like', comment: 'Comment', follow: 'Follow' }],
  ['channel (notification)', NOTIFICATION_CHANNEL_CODE, { bell: 'Bell', email: 'Email' }],
  // AN-10
  ['share channel', SHARE_CHANNEL_CODE, { copy_link: 'Copy link', whatsapp: 'WhatsApp', native: 'Native share sheet' }],
  [
    'share source',
    SHARE_SOURCE_CODE,
    {
      publish_success: 'Publish success screen',
      feed_card: 'Feed card',
      manage_menu: '⋯ menu',
      top_bar: 'Blog or guide page top bar',
      profile: 'Profile',
    },
  ],
  // AN-11
  [
    'setting',
    SETTING_CODE,
    {
      emailOnLike: 'Someone likes my Quest (email)',
      emailOnComment: 'Someone comments (email)',
      emailOnFollow: 'Someone follows me (email)',
      defaultVisibility: 'New Quests start as',
      showPlaces: 'Show places on my profile',
    },
  ],
  // AN-12
  ['tab', TAB_CODE, { home: 'Home', explore: 'Explore', create: 'Create (+)', quests: 'Quests', profile: 'Profile' }],
  // AN-13
  [
    'error_type',
    ERROR_TYPE_CODE,
    {
      sign_in: 'Sign-in failed',
      photo_upload: 'Photo upload failed',
      arranging: 'Arranging failed',
      publish_or_save: 'Publish or save failed',
      offline: 'Offline',
      conflict: 'changed on another device',
      page_load: 'Page failed to load',
    },
  ],
  [
    'blog format',
    BLOG_FORMAT_CODE,
    {
      bold: 'Bold',
      italic: 'Italic',
      strike: 'Strikethrough',
      code: 'Code',
      h1: 'Heading 1',
      h2: 'Heading 2',
      h3: 'Heading 3',
      bullet: 'Bulleted list',
      numbered: 'Numbered list',
      quote: 'Quote',
      link: 'Link',
      spoiler: 'Spoiler',
      undo: 'Undo',
      redo: 'Redo',
    },
  ],
  [
    'blog click_loc',
    BLOG_START_CLICK_LOC_CODE,
    { create: 'Write a blog', write_your_own: 'Write your own', blogs_empty: 'Quests tab → Blogs empty state' },
  ],
];

/** The "N = Meaning / …" list in an events.csv property description, as code → meaning. */
function describedCodes(event: string, property: string): Map<number, string> {
  const row = readEventRows(read('events')).find(
    (candidate) => candidate.event === event && candidate.property === property,
  );
  const codes = new Map<number, string>();
  for (const item of (row?.description ?? '').split(' / ')) {
    const match = /^(\d+) = (.+)$/.exec(item.trim());
    if (match?.[1] && match[2]) codes.set(Number(match[1]), match[2]);
  }
  return codes;
}

/** [event, property, our mapping, the sheet's exact meaning for each of our values] */
const DESCRIBED: [string, string, Record<string, number>, Record<string, string>][] = [
  ['quest_page_turn', 'direction', PAGE_TURN_DIRECTION_CODE, { next: 'Next', previous: 'Previous' }],
  ['quest_page_turn', 'via', PAGE_TURN_VIA_CODE, { tap: 'Tap', swipe: 'Swipe', key: 'Arrow key' }],
  ['quest_fullscreen', 'via', FULLSCREEN_VIA_CODE, { button: 'Button', escape: 'Escape key' }],
  [
    'quest_photo_click',
    'action',
    QUEST_PHOTO_ACTION_CODE,
    { open: 'Photo opened', next: 'Next photo', previous: 'Previous photo', map: "'See it on the map'" },
  ],
  [
    'quest_view_ended',
    'exit_type',
    VIEW_EXIT_CODE,
    {
      back: 'Back button',
      in_app: 'Navigated in app',
      hidden: 'Tab hidden or closed',
      make_your_own: 'Make your own Quest',
    },
  ],
  // AN-06
  [
    'quest_arranged',
    'arrange_mode',
    ARRANGE_MODE_CODE,
    {
      page_per_day: 'One page per day',
      chapters: 'Chapters (trip > 5 days)',
      day_split_by_time: 'Single day split by time',
      pick_order: 'Pick order, no dates',
      mixed: 'Mixed dated + undated',
    },
  ],
  // AN-07
  ['photo_limit_hit', 'limit', PHOTO_LIMIT_CODE, { max: 'Max 15', min: 'Min 3' }],
  ['photo_limit_hit', 'screen', PHOTO_LIMIT_SCREEN_CODE, { pick: 'Pick photos', review: 'Review' }],
  ['preview_exit', 'action', PREVIEW_EXIT_CODE, { back_to_edit: 'Back to edit', publish: 'Publish' }],
  [
    'draft_resumed',
    'source',
    DRAFT_RESUMED_SOURCE_CODE,
    { home: 'Home (Your Quests)', quests_tab: 'Quests tab', manage_menu: '⋯ menu' },
  ],  // AN-08
  [
    'username_rejected',
    'reason',
    USERNAME_REJECTED_REASON_CODE,
    {
      taken: "Taken ('That handle is taken')",
      invalid: "Invalid format or length ('Use 3–20 letters, numbers or underscores')",
      reserved: 'Reserved',
    },
  ],
  ['username_rejected', 'source', USERNAME_FORM_CODE, { onboarding: 'Sign-up (onboarding)', edit_profile: 'Edit profile' }],
  ['welcome_click', 'action', WELCOME_ACTION_CODE, { skip: 'Skip', next: 'Next', get_started: 'Get started' }],
  // AN-09
  [
    'comment_deleted',
    'deleted_by',
    COMMENT_DELETED_BY_CODE,
    { owner: 'Content owner', author: 'Comment author (reserved)' },
  ],
  // AN-10
  [
    'instagram_export',
    'action',
    INSTAGRAM_EXPORT_ACTION_CODE,
    { opened: 'Export screen opened', download_all: "'Download all' tapped" },
  ],
  ['instagram_export', 'source', INSTAGRAM_EXPORT_SOURCE_CODE, { publish_success: 'Publish success screen', manage_menu: '⋯ menu' }],
  [
    'notification_click',
    'action',
    NOTIFICATION_CLICK_ACTION_CODE,
    { bell_opened: 'Bell opened', item_opened: 'Item or email link opened' },
  ],
  // AN-11
  ['setting_changed', 'source', SETTING_SOURCE_CODE, { settings: 'Settings', email_link: 'One-tap stop link in an email' }],
  // AN-12
  ['whats_a_quest_click', 'source', WHATS_A_QUEST_SOURCE_CODE, { home_banner: 'Home banner', settings: 'Settings' }],
  ['search', 'trigger', SEARCH_TRIGGER_CODE, { typed: 'Typed', chip: 'Place chip' }],
  [
    'search_result_click',
    'result_type',
    SEARCH_RESULT_TYPE_CODE,
    { quest: 'Quest', person: 'Person', story: 'Story (guide or blog)' },
  ],
  ['guide_viewed', 'source', GUIDE_SOURCE_CODE, { explore: 'Explore', search: 'Search', shared_link: 'Shared link' }],
  // AN-13
  [
    'profile_viewed',
    'source',
    PROFILE_SOURCE_CODE,
    {
      profile_tab: 'Profile tab',
      quest_or_blog: 'Quest or blog page',
      feed: 'Feed',
      explore: 'Explore',
      search: 'Search',
      followers_list: 'Followers list',
      shared_link: 'Shared link',
    },
  ],
  ['profile_tab_click', 'screen', PROFILE_TAB_SCREEN_CODE, { profile: 'Profile', quests_tab: 'Quests tab' }],
  ['profile_tab_click', 'tab', PROFILE_TAB_CODE, { quests: 'Quests', blogs: 'Blogs' }],
  ['follow_list_viewed', 'list', FOLLOW_LIST_CODE, { followers: 'Followers', following: 'Following' }],
  ['settings_viewed', 'source', SETTINGS_SOURCE_CODE, { profile_gear: 'Gear on own profile', other: 'Other' }],
  [
    'error_shown',
    'action_taken',
    ERROR_ACTION_CODE,
    { none: 'None', retry: 'Retry', remove_photo: 'Remove photo', load_latest: 'Load the latest', dismissed: 'Dismissed' },
  ],
  ['blog_format_click', 'via', FORMAT_VIA_CODE, { toolbar: 'Toolbar', shortcut: 'Keyboard shortcut' }],
];

describe('codes.ts', () => {
  it.each(CASES)('%s: every code means what the sheet says', (list, codes, words) => {
    expect(Object.keys(codes).sort()).toEqual(Object.keys(words).sort());
    for (const [name, code] of Object.entries(codes)) {
      expect({ name, meaning: meaning(list, code) }).toEqual({
        name,
        meaning: expect.stringContaining(words[name] ?? '?'),
      });
    }
  });

  it.each(DESCRIBED)('%s.%s follows the sheet’s description (it has no code list)', (event, property, codes, words) => {
    const sheet = describedCodes(event, property);
    expect(sheet.size).toBe(Object.keys(codes).length);
    for (const [name, code] of Object.entries(codes)) {
      expect({ name, meaning: sheet.get(code) }).toEqual({ name, meaning: words[name] });
    }
  });

  it('profile_tab_click.filter follows the sheet’s description (Quests tab only)', () => {
    const row = readEventRows(read('events')).find(
      (candidate) => candidate.event === 'profile_tab_click' && candidate.property === 'filter',
    );
    expect(row?.description).toBe(
      `Quests tab only: ${QUEST_FILTER_CODE.all} = All / ${QUEST_FILTER_CODE.published} = Published / ` +
        `${QUEST_FILTER_CODE.drafts} = Drafts; null on profile`,
    );
  });

  it('platform follows common.csv (it has no code list)', () => {
    const [, ...rows] = parseCsv(read('common'));
    const row = rows.find(([name]) => name === 'platform');
    expect(row?.[3]).toBe(`${PLATFORM_CODE.mobile} = Mobile web / ${PLATFORM_CODE.desktop} = Desktop web`);
  });

  it('create_option_click.option follows the sheet’s description (it has no code list)', () => {
    const row = readEventRows(read('events')).find(
      (candidate) => candidate.event === 'create_option_click' && candidate.property === 'option',
    );
    expect(row?.description).toBe(
      `${CREATE_OPTION_CODE.quest} = Start a Quest / ${CREATE_OPTION_CODE.blog} = Write a blog / ` +
        `${CREATE_OPTION_CODE.closed} = Closed (X) without choosing`,
    );
  });
});
