'use client';
import { ArrowUpRight, Check, Download, Film, ImagePlus, Loader2, Plus, SendHorizontal, Sparkles, X } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, ClientError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useUi } from '@/store/shop';
import { recordVideo, videoType, type VideoJob } from './video-maker';

const GlbCanvas = dynamic(() => import('@/components/viewer/glb-canvas'), { ssr: false });

interface Action { name: string; label: string; ok: boolean; detail?: string }
interface Picture { id: string; url: string; caption: string }
interface LinkItem { href: string; label: string }
interface Message {
  role: 'user' | 'assistant';
  content: string;
  images?: string[];
  frames?: string[];
  actions?: Action[];
  pictures?: Picture[];
  links?: LinkItem[];
  videos?: VideoItem[];
  models?: ModelItem[];
}
interface VideoItem extends VideoJob {
  key: string;
  productId: string | null;
  attach: boolean;
  title: string;
  id?: string;
  url?: string;
  attached?: boolean;
  error?: string;
}
interface ModelItem { id: string; url: string; productId: string | null; attached: boolean; label: string }
interface Reply { reply: string; actions: Action[]; images: Picture[]; links: LinkItem[]; videos: VideoItem[]; models: ModelItem[] }
interface Attachment { key: string; kind: 'image' | 'video'; name: string; preview: string; ids: string[]; progress: string | null }

export interface AgentStatus {
  ready: boolean;
  model: string;
  claude: { ok: boolean; text: string };
  imageQuota: boolean;
  imageLabel: string;
  telegram: boolean;
  admin: boolean;
}

const STORAGE = 'admin-agent-chat-v1';
const FRAMES = 24;
const src = (id: string) => `/api/ai-images/${id}`;

const IDEAS = [
  'Bugungi savdoni tahlil qil va Telegramga hisobot yubor',
  'Yangi buyurtmalarni ko‘rsat',
  'Omborda nima tugayapti?',
  'Oxirgi 30 kun: nima yaxshi sotildi, nima sust?',
  'Yangi uzuk qo‘shmoqchiman',
  'Instagram uchun post yozib ber',
];

const ERRORS: Record<string, string> = {
  aiOff: 'Sun’iy intellekt ulanmagan',
  aiFailed: 'AI javob bermadi. Birozdan keyin qayta urinib ko‘ring.',
  aiLimit: 'Bugungi tekin AI limiti tugadi. Google limiti har kuni taxminan soat 13:00 da (Toshkent) yangilanadi. Tezroq kerak bo‘lsa, Claude’ga kredit yoki Google’da billing yoqing.',
  aiRefused: 'So‘rov xavfsizlik filtri tomonidan rad etildi',
  rateLimited: 'Juda ko‘p so‘rov. Biroz kuting.',
  fileTooLarge: 'Fayl juda katta (4 MB gacha)',
  badFile: 'Fayl o‘qilmadi',
  network: 'Internet aloqasi uzildi',
  forbidden: 'Ruxsat yo‘q',
};
const errorText = (error: unknown) => (error instanceof ClientError ? (ERRORS[error.code] ?? 'Xatolik yuz berdi') : 'Xatolik yuz berdi');

/** Oddiy belgilash: **qalin**, "- " ro'yxat, bo'sh qator — xatboshi. */
function Rich({ text }: { text: string }) {
  const inline = (line: string) => line.split(/(\*\*[^*]+\*\*)/g).map((piece, i) => (piece.startsWith('**') && piece.endsWith('**') ? <strong key={i} className="font-semibold text-ink">{piece.slice(2, -2)}</strong> : <Fragment key={i}>{piece}</Fragment>));
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) blocks.push(<ul key={blocks.length} className="my-1.5 space-y-1 pl-4">{list.map((item, i) => <li key={i} className="list-disc marker:text-gold">{inline(item)}</li>)}</ul>);
    list = [];
  };
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd();
    const bullet = /^\s*(?:[-•*]|\d+[.)])\s+(.*)$/.exec(line);
    if (bullet) list.push(bullet[1]!);
    else {
      flush();
      if (line.trim()) blocks.push(<p key={blocks.length} className="my-1.5">{inline(line.replace(/^#+\s*/, ''))}</p>);
    }
  }
  flush();
  return <div className="text-[0.9rem] leading-relaxed">{blocks}</div>;
}

/** Kadrlarni ketma-ket aylantirib ko'rsatadi: 360° ko'rinishning kichik oldindan ko'rinishi. */
function Spinner360({ ids, size = 'h-24 w-24' }: { ids: string[]; size?: string }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => (i + 1) % ids.length), 110);
    return () => clearInterval(timer);
  }, [ids.length]);
  return (
    <div className={cn('relative overflow-hidden border border-line bg-white', size)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- bazadan beriladigan kadrlar */}
      <img src={src(ids[index] ?? ids[0]!)} alt="360° kadr" className="h-full w-full object-contain" />
      <span className="absolute bottom-1 left-1 bg-coal/85 px-1.5 py-0.5 text-[10px] tracking-wider text-white">360° · {ids.length}</span>
    </div>
  );
}

/** Videodan teng oraliqda kadrlar ajratiladi (brauzerning o'zida). */
async function extractFrames(file: File, count: number, onProgress: (done: number) => void): Promise<Blob[]> {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = url;
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error('video'));
    });
    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
    const scale = Math.min(1, 1200 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext('2d')!;
    const frames: Blob[] = [];
    for (let i = 0; i < count; i++) {
      video.currentTime = Math.min(duration - 0.05, ((i + 0.5) * duration) / count);
      await new Promise<void>((resolve) => {
        video.onseeked = () => resolve();
      });
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      frames.push(await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('frame'))), 'image/jpeg', 0.86)));
      onProgress(i + 1);
    }
    return frames;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function upload(files: Blob[], kind: 'image' | 'frame') {
  const ids: string[] = [];
  // Bir so'rov 4,5 MB dan oshmasligi uchun bo'lib yuboriladi
  for (let i = 0; i < files.length; i += kind === 'frame' ? 6 : 2) {
    const form = new FormData();
    form.set('kind', kind);
    for (const [j, file] of files.slice(i, i + (kind === 'frame' ? 6 : 2)).entries()) form.append('file', file, `${kind}-${i + j}.jpg`);
    const { files: saved } = await api<{ files: { id: string }[] }>('/api/admin/ai/upload', { form });
    ids.push(...saved.map((file) => file.id));
  }
  return ids;
}

/** Katta rasmni yuklashdan oldin kichraytiradi (telefon rasmlari 10 MB gacha bo'ladi). */
async function shrink(file: File): Promise<Blob> {
  if (file.size < 2.5 * 1024 * 1024) return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('shrink'))), 'image/jpeg', 0.9));
}

export function AgentChat({ status }: { status: AgentStatus }) {
  const toast = useUi((s) => s.toast);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [text, setText] = useState('');
  const [pending, setPending] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  // Suhbat brauzerda saqlanadi: sahifa yangilansa ham davom etadi
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE);
      if (saved) setMessages(JSON.parse(saved) as Message[]);
    } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE, JSON.stringify(messages.slice(-60)));
  }, [messages, loaded]);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, pending]);

  const uploading = attachments.some((a) => a.progress !== null);

  const patchVideo = (key: string, patch: Partial<VideoItem>) =>
    setMessages((list) => list.map((m) => (m.videos?.some((v) => v.key === key) ? { ...m, videos: m.videos.map((v) => (v.key === key ? { ...v, ...patch } : v)) } : m)));

  const addFiles = async (files: FileList | null) => {
    for (const file of Array.from(files ?? [])) {
      const key = `${file.name}-${file.size}-${Math.random()}`;
      const video = file.type.startsWith('video/');
      if (!video && !file.type.startsWith('image/')) continue;
      const preview = URL.createObjectURL(file);
      setAttachments((list) => [...list, { key, kind: video ? 'video' : 'image', name: file.name, preview, ids: [], progress: video ? 'Kadrlar ajratilmoqda…' : 'Yuklanmoqda…' }]);
      const update = (patch: Partial<Attachment>) => setAttachments((list) => list.map((a) => (a.key === key ? { ...a, ...patch } : a)));
      try {
        if (video) {
          const frames = await extractFrames(file, FRAMES, (done) => update({ progress: `Kadrlar: ${done}/${FRAMES}` }));
          update({ progress: 'Yuklanmoqda…' });
          update({ ids: await upload(frames, 'frame'), progress: null });
        } else {
          update({ ids: await upload([await shrink(file)], 'image'), progress: null });
        }
      } catch (error) {
        toast(video && !(error instanceof ClientError) ? 'Video o‘qilmadi (MP4 yoki MOV yuboring)' : errorText(error), 'error');
        setAttachments((list) => list.filter((a) => a.key !== key));
        URL.revokeObjectURL(preview);
      }
    }
  };

  const remove = (key: string) =>
    setAttachments((list) => {
      const found = list.find((a) => a.key === key);
      if (found) URL.revokeObjectURL(found.preview);
      return list.filter((a) => a.key !== key);
    });

  const send = async (value: string) => {
    const content = value.trim();
    if ((!content && !attachments.length) || pending || uploading) return;
    const images = attachments.filter((a) => a.kind === 'image').flatMap((a) => a.ids);
    const frames = attachments.filter((a) => a.kind === 'video').flatMap((a) => a.ids);
    const message: Message = { role: 'user', content: content || (frames.length ? 'Shu videodan 360° ko‘rinish qil' : 'Shu rasm(lar)'), ...(images.length ? { images } : {}), ...(frames.length ? { frames } : {}) };
    const history = [...messages, message];
    setMessages(history);
    setText('');
    attachments.forEach((a) => URL.revokeObjectURL(a.preview));
    setAttachments([]);
    setPending(true);
    try {
      const reply = await api<Reply>('/api/admin/ai', {
        method: 'POST',
        json: {
          messages: history.slice(-30).map((m) => ({
            role: m.role,
            // Model oldingi amallarini bilishi uchun ular qisqacha matnga qo'shiladi
            content: m.role === 'assistant' && m.actions?.length ? `${m.content}\n[Bajarilgan amallar: ${m.actions.map((a) => `${a.label} — ${a.ok ? 'bajarildi' : `xato: ${a.detail ?? ''}`}`).join('; ')}]${m.pictures?.length ? `\n[Yaratilgan rasmlar — rasm id: ${m.pictures.map((p) => p.id).join(', ')}]` : ''}${m.videos?.length ? `\n[Videolar: ${m.videos.map((v) => (v.id ? `video id ${v.id}${v.attached ? ' (mahsulotga qo‘yilgan)' : ''}` : 'yasalmadi')).join('; ')}]` : ''}${m.models?.length ? `\n[3D modellar: ${m.models.map((x) => `${x.id}${x.attached ? ' (mahsulotga qo‘yilgan)' : ''}`).join('; ')}]` : ''}` : m.content,
            ...(m.images ? { images: m.images } : {}),
            ...(m.frames ? { frames: m.frames } : {}),
          })),
        },
      });
      reply.videos.forEach((video) => fresh.add(video.key));
      setMessages((list) => [...list, { role: 'assistant', content: reply.reply, actions: reply.actions, pictures: reply.images, links: reply.links, videos: reply.videos, models: reply.models }]);
    } catch (error) {
      setMessages((list) => [...list, { role: 'assistant', content: `⚠ ${errorText(error)}` }]);
    } finally {
      setPending(false);
    }
  };

  if (!status.ready)
    return (
      <div className="border border-line bg-white p-6 text-sm">
        <p className="font-semibold">Sun’iy intellekt ulanmagan</p>
        <p className="mt-2 text-muted">Serverga <code>GEMINI_API_KEY</code> yoki <code>ANTHROPIC_API_KEY</code> qo‘shing va «Matn va sozlamalar → Sun’iy intellekt» bo‘limida xizmatni yoqing.</p>
      </div>
    );

  return (
    <div className="flex h-[calc(100dvh-9.5rem)] min-h-[520px] flex-col border border-line bg-white">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line bg-ivory/60 px-4 py-2.5 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5 font-medium text-ink"><Sparkles size={14} aria-hidden className="text-gold-dark" />{status.model}</span>
        <Dot ok={status.claude.ok} text={status.claude.text} />
        <Dot ok={!status.imageQuota} text={status.imageQuota && !status.imageLabel.includes('Cloudflare tokeni') ? 'AI rasm: Google billing kerak' : status.imageLabel} />
        <Dot ok={status.telegram} text={status.telegram ? 'Telegram ulangan' : 'Telegram ulanmagan'} />
        {messages.length > 0 && (
          <button type="button" onClick={() => setMessages([])} disabled={pending} className="ml-auto inline-flex items-center gap-1 text-ink hover:text-gold-dark disabled:opacity-40">
            <Plus size={13} aria-hidden />Yangi suhbat
          </button>
        )}
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6" aria-live="polite">
        {!messages.length && (
          <div className="mx-auto max-w-2xl pt-6 text-center">
            <p className="font-display text-3xl text-ink">Nima qilamiz?</p>
            <p className="mx-auto mt-2 max-w-lg text-sm text-muted">
              Oddiy so‘z bilan yozing: buyurtmani qabul qilaman, mahsulot qo‘shaman, rasm biriktiraman, videodan 360° aylanadigan ko‘rinish yasayman, savdoni tahlil qilib Telegramga yuboraman.
            </p>
            <div className="mt-6 grid gap-2 text-left sm:grid-cols-2">
              {IDEAS.map((idea) => (
                <button key={idea} type="button" onClick={() => void send(idea)} className="border border-line bg-white px-4 py-3 text-sm transition-colors hover:border-gold hover:bg-ivory">{idea}</button>
              ))}
            </div>
            <p className="mt-5 text-xs text-muted">Mahsulotni 360° aylantirish uchun uning atrofida aylantirib olingan qisqa video yuboring.</p>
          </div>
        )}

        {messages.map((message, index) =>
          message.role === 'user' ? (
            <div key={index} className="flex flex-col items-end gap-2">
              {(message.images?.length || message.frames?.length) && (
                <div className="flex flex-wrap justify-end gap-2">
                  {message.images?.map((id) => (
                    // eslint-disable-next-line @next/next/no-img-element -- bazadan beriladigan rasm
                    <img key={id} src={src(id)} alt="Biriktirilgan rasm" className="h-24 w-24 border border-line object-cover" />
                  ))}
                  {message.frames?.length ? <Spinner360 ids={message.frames} /> : null}
                </div>
              )}
              <p className="max-w-[75ch] bg-coal px-4 py-2.5 text-[0.9rem] whitespace-pre-line text-white">{message.content}</p>
            </div>
          ) : (
            <div key={index} className="flex max-w-[80ch] gap-3">
              <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border border-gold/50 bg-ivory text-gold-dark"><Sparkles size={13} aria-hidden /></span>
              <div className="min-w-0 flex-1">
                {message.actions?.length ? (
                  <div className="mb-1.5 flex flex-wrap gap-1.5">
                    {message.actions.map((action, i) => (
                      <span key={i} title={action.detail} className={cn('inline-flex items-center gap-1 border px-2 py-0.5 text-[11px]', action.ok ? 'border-success/30 bg-success/5 text-success' : 'border-danger/30 bg-danger/5 text-danger')}>
                        {action.ok ? <Check size={11} aria-hidden /> : <X size={11} aria-hidden />}{action.label}
                      </span>
                    ))}
                  </div>
                ) : null}
                <Rich text={message.content} />
                {message.pictures?.length ? (
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {message.pictures.map((picture) => (
                      <figure key={picture.id} className="border border-line bg-ivory/40">
                        <a href={picture.url} target="_blank" rel="noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element -- AI yaratgan rasm */}
                          <img src={picture.url} alt={picture.caption} className="aspect-square w-full object-contain" />
                        </a>
                        <figcaption className="flex items-center justify-between gap-2 px-2 py-1.5 text-[11px] text-muted">
                          <span className="truncate">{picture.caption} · {picture.id.slice(-6)}</span>
                          <a href={`${picture.url}?download=1`} aria-label="Yuklab olish" className="hover:text-ink"><Download size={13} aria-hidden /></a>
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                ) : null}
                {message.videos?.map((video) => <VideoCard key={video.key} video={video} onChange={(patch) => patchVideo(video.key, patch)} />)}
                {message.models?.map((model) => <ModelCard key={model.id} model={model} />)}
                {message.links?.length ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {message.links.map((link) => (
                      <Link key={link.href} href={link.href} target={link.href.startsWith('/admin') ? undefined : '_blank'} className="inline-flex items-center gap-1 border border-line px-2.5 py-1 text-xs text-ink transition-colors hover:border-gold hover:bg-ivory">
                        {link.label}<ArrowUpRight size={12} aria-hidden />
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          ),
        )}
        {pending && (
          <div role="status" className="flex items-center gap-3 text-sm text-muted">
            <span className="grid h-7 w-7 place-items-center rounded-full border border-gold/50 bg-ivory text-gold-dark"><Loader2 size={13} className="animate-spin" aria-hidden /></span>
            Bajarilmoqda…
          </div>
        )}
        <div ref={end} />
      </div>

      <form
        className="border-t border-line p-3"
        onSubmit={(event) => {
          event.preventDefault();
          void send(text);
        }}
      >
        {attachments.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {attachments.map((a) => (
              <div key={a.key} className="relative">
                {a.kind === 'video' && a.ids.length ? (
                  <Spinner360 ids={a.ids} size="h-16 w-16" />
                ) : a.kind === 'video' ? (
                  <div className="grid h-16 w-16 place-items-center border border-line bg-ivory text-muted"><Film size={18} aria-hidden /></div>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- mahalliy oldindan ko'rinish
                  <img src={a.preview} alt={a.name} className="h-16 w-16 border border-line object-cover" />
                )}
                {a.progress && <span className="absolute inset-x-0 bottom-0 bg-coal/85 px-1 py-0.5 text-center text-[9px] text-white">{a.progress}</span>}
                <button type="button" onClick={() => remove(a.key)} aria-label="Olib tashlash" className="absolute -top-1.5 -right-1.5 grid h-5 w-5 place-items-center rounded-full bg-ink text-white"><X size={11} aria-hidden /></button>
              </div>
            ))}
          </div>
        )}
        <div className="flex items-end gap-2">
          <input ref={input} type="file" accept="image/*,video/*" multiple hidden onChange={(event) => { void addFiles(event.target.files); event.target.value = ''; }} />
          <button type="button" onClick={() => input.current?.click()} aria-label="Rasm yoki video biriktirish" title="Rasm yoki video (360° uchun)" className="grid h-12 w-12 shrink-0 place-items-center border border-line text-muted transition-colors hover:border-gold hover:text-ink">
            <ImagePlus size={18} aria-hidden />
          </button>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                void send(text);
              }
            }}
            onPaste={(event) => {
              if (event.clipboardData.files.length) void addFiles(event.clipboardData.files);
            }}
            rows={2}
            maxLength={6000}
            aria-label="Xabar"
            placeholder="Masalan: 1024-buyurtmani qabul qil · shu rasmlar bilan yangi uzuk qo‘sh · bugungi savdoni Telegramga yubor"
            className="field min-h-12 flex-1 resize-none"
          />
          <button type="submit" disabled={(!text.trim() && !attachments.length) || pending || uploading} aria-label="Yuborish" className="grid h-12 w-12 shrink-0 place-items-center bg-coal text-white transition-opacity disabled:opacity-40">
            {pending ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <SendHorizontal size={18} aria-hidden />}
          </button>
        </div>
      </form>
    </div>
  );
}

/** Shu sahifada so'ralgan videolar: faqat ular avtomatik yoziladi (sahifa yangilansa, tugma bilan qayta yasaladi). */
const fresh = new Set<string>();
const running = new Set<string>();

function VideoCard({ video, onChange }: { video: VideoItem; onChange: (patch: Partial<VideoItem>) => void }) {
  const toast = useUi((s) => s.toast);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [local, setLocal] = useState<string | null>(null);

  const make = async () => {
    if (!canvas.current || running.has(video.key)) return;
    running.add(video.key);
    fresh.delete(video.key);
    onChange({ error: undefined });
    try {
      const blob = await recordVideo(canvas.current, video, setProgress);
      const preview = URL.createObjectURL(blob);
      setLocal(preview);
      if (blob.size > 4.3 * 1024 * 1024) {
        onChange({ error: 'Video saqlash uchun juda katta — yuklab oling yoki qisqaroq so‘rang' });
        return;
      }
      setProgress('Saqlanmoqda…');
      const form = new FormData();
      form.append('file', blob, `video.${blob.type.includes('mp4') ? 'mp4' : 'webm'}`);
      if (video.productId) form.append('productId', video.productId);
      if (video.attach) form.append('attach', '1');
      const saved = await api<{ id: string; url: string; attached: boolean }>('/api/admin/ai/video', { form });
      onChange({ id: saved.id, url: saved.url, attached: saved.attached });
      if (saved.attached) toast('Video mahsulotga qo‘yildi', 'ok');
    } catch (error) {
      const text = error instanceof Error && error.message === 'unsupported' ? 'Bu brauzer video yozolmaydi — Chrome yoki Edge’da oching' : errorText(error);
      onChange({ error: text });
    } finally {
      running.delete(video.key);
      setProgress(null);
    }
  };

  useEffect(() => {
    if (fresh.has(video.key) && !video.url) void make();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- faqat birinchi ko'rinishda
  }, []);

  const busy = progress !== null;
  const url = video.url ?? local;
  return (
    <figure className="mt-2 max-w-sm border border-line bg-ivory/40">
      {url && !busy ? (
        <video src={url} controls loop playsInline className="aspect-square w-full bg-ivory" />
      ) : (
        <div className="relative aspect-square w-full bg-ivory">
          <canvas ref={canvas} className="h-full w-full" />
          {!busy && (
            <div className="absolute inset-0 grid place-items-center p-4 text-center text-xs text-muted">
              <div>
                {video.error && <p className="mb-2 text-danger">{video.error}</p>}
                <button type="button" onClick={() => void make()} className="inline-flex items-center gap-1.5 border border-line bg-white px-3 py-1.5 text-ink hover:border-gold"><Film size={13} aria-hidden />Videoni yasash</button>
              </div>
            </div>
          )}
        </div>
      )}
      <figcaption className="flex items-center justify-between gap-2 px-2 py-1.5 text-[11px] text-muted">
        <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
          {busy ? <Loader2 size={12} className="animate-spin" aria-hidden /> : <Film size={12} aria-hidden />}
          {busy ? progress : `${video.title} · ${video.mode === 'model' ? '3D aylanish' : video.mode === 'spin' ? '360°' : 'slayd-shou'} · ${video.seconds} s${video.attached ? ' · mahsulotda' : ''}${video.id ? ` · ${video.id.slice(-6)}` : ''}`}
        </span>
        {url && !busy && (
          <a href={video.url ? `${video.url}?download=1` : url} download={video.url ? undefined : 'video'} aria-label="Yuklab olish" className="hover:text-ink"><Download size={13} aria-hidden /></a>
        )}
      </figcaption>
      {!url && !busy && !videoType() && <p className="px-2 pb-2 text-[11px] text-danger">Brauzer video yozishni qo‘llamaydi</p>}
    </figure>
  );
}

function ModelCard({ model }: { model: ModelItem }) {
  const handle = useRef(null);
  const [state, setState] = useState<'load' | 'ok' | 'fail'>('load');
  return (
    <figure className="mt-2 max-w-sm border border-line bg-ivory/40">
      <div className="relative aspect-square w-full">
        {state !== 'fail' && <GlbCanvas url={model.url} spin handle={handle} onProgress={() => {}} onReady={() => setState('ok')} onFail={() => setState('fail')} onGrab={() => {}} />}
        {state === 'load' && <Loader2 size={18} className="absolute inset-0 m-auto animate-spin text-muted" aria-hidden />}
        {state === 'fail' && <p className="grid h-full place-items-center text-xs text-danger">3D ko‘rinish ochilmadi</p>}
      </div>
      <figcaption className="flex items-center justify-between gap-2 px-2 py-1.5 text-[11px] text-muted">
        <span className="truncate">3D model · {model.label}{model.attached ? ' · mahsulotda' : ''}</span>
        <a href={`${model.url}?download=1`} aria-label="GLB faylni yuklab olish" className="inline-flex items-center gap-1 hover:text-ink"><Download size={13} aria-hidden />GLB</a>
      </figcaption>
    </figure>
  );
}

function Dot({ ok, text }: { ok: boolean; text: string }) {
  return (
    <span className="inline-flex items-center gap-1.5" title={text}>
      <span className={cn('h-1.5 w-1.5 rounded-full', ok ? 'bg-success' : 'bg-gold')} aria-hidden />
      <span className="max-w-[28ch] truncate">{text}</span>
    </span>
  );
}
