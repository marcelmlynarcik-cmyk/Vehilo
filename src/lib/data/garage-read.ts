// Only use for idempotent operations. Each attempt gets its own timeout.
export async function retryTransient<T extends { status: number }>(
  read: (signal: AbortSignal) => PromiseLike<T>,
): Promise<T> {
  const attempt = () => read(AbortSignal.timeout(8000));
  let result: T;
  try {
    result = await attempt();
  } catch (error) {
    // A disconnected fetch can reject before PostgREST supplies a status.
    if (!(error instanceof TypeError && /fetch|network/i.test(error.message)) &&
        !(error instanceof DOMException && error.name === "TimeoutError")) throw error;
    await new Promise(resolve => setTimeout(resolve, 350));
    return attempt();
  }
  if (![0, 408, 500, 502, 503, 504, 520, 522, 524].includes(result.status)) return result;
  await new Promise(resolve => setTimeout(resolve, 350));
  return attempt();
}

export const garageRead = retryTransient;
