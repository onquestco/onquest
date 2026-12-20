import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ExportScreen } from '@/features/export/ExportScreen';
import { fullQuest, smallQuest } from '@/lib/demo/sampleQuests';
import { DEFAULT_TEMPLATE_ID, isTemplateId } from '@/templates/registry';

export const metadata: Metadata = { title: 'Instagram export demo', robots: { index: false } };

type Props = { searchParams: Promise<{ template?: string; size?: string }> };

// The Instagram export screen with a sample Quest, so export changes can be checked on a phone from
// a preview without signing in: /demo/export?template=christmas&size=small. Previews only.
export default async function DemoExportPage({ searchParams }: Props) {
  if (process.env.VERCEL_ENV === 'production') notFound();
  const params = await searchParams;
  const templateId =
    params.template && isTemplateId(params.template) ? params.template : DEFAULT_TEMPLATE_ID;
  const sample = params.size === 'small' ? smallQuest : fullQuest;
  return <ExportScreen trip={{ ...sample, templateId }} templateId={templateId} />;
}
