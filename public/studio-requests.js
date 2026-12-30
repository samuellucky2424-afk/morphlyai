const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

// Leave room for the workflow fields, prompts and JSON around the encoded media.
export function studioImageLimit(count, reservedBytes = 0) {
  return Math.min(1_350_000, Math.floor((4_000_000 - reservedBytes) / count));
}

export function isStudioRetryable(error) {
  if (error?.status) return error.status === 408 || error.status === 429 || error.status >= 500;
  return ['TypeError', 'TimeoutError', 'AbortError'].includes(error?.name);
}

export async function retryStudioRequest(action, { delays, onRetry, pause = wait }) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await action();
    } catch (error) {
      if (attempt >= delays.length || !isStudioRetryable(error)) throw error;
      onRetry?.();
      await pause(delays[attempt]);
    }
  }
}
