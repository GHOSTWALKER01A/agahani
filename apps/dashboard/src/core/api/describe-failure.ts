import { ApiError, describeError } from './client';

export type FailureKind =
  'signed-out' | 'forbidden' | 'not-found' | 'rate-limited' | 'unavailable' | 'failed';

/** What to tell a person when a screen or section could not load. */
export interface Failure {
  kind: FailureKind;
  title: string;
  message: string;
  /** Whether trying again can help (it can't for a missing record or a missing permission). */
  canRetry: boolean;
  /** The API's request id, to quote when reporting the problem. */
  requestId?: string;
}

const isNetworkError = (err: unknown) =>
  err instanceof Error && err.name === 'TypeError' && /fetch|network/i.test(err.message);

/**
 * Maps anything an error boundary can catch to a status-aware message. Pure, so it is unit tested;
 * the fallback components only render what this returns.
 */
export function describeFailure(error: unknown): Failure {
  if (error instanceof ApiError) {
    const { status, requestId } = error;
    if (status === 401)
      // The API client is already redirecting to the sign-in page.
      return {
        kind: 'signed-out',
        title: 'Your session has ended',
        message: 'Taking you to the sign-in page…',
        canRetry: false,
      };
    if (status === 403)
      return {
        kind: 'forbidden',
        title: 'You don’t have access to this',
        message: 'Ask an admin if you need it for your work.',
        canRetry: false,
        requestId,
      };
    if (status === 404)
      return {
        kind: 'not-found',
        title: 'Not found',
        message: 'It may have been archived, or the link is out of date.',
        canRetry: false,
      };
    if (status === 429)
      return {
        kind: 'rate-limited',
        title: 'Too many requests',
        message: error.retryAfter
          ? `Wait ${error.retryAfter} second${error.retryAfter === 1 ? '' : 's'}, then try again.`
          : 'Wait a moment, then try again.',
        canRetry: true,
      };
    if (status >= 500)
      return {
        kind: 'unavailable',
        title: 'The server had a problem',
        message: 'Try again in a moment. If it keeps happening, share the reference below.',
        canRetry: true,
        requestId,
      };
    return {
      kind: 'failed',
      title: 'Could not load this',
      message: describeError(error),
      canRetry: true,
      requestId,
    };
  }
  if (isNetworkError(error))
    return {
      kind: 'unavailable',
      title: 'Could not reach the server',
      message: 'Check your connection, then try again.',
      canRetry: true,
    };
  // A bug while rendering: its message is technical, so don't show it.
  return {
    kind: 'failed',
    title: 'Something went wrong',
    message: 'This section stopped working. Try again, or reload the page if it keeps happening.',
    canRetry: true,
  };
}
