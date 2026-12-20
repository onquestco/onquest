import { color } from '@/design-system/tokens';

// A profile's link preview (WhatsApp, X, iMessage), drawn by next/og, which takes inline styles
// only, so colours are the design system's raw values. No photo: avatars are WebP, which the
// renderer can't read, so a letter stands in, as on cards without a photo. 1200 × 630.

type Props = { name: string; handle: string; summary?: string };

export function ProfilePreviewImage({ name, handle, summary }: Props) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: 64,
        padding: '0 88px',
        background: color('brand-wash'),
        color: color('ink'),
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 280,
          height: 280,
          borderRadius: 140,
          background: color('brand-strong'),
          color: color('on-brand'),
          fontSize: 140,
          fontWeight: 700,
        }}
      >
        {name.slice(0, 1).toUpperCase()}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1 }}>
        <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.1 }}>{name}</div>
        <div style={{ display: 'flex', fontSize: 36, color: color('ink-muted') }}>@{handle}</div>
        {summary && <div style={{ display: 'flex', fontSize: 32, color: color('ink-muted') }}>{summary}</div>}
        <div style={{ display: 'flex', fontSize: 32, fontWeight: 700, color: color('brand-strong') }}>OnQuest</div>
      </div>
    </div>
  );
}
