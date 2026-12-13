import { useMutation, useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/AuthProvider';
import type { Database } from '@/lib/database.types';
import { queryClient, queryKeys } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';

export type Pregnancy = Database['public']['Tables']['pregnancies']['Row'];
export type PregnancyInsert = Database['public']['Tables']['pregnancies']['Insert'];
export type PregnancyUpdate = Database['public']['Tables']['pregnancies']['Update'];
export type Region = 'us' | 'uk' | 'other';
export type Units = 'metric' | 'imperial';
export type Role = 'mom' | 'partner' | 'family' | 'other';

/** The signed-in person's active pregnancy, or null when there isn't one yet. */
export async function fetchActivePregnancy(): Promise<Pregnancy | null> {
  const { data, error } = await supabase.from('pregnancies').select('*').eq('status', 'active').maybeSingle();
  if (error) throw error;
  return data;
}

export function useActivePregnancy() {
  const { user } = useAuth();
  return useQuery({
    queryKey: queryKeys.pregnancy(user?.id ?? 'signed-out'),
    queryFn: fetchActivePregnancy,
    enabled: Boolean(user),
    staleTime: 5 * 60_000,
  });
}

/** The most recent pregnancy that has ended (a birth or a loss), or null. */
export async function fetchLatestEnded(): Promise<Pregnancy | null> {
  const { data, error } = await supabase.from('pregnancies').select('*').neq('status', 'active').order('updated_at', { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return data;
}

export function useLatestEnded() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['pregnancy-ended', user?.id ?? 'signed-out'],
    queryFn: fetchLatestEnded,
    enabled: Boolean(user),
  });
}

/** Puts a freshly saved pregnancy in the cache, so screens switch to it straight away. */
async function remember(userId: string, pregnancy: Pregnancy | null) {
  const key = queryKeys.pregnancy(userId);
  // A fetch started before the save would otherwise overwrite it with "none" when it lands.
  await queryClient.cancelQueries({ queryKey: key });
  queryClient.setQueryData(key, pregnancy);
}

export async function createPregnancy(userId: string, input: Omit<PregnancyInsert, 'user_id' | 'id'>): Promise<Pregnancy> {
  const { data, error } = await supabase.from('pregnancies').insert(input).select('*').single();
  if (error) throw error;
  await remember(userId, data);
  return data;
}

export function useUpdatePregnancy() {
  const { user } = useAuth();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: PregnancyUpdate }) => {
      const { data, error } = await supabase.from('pregnancies').update(patch).eq('id', id).select('*').single();
      if (error) throw error;
      return data;
    },
    onSuccess: async (data) => {
      if (user) await remember(user.id, data.status === 'active' ? data : null);
      await queryClient.invalidateQueries({ queryKey: ['pregnancy-ended'] });
    },
  });
}

/** The device's region, for a first guess at whose guidance to show. */
export function guessRegion(): Region {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale;
    const region = new Intl.Locale(locale).maximize().region ?? '';
    if (region === 'US') return 'us';
    if (region === 'GB' || region === 'UK') return 'uk';
    return 'other';
  } catch {
    return 'other';
  }
}

export function defaultUnits(region: Region): Units {
  return region === 'us' ? 'imperial' : 'metric';
}
