import {
  isAuthImplicitGrantRedirectError,
  isAuthRetryableFetchError,
  type Session,
  type User,
} from '@supabase/supabase-js';
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

import { queryClient } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';

import { authRedirectUrl } from './redirects';

/** Something about the session to tell the person; shown inline on the welcome screen. */
export type AuthNotice = 'link-expired' | 'signed-out';

type AuthState = {
  session: Session | null;
  user: User | null;
  /** No email yet: the data lives with this browser or phone only. */
  isAnonymous: boolean;
  /** True until the stored session has been restored. */
  initializing: boolean;
  /** The stored session couldn't be restored because the server was unreachable. */
  offline: boolean;
  retry: () => void;
  notice: AuthNotice | null;
  clearNotice: () => void;
};

const AuthContext = createContext<AuthState | null>(null);

const DEAD_SESSION_CODES = new Set(['user_not_found', 'session_not_found', 'bad_jwt', 'refresh_token_not_found']);

/** Signs out locally if the server rejects the stored session (not on network errors). */
async function dropDeadSession() {
  const { error } = await supabase.auth.getUser();
  if (!error) return;
  const rejected = error.status === 401 || error.status === 403 || DEAD_SESSION_CODES.has(error.code ?? '');
  if (rejected) await supabase.auth.signOut({ scope: 'local' });
}

let signingOutOnPurpose = false;

/** Signs out of this device only. The local session is cleared first, so it works offline too. */
export async function signOut() {
  signingOutOnPurpose = true;
  try {
    await supabase.auth.signOut({ scope: 'local' });
  } catch {
    // The server not hearing about it doesn't matter: this device is signed out either way.
  } finally {
    signingOutOnPurpose = false;
  }
}

/** Starts a private account with no email, so setup needs no sign-up. */
export async function startAnonymousSession(): Promise<User> {
  const { data: current } = await supabase.auth.getSession();
  if (current.session) return current.session.user;
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
  if (!data.user) throw new Error('Could not start a session');
  return data.user;
}

/**
 * Keeps an anonymous account's data by adding an email to it. Supabase emails
 * a link; tapping it (on any device) confirms the address, and the same
 * account, with all its data, becomes a regular one.
 */
export async function linkEmail(email: string) {
  const { error } = await supabase.auth.updateUser({ email: email.trim() }, { emailRedirectTo: authRedirectUrl('/confirm') });
  if (error) throw error;
}

/** Emails a sign-in link to someone who already saved their data with that address. */
export async function sendSignInLink(email: string) {
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: { shouldCreateUser: false, emailRedirectTo: authRedirectUrl('/confirm') },
  });
  if (error) throw error;
}

/** Deletes the account and everything in it, then signs out here. */
export async function deleteAccount() {
  const { error } = await supabase.rpc('delete_account');
  if (error) throw error;
  await signOut();
  queryClient.clear();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [offline, setOffline] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<AuthNotice | null>(null);
  const lastUser = useRef<string | null>(null);

  // Restore the stored session (again after "Try again" when it was offline).
  useEffect(() => {
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        // Offline, an expired token can't be refreshed and comes back as "no session" although
        // one is stored. Say so rather than starting setup again.
        if (!data.session && isAuthRetryableFetchError(error)) {
          setOffline(true);
          return;
        }
        setOffline(false);
        setSession(data.session);
        if (data.session) {
          lastUser.current = data.session.user.id;
          // A stored session can outlive its account (deleted on another device): check it.
          void dropDeadSession();
        }
      })
      .finally(() => {
        if (active) setInitializing(false);
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  // An email link that was expired or already used lands with #error=… and is otherwise ignored.
  useEffect(() => {
    let active = true;
    void supabase.auth.initialize().then(({ error }) => {
      if (!active || !isAuthImplicitGrantRedirectError(error)) return;
      setNotice('link-expired');
      if (Platform.OS === 'web' && window.location.hash.includes('error')) {
        window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      const previous = lastUser.current;
      if (event === 'SIGNED_OUT') {
        // Never let one account's cached data show up in the next.
        queryClient.clear();
        if (!signingOutOnPurpose && previous) setNotice('signed-out');
        lastUser.current = null;
      } else if (next) {
        if (previous && previous !== next.user.id) queryClient.clear();
        lastUser.current = next.user.id;
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // An anonymous account waiting on an email link: the link may be tapped on another device
  // (a phone's mail app). When the app comes back, pick up the confirmed account.
  const pendingEmail = Boolean(session?.user.is_anonymous && session.user.new_email);
  useEffect(() => {
    if (!pendingEmail) return;
    const check = async () => {
      const { data } = await supabase.auth.getUser();
      if (data.user && !data.user.is_anonymous) await supabase.auth.refreshSession();
    };
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    const web = Platform.OS === 'web' && typeof window !== 'undefined';
    const onFocus = () => void check();
    if (web) window.addEventListener('focus', onFocus);
    return () => {
      sub.remove();
      if (web) window.removeEventListener('focus', onFocus);
    };
  }, [pendingEmail]);

  // Offline at launch: try again by itself once the connection is back.
  useEffect(() => {
    if (!offline) return;
    const again = () => setAttempt((n) => n + 1);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') again();
    });
    const web = Platform.OS === 'web' && typeof window !== 'undefined';
    if (web) window.addEventListener('online', again);
    return () => {
      sub.remove();
      if (web) window.removeEventListener('online', again);
    };
  }, [offline]);

  return (
    <AuthContext
      value={{
        session,
        user: session?.user ?? null,
        isAnonymous: Boolean(session?.user.is_anonymous),
        initializing,
        offline,
        retry: () => {
          setInitializing(true);
          setAttempt((n) => n + 1);
        },
        notice,
        clearNotice: () => setNotice(null),
      }}>
      {children}
    </AuthContext>
  );
}

export function useAuth(): AuthState {
  const value = use(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
