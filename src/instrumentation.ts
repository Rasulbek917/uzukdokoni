export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || !process.env.TELEGRAM_BOT_TOKEN) return;
  const { connectTelegram } = await import('./server/telegram');
  // Kutilmaydi: mahalliy rejimda bu cheksiz tsikl
  void connectTelegram();
}
