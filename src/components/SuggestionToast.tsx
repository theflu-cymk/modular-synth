import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles, Wand2, X } from 'lucide-react';
import { useRackStore } from '@/store/useRackStore';
import { PORT_META } from '@/graph/ports';

export function SuggestionToast() {
  const suggestion = useRackStore((s) => s.suggestion);
  const apply = useRackStore((s) => s.applySuggestion);
  const dismiss = useRackStore((s) => s.dismissSuggestion);
  const [seconds, setSeconds] = useState(60);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!suggestion) return;
    setSeconds(60);
    if (timerRef.current) window.clearInterval(timerRef.current);
    const started = Date.now();
    timerRef.current = window.setInterval(() => {
      const left = 60 - Math.floor((Date.now() - started) / 1000);
      if (left <= 0) {
        dismiss();
        if (timerRef.current) window.clearInterval(timerRef.current);
      } else {
        setSeconds(left);
      }
    }, 500);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [dismiss, suggestion]);

  return (
    <AnimatePresence>
      {suggestion && (
        <motion.div
          key={suggestion.rule.id}
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 300, damping: 26 }}
          className="pointer-events-auto fixed bottom-11 right-5 z-40 w-[352px] overflow-hidden rounded-2xl border border-indigo-300/25 bg-[#0b0e16]/95 shadow-[0_30px_90px_-30px_rgba(79,70,229,0.7)] backdrop-blur-xl"
        >
          <div className="flex items-center gap-2 border-b border-white/[0.07] bg-gradient-to-r from-indigo-500/20 to-transparent px-3.5 py-2">
            <span className="flex size-5 items-center justify-center rounded-md bg-indigo-400/20">
              <Sparkles className="size-3 text-indigo-300" />
            </span>
            <span className="text-[9px] font-semibold uppercase tracking-[0.18em] text-indigo-200/90">
              Routing idea
            </span>
            <span className="truncate text-[9px] uppercase tracking-[0.12em] text-slate-500">
              {suggestion.rule.technique}
            </span>
            <button
              onClick={dismiss}
              className="ml-auto rounded p-1 text-slate-500 transition hover:bg-white/10 hover:text-white"
              aria-label="Dismiss suggestion"
              data-hint="Dismiss this routing idea"
            >
              <X className="size-3" />
            </button>
          </div>

          <button
            onClick={apply}
            className="block w-full px-3.5 pb-3 pt-3 text-left transition hover:bg-white/[0.03]"
            data-hint="Apply this routing idea — the modules are created, wired and placed for you"
          >
            <div className="text-[13px] font-semibold text-white">{suggestion.rule.title}</div>
            <p className="mt-1 text-[10.5px] leading-relaxed text-slate-400">{suggestion.rule.detail}</p>
            <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-black/30 px-2 py-1.5 text-[9.5px] leading-relaxed text-slate-400 ring-1 ring-white/5">
              <Wand2 className="mt-0.5 size-3 shrink-0 text-indigo-300" />
              {suggestion.rule.outcome}
            </p>
            <div className="mt-2 flex items-center gap-2 text-[9px] uppercase tracking-[0.14em] text-slate-500">
              <span className="size-1.5 rounded-full" style={{ background: PORT_META.audio.color }} />
              click to auto-patch
              <span className="ml-auto tabular-nums">{seconds}s</span>
            </div>
          </button>

          <div className="h-[2px] w-full bg-white/5">
            <motion.div
              className="h-full bg-gradient-to-r from-indigo-400 to-fuchsia-400"
              initial={{ width: '100%' }}
              animate={{ width: '0%' }}
              transition={{ duration: 60, ease: 'linear' }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
