'use client';

/**
 * Renders its children only after the visitor has consented to `category` (and removes them again if consent is
 * withdrawn). Use it for anything that sets non-essential cookies: analytics/tag scripts (next/script inside the
 * gate), YouTube/Vimeo/map embeds, social widgets. `fallback` is shown otherwise.
 *
 *   <ConsentGate category="analytics"><Script src="https://www.googletagmanager.com/gtag/js?id=..." /></ConsentGate>
 */
import type { ReactNode } from 'react';
import type { ConsentCategory } from '@/data/privacy';
import { useConsent } from '@/lib/consent';

export default function ConsentGate({
  category,
  children,
  fallback = null,
}: {
  category: ConsentCategory;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const consent = useConsent();
  if (!consent) return null;
  return <>{consent.categories[category] ? children : fallback}</>;
}
