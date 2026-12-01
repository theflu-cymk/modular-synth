import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Variant = 'primary' | 'ghost' | 'danger' | 'success';

interface GlowButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  icon?: ReactNode;
  children?: ReactNode;
}

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-gradient-to-b from-indigo-400/90 to-indigo-600 text-white shadow-[0_0_0_1px_rgba(129,140,248,0.5),0_8px_24px_-8px_rgba(99,102,241,0.9)] hover:from-indigo-300 hover:to-indigo-500',
  ghost:
    'bg-white/[0.03] text-slate-300 ring-1 ring-white/10 hover:bg-white/[0.07] hover:text-white',
  danger:
    'bg-rose-500/10 text-rose-300 ring-1 ring-rose-400/25 hover:bg-rose-500/20 hover:text-rose-200',
  success:
    'bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-300/30 hover:bg-emerald-400/25',
};

export function GlowButton({ variant = 'ghost', icon, children, className, ...props }: GlowButtonProps) {
  return (
    <button
      {...props}
      className={cn(
        'nodrag inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold tracking-wide transition-all duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40',
        VARIANTS[variant],
        className,
      )}
    >
      {icon}
      {children}
    </button>
  );
}
