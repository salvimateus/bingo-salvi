import type { Metadata } from 'next';
import { CallerPage } from '@/components/caller/CallerPage';
import { CALLER_MESSAGES } from '@/components/caller/messages';

export const metadata: Metadata = {
  title: CALLER_MESSAGES.pageTitle,
  description: CALLER_MESSAGES.pageDescription,
};

export default function SortearPage() {
  return <CallerPage />;
}
