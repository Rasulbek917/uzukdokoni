import type { ReactNode } from 'react';

/** Admin yozgan oddiy matn: «## » sarlavha, «- » ro'yxat, bo'sh qator — xatboshi. HTML qabul qilinmaydi. */
export function RichText({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (list.length) blocks.push(<ul key={blocks.length}>{list.map((item, i) => <li key={i}>{item}</li>)}</ul>);
    if (paragraph.length) blocks.push(<p key={blocks.length}>{paragraph.join(' ')}</p>);
    list = [];
    paragraph = [];
  };
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('## ')) {
      flush();
      blocks.push(<h2 key={blocks.length}>{line.slice(3)}</h2>);
    } else if (line.startsWith('- ')) {
      if (paragraph.length) flush();
      list.push(line.slice(2));
    } else if (!line) flush();
    else {
      if (list.length) flush();
      paragraph.push(line);
    }
  }
  flush();
  return <div className="prose-lux [&>h2:first-child]:mt-0">{blocks}</div>;
}
