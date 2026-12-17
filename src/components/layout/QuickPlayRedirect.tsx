'use client';

// Link de reel na home (/?play=1) cai direto no quick-start /jogar,
// sem passar pela landing. Home sem o parâmetro segue normal.

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { isQuickPlaySearch, QUICK_PLAY_PATH } from '@/lib/quickStart';

export function QuickPlayRedirect() {
  const router = useRouter();

  useEffect(() => {
    if (isQuickPlaySearch(window.location.search)) {
      router.replace(QUICK_PLAY_PATH);
    }
  }, [router]);

  return null;
}
