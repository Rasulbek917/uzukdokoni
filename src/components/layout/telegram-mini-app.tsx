'use client';
import { useEffect } from 'react';

interface WebApp {
  ready(): void;
  expand(): void;
  setHeaderColor?(color: string): void;
  setBackgroundColor?(color: string): void;
  BackButton: { show(): void; hide(): void; onClick(cb: () => void): void; offClick(cb: () => void): void };
}

const FLAG = 'tg-mini-app';

/**
 * Sayt Telegram ichida mini app bo'lib ochilganda: oynani to'liq ochadi, ranglarni moslaydi
 * va Telegramning «Orqaga» tugmasini brauzer tarixiga ulaydi. Oddiy brauzerda hech narsa qilmaydi.
 */
export function TelegramMiniApp() {
  useEffect(() => {
    const inside = location.hash.includes('tgWebApp') || sessionStorage.getItem(FLAG) === '1';
    if (!inside) return;
    sessionStorage.setItem(FLAG, '1');
    document.documentElement.dataset.telegram = '';
    let app: WebApp | undefined;
    const back = () => history.back();
    const sync = () => {
      if (!app) return;
      if (history.length > 1 && location.pathname.replace(/^\/(ru|en)(?=\/|$)/, '') !== '') app.BackButton.show();
      else app.BackButton.hide();
    };
    const script = document.createElement('script');
    script.src = 'https://telegram.org/js/telegram-web-app.js';
    script.async = true;
    script.onload = () => {
      app = (window as unknown as { Telegram?: { WebApp?: WebApp } }).Telegram?.WebApp;
      if (!app) return;
      app.ready();
      app.expand();
      app.setHeaderColor?.('#ffffff');
      app.setBackgroundColor?.('#ffffff');
      app.BackButton.onClick(back);
      sync();
    };
    document.head.appendChild(script);
    // Next.js sahifa almashtirganda tugmani yangilash
    const timer = window.setInterval(sync, 800);
    return () => {
      window.clearInterval(timer);
      app?.BackButton.offClick(back);
    };
  }, []);
  return null;
}
