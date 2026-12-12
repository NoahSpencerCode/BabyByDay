import { useEffect } from 'react';

import { supabase } from '@/lib/supabase';
import { useToday } from '@/lib/useToday';

import { useAuth } from './AuthProvider';

let touched = '';

/**
 * Notes, at most once a day, that this account is still in use. Accounts
 * without an email that go unused for 13 months are cleaned up; this keeps
 * anyone who still opens the app safe from that.
 */
export function useLastSeen() {
  const { user } = useAuth();
  const today = useToday();

  useEffect(() => {
    if (!user) return;
    const key = `${user.id}:${today}`;
    if (touched === key) return;
    touched = key;
    void supabase.rpc('touch_last_seen').then(({ error }) => {
      // Try again next time the app is opened.
      if (error) touched = '';
    });
  }, [user, today]);
}
