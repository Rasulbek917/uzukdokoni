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
  if (response.ok) {
    // Javob yarmida uzilsa (sahifa almashdi, aloqa uzildi), bo'sh qiymat emas, xato qaytadi
    return (await response.json().catch(() => {
      throw new ClientError('network');
    })) as T;
  }
  const data = (await response.json().catch(() => null)) as { error?: string; details?: unknown } | null;
  throw new ClientError(data?.error ?? 'server', data?.details);
}
