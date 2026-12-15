/** Brauzerdan API'ga so'rov. Xato bo'lsa `code` — messages/*.json dagi `errors` kaliti. */
export class ClientError extends Error {
  constructor(
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(code);
  }
}

export async function api<T>(url: string, options: { method?: string; json?: unknown; form?: FormData; signal?: AbortSignal } = {}): Promise<T> {
  const { json, form, method = json === undefined && !form ? 'GET' : 'POST', signal } = options;
  let response: Response;
  try {
    response = await fetch(url, {
      method, signal, body: form ?? (json === undefined ? undefined : JSON.stringify(json)),
      headers: json === undefined ? undefined : { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    throw new ClientError('network');
  }
  const data = (await response.json().catch(() => null)) as { error?: string; details?: unknown } | null;
  if (!response.ok) throw new ClientError(data?.error ?? 'server', data?.details);
  return data as T;
}
