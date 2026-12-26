import type { Metadata } from 'next';
import { AnswerCall } from '@/features/voice-call/AnswerCall';

export const metadata: Metadata = { title: 'Voice call', robots: { index: false, follow: false } };

export default async function AnswerCallPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <AnswerCall token={token} />;
}
