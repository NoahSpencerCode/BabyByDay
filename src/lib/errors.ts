type ErrorLike = { code?: unknown; message?: unknown; name?: unknown; status?: unknown };

function parts(error: unknown) {
  const e: ErrorLike = typeof error === 'object' && error ? (error as ErrorLike) : {};
  return {
    code: typeof e.code === 'string' ? e.code : '',
    message: typeof e.message === 'string' ? e.message : typeof error === 'string' ? error : '',
    name: typeof e.name === 'string' ? e.name : '',
    status: typeof e.status === 'number' ? e.status : 0,
  };
}

/** The request never got an answer: offline, flaky Wi-Fi, or blocked. */
export function isNetworkError(error: unknown): boolean {
  return /failed to fetch|network request failed|load failed|networkerror|fetch failed/i.test(parts(error).message);
}

/** Turns Supabase and network errors into kind sentences a person can act on. */
export function friendlyError(error: unknown): string {
  const { code, message, name, status } = parts(error);

  switch (code) {
    case 'anonymous_provider_disabled':
      return 'Starting without an account isn’t switched on yet. Please try again later.';
    case 'email_exists':
    case 'user_already_exists':
      return 'That email already keeps another BabyByDay. Use “Sign in with email” to open it instead.';
    case 'otp_disabled':
    case 'signup_disabled':
      return 'We couldn’t find saved data for that email. Check the spelling, or start fresh.';
    case 'email_address_not_authorized':
      // Supabase's built-in mailer only emails the project's own team until a mail service is set up.
      return 'We can’t send email to that address yet. Please try again later.';
    case 'over_email_send_rate_limit':
      return 'We’ve sent a lot of emails just now. Check your inbox (and spam) for the last one, or try again in an hour.';
    case 'over_request_rate_limit':
      return 'Too many tries at once. Wait a minute, then try again.';
    case 'email_address_invalid':
      return 'That email address doesn’t look right.';
    case 'validation_failed':
      return /email/i.test(message) ? 'That email address doesn’t look right.' : 'Something there isn’t quite right. Check it and try again.';
    case 'otp_expired':
      return 'That link has expired or was already used. Ask for a new one.';
    case 'session_not_found':
    case 'session_expired':
    case 'refresh_token_not_found':
    case 'refresh_token_already_used':
      return 'Your session ended. Open BabyByDay again to continue.';
    case '23505':
      return 'Your baby’s details are already set up.';
    case '23514':
      return 'One of those details isn’t valid. Check it and try again.';
    case '42501':
      return 'You need to be signed in to do that.';
    default:
      break;
  }

  if (isNetworkError(error)) return 'Can’t reach the island right now. Check your connection and try again.';
  if (/signups not allowed/i.test(message)) return 'We couldn’t find saved data for that email. Check the spelling, or start fresh.';
  if (/error sending/i.test(message)) return 'We couldn’t send the email just now. Try again in a few minutes.';
  if (status >= 500 || name === 'AuthRetryableFetchError') return 'The server hit a snag. Try again in a moment.';
  if (__DEV__) console.warn('friendlyError: unmapped error', error);
  return 'Something went wrong. Please try again.';
}
