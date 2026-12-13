export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  const isConfigured = Boolean(url && anonKey);

  return {
    url,
    anonKey,
    isConfigured,
    isDemoMode: !isConfigured,
  };
}

export function isDemoMode(): boolean {
  return getSupabaseEnv().isDemoMode;
}

export const IS_DEMO_MODE = isDemoMode();
