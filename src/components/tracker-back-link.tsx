'use client';

import Link from 'next/link';

interface TrackerBackLinkProps {
  from?: string;
  className?: string;
}

function resolveSafeTargetUrl(from?: string): string {
  if (!from || from === '/') return '/';
  let decoded = from;
  try {
    decoded = decodeURIComponent(from);
  } catch {
    decoded = from;
  }
  if (decoded.startsWith('/') && !decoded.startsWith('//')) {
    return decoded;
  }
  return '/';
}

export function TrackerBackLink({ from, className }: TrackerBackLinkProps) {
  const targetUrl = resolveSafeTargetUrl(from);

  return (
    <Link
      href={targetUrl}
      className={className || 'text-sm text-muted-foreground hover:text-foreground transition-colors'}
    >
      ← Wróć do Trackera
    </Link>
  );
}
