import type { ReactNode } from 'react';

/** Har sahifaga o'tganda yumshoq paydo bo'lish. */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="page-in">{children}</div>;
}
