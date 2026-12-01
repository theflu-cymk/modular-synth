import { useEffect } from 'react';
import { Info } from 'lucide-react';
import { useHintStore } from '@/store/useHintStore';

/**
 * Bottom status strip. Any element with a `data-hint` attribute feeds it,
 * so modules, ports, knobs and buttons all share one hint channel.
 */
export function HintBar() {
  const hint = useHintStore((s) => s.hint);
  const setHint = useHintStore((s) => s.setHint);

  useEffect(() => {
    const resolve = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return null;
      return target.closest('[data-hint]')?.getAttribute('data-hint') ?? null;
    };
    const onOver = (event: PointerEvent) => setHint(resolve(event.target));
    const onFocus = (event: FocusEvent) => setHint(resolve(event.target));
    window.addEventListener('pointerover', onOver);
    window.addEventListener('focusin', onFocus);
    return () => {
      window.removeEventListener('pointerover', onOver);
      window.removeEventListener('focusin', onFocus);
    };
  }, [setHint]);

  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex h-[30px] items-center gap-2 border-t border-white/[0.07] bg-[#070a10]/95 px-4 backdrop-blur-md"
      role="status"
      aria-live="polite"
    >
      <span className="flex size-4 shrink-0 items-center justify-center rounded bg-white/[0.06]">
        <Info className="size-2.5 text-indigo-300" />
      </span>
      <span className="min-w-0 flex-1 truncate text-[10px] leading-none text-slate-300">
        {hint ?? 'Hover a module, port, knob or button to see what it does.'}
      </span>
      <span className="hidden shrink-0 items-center gap-3 text-[8.5px] uppercase tracking-[0.14em] text-slate-600 sm:flex">
        <span>Space play</span>
        <span>Shift-drag select</span>
        <span>G group</span>
        <span>Drag header to move</span>
      </span>
    </div>
  );
}
