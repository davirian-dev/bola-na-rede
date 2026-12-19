// ==============================================================================
// BOLA NA REDE: CARREIRA - RESILIENT SUPABASE CLIENT (src/lib/supabase/client.ts)
// ==============================================================================

import type { SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) return false;
  if (url.includes('your-project') || anonKey.includes('your-anon-key')) return false;

  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

// Lazy: @supabase/ssr só baixa quando nuvem/ranking/login é usado,
// fora do JS inicial do dashboard (celular fraco).
export async function getSupabase(): Promise<SupabaseClient | null> {
  if (typeof window === 'undefined') return null;

  if (!isSupabaseConfigured()) {
    return null;
  }

  if (!client) {
    const { createBrowserClient } = await import('@supabase/ssr');
    client = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
  }

  return client;
}
