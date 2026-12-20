import { ImageResponse } from 'next/og';
import { notFound } from 'next/navigation';
import { getProfile } from '@/features/profile/getProfile';
import { profileSummary } from '@/features/profile/metadata';
import { ProfilePreviewImage } from '@/features/profile/ProfilePreviewImage';

type Props = { params: Promise<{ handle: string }> };

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'A traveler on OnQuest';

export default async function Image({ params }: Props) {
  const result = await getProfile((await params).handle);
  if (!result || 'movedTo' in result) notFound();
  const { profile } = result;
  return new ImageResponse(
    <ProfilePreviewImage name={profile.name} handle={profile.handle} summary={profileSummary(profile)} />,
    size,
  );
}
