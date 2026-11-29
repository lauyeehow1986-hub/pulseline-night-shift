import { useEffect, useState } from 'react';
import type { DeskStamp } from '../core/types';

interface DeskStampToastProps {
  stamp: DeskStamp | null;
  calmMode: boolean;
}

const TONE_CLASS: Record<DeskStamp['tone'], string> = {
  emerald: 'bg-emerald-950/95 border-emerald-300 text-emerald-100',
  amber: 'bg-amber-950/95 border-amber-300 text-amber-100',
  crimson: 'bg-rose-950/95 border-rose-300 text-rose-100',
};

export function DeskStampToast({ stamp, calmMode }: DeskStampToastProps) {
  const [visibleSeq, setVisibleSeq] = useState<number | null>(null);

  useEffect(() => {
    if (!stamp) return;
    setVisibleSeq(stamp.seq);
    const id = window.setTimeout(() => {
      setVisibleSeq((curr) => (curr === stamp.seq ? null : curr));
    }, 2400);
    return () => window.clearTimeout(id);
  }, [stamp]);

  if (!stamp || visibleSeq !== stamp.seq) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="desk-stamp-toast"
      className={`rounded-lg border-2 px-4 py-2 font-mono text-sm font-extrabold tracking-widest uppercase shadow-xl ${
        TONE_CLASS[stamp.tone]
      } ${calmMode ? '' : 'stamp-pop'}`}
    >
      STAMP // {stamp.label}
    </div>
  );
}
