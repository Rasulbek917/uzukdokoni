/** Mijozga tarjima kaliti sifatida qaytadigan xato: matni messages/*.json ichidagi `errors` bo'limida. */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status = 400,
    readonly details?: unknown,
  ) {
    super(code);
  }
}
