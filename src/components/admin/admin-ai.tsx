'use client';
import { Send, SendHorizontal, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useUi } from '@/store/shop';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  sent?: number | null;
}

const IDEAS = [
  'Bugungi savdoni tahlil qil va Telegram botga statistika qilib yubor',
  'Oxirgi 7 kunda nima yaxshi sotildi, nima sust?',
  'Oxirgi 30 kun bo‘yicha qisqa xulosa va 3 ta tavsiya',
  'Qaysi viloyatlardan ko‘p buyurtma keladi?',
];

/** Admin paneldagi AI tahlilchi chati. */
export function AdminAi({ ready, providers, telegram }: { ready: boolean; providers: string[]; telegram: boolean }) {
  const toast = useUi((s) => s.toast);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  // Admin panelda react-query ulanmagan: oddiy holat bilan ishlaydi
  const [pending, setPending] = useState(false);
  const ask = async (history: Message[]) => {
    setPending(true);
    try {
      const answer = await api<{ reply: string; telegram: string | null; sent: number | null }>('/api/admin/ai', {
        method: 'POST',
        json: { messages: history.map(({ role, content }) => ({ role, content })) },
      });
      setMessages((current) => [...current, { role: 'assistant', content: answer.reply, sent: answer.telegram ? answer.sent : undefined }]);
      if (answer.telegram) toast(answer.sent ? `Hisobot ${answer.sent} ta admin chatiga yuborildi` : 'Admin chat ID kiritilmagan: hisobot yuborilmadi', answer.sent ? 'ok' : 'error');
    } catch (error) {
      toast(error instanceof Error && error.message === 'aiRefused' ? 'So‘rov rad etildi' : 'Sun’iy intellekt javob bermadi. Birozdan keyin urinib ko‘ring.', 'error');
      setMessages((current) => current.slice(0, -1));
    } finally {
      setPending(false);
    }
  };
  const send = (value: string) => {
    const content = value.trim();
    if (!content || pending) return;
    const history = [...messages, { role: 'user' as const, content }];
    setMessages(history);
    setText('');
    void ask(history);
  };

  if (!ready)
    return (
      <div className="border border-line bg-white p-6 text-sm">
        <p className="font-semibold">Sun’iy intellekt ulanmagan</p>
        <p className="mt-2 text-muted">Serverdagi <code>.env</code> fayliga <code>ANTHROPIC_API_KEY</code> yoki <code>GEMINI_API_KEY</code> yozing va «Matn va sozlamalar → Sun’iy intellekt» bo‘limida xizmatni yoqing.</p>
      </div>
    );

  return (
    <div className="flex h-[calc(100dvh-15rem)] min-h-[480px] flex-col border border-line bg-white">
      <div className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-xs text-muted">
        <Sparkles size={14} aria-hidden className="text-gold-dark" />
        <span>{providers.map((p) => (p === 'claude' ? 'Claude' : 'Gemini')).join(', ishlamasa ')} · bugun, kecha, 7 va 30 kunlik ko‘rsatkichlarni ko‘radi</span>
        <span className={cn('ml-auto inline-flex items-center gap-1', telegram ? 'text-success' : 'text-danger')}>
          <Send size={13} aria-hidden />{telegram ? 'Telegram ulangan' : 'Telegram admin chati yo‘q'}
        </span>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {!messages.length && (
          <div className="grid gap-2 sm:grid-cols-2">
            {IDEAS.map((idea) => (
              <button key={idea} type="button" onClick={() => send(idea)} className="border border-line p-3 text-left text-sm transition-colors hover:border-ink">{idea}</button>
            ))}
          </div>
        )}
        {messages.map((message, index) => (
          <div key={index} className={cn('flex flex-col', message.role === 'user' ? 'items-end' : 'items-start')}>
            <p className={cn('max-w-[80ch] px-4 py-3 text-sm whitespace-pre-line', message.role === 'user' ? 'bg-ink text-white' : 'bg-cream')}>{message.content}</p>
            {message.sent !== undefined && (
              <span className="mt-1 inline-flex items-center gap-1 text-xs text-muted">
                <Send size={12} aria-hidden />{message.sent ? `Telegramga yuborildi (${message.sent} chat)` : 'Telegramga yuborilmadi'}
              </span>
            )}
          </div>
        ))}
        {pending && <p role="status" className="inline-block bg-cream px-4 py-3 text-sm text-muted">Tahlil qilinmoqda…</p>}
        <div ref={end} />
      </div>
      <form
        className="flex items-end gap-2 border-t border-line p-3"
        onSubmit={(event) => {
          event.preventDefault();
          send(text);
        }}
      >
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              send(text);
            }
          }}
          rows={2}
          maxLength={4000}
          aria-label="Savol"
          placeholder="Masalan: bugun analiz qil va Telegram botga statistika qilib yubor"
          className="field min-h-12 flex-1 resize-none"
        />
        <button type="submit" disabled={!text.trim() || pending} aria-label="Yuborish" className="grid h-12 w-12 place-items-center bg-ink text-white disabled:opacity-40">
          <SendHorizontal size={18} aria-hidden />
        </button>
      </form>
    </div>
  );
}
