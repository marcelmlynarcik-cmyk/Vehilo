// Only use for idempotent reads. Each attempt gets its own timeout.
export async function garageRead<T extends { status: number }>(
  read: (signal: AbortSignal) => PromiseLike<T>,
): Promise<T> {
  const attempt = () => read(AbortSignal.timeout(8000));
  const result = await attempt();
  if (![0, 408, 500, 502, 503, 504, 520, 522, 524].includes(result.status)) return result;
  await new Promise(resolve => setTimeout(resolve, 350));
  return attempt();
}
