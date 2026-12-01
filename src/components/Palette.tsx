import { useMemo, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, ChevronLeft, Layers, Search, Sparkles } from 'lucide-react';
import { CATEGORY_COLOR, CATEGORY_ORDER, MODULES, type Category } from '@/graph/modules';
import { PREMADE_GROUPS, premadeGroupSize, type PremadeGroup } from '@/graph/premadeGroups';
import { useRackStore } from '@/store/useRackStore';
import { ModuleIcon } from '@/components/ModuleIcon';
import { cn } from '@/lib/utils';

export function Palette() {
  const addModule = useRackStore((s) => s.addModule);
  const addPremadeGroup = useRackStore((s) => s.addPremadeGroup);
  const { screenToFlowPosition } = useReactFlow();
  const [open, setOpen] = useState(true);
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CATEGORY_ORDER.map((category) => ({
      category,
      modules: MODULES.filter(
        (m) =>
          m.category === category &&
          (!q || m.name.toLowerCase().includes(q) || m.blurb.toLowerCase().includes(q) || m.kind.includes(q)),
      ),
    })).filter((group) => group.modules.length > 0);
  }, [query]);

  const place = (kind: string) => {
    const center = screenToFlowPosition({
      x: window.innerWidth / 2 + (Math.random() - 0.5) * 160,
      y: window.innerHeight / 2 + (Math.random() - 0.5) * 160,
    });
    addModule(kind, center);
  };

  const placeGroup = (preset: PremadeGroup) => {
    const center = screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    const size = premadeGroupSize(preset);
    addPremadeGroup(preset.id, { x: center.x - size.width / 2, y: center.y - size.height / 2 });
  };

  return (
    <>
      <div className="pointer-events-none absolute bottom-10 left-4 top-[62px] z-20 flex">
        <AnimatePresence initial={false} mode="popLayout">
          {open && (
            <motion.aside
              key="palette"
              initial={{ x: -40, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -40, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="glass pointer-events-auto flex w-[258px] flex-col overflow-hidden rounded-2xl shadow-[0_30px_80px_-40px_rgba(0,0,0,0.9)]"
            >
              <div className="border-b border-white/[0.07] px-3 pb-2 pt-3">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="size-3.5 text-indigo-300" />
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-300">
                    Modules
                  </span>
                  <span className="ml-auto rounded bg-white/5 px-1.5 py-0.5 text-[9px] text-slate-400">
                    {MODULES.length}
                  </span>
                </div>
                <div
                  className="mt-2 flex items-center gap-1.5 rounded-lg bg-black/35 px-2 py-1.5 ring-1 ring-white/10 focus-within:ring-indigo-400/40"
                  data-hint="Search modules by name, description or type"
                >
                  <Search className="size-3 text-slate-500" />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search modules…"
                    className="w-full bg-transparent text-[11px] text-slate-200 outline-none placeholder:text-slate-600"
                  />
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
                <div className="mb-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-1.5">
                  <div className="flex items-center gap-1.5 px-1 pb-1.5 pt-0.5">
                    <Layers className="size-3 text-violet-300" />
                    <span className="flex-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                      Premade groups
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {PREMADE_GROUPS.map((preset) => (
                      <button
                        key={preset.id}
                        onClick={() => placeGroup(preset)}
                        title={preset.blurb}
                        data-hint={`${preset.name} — ${preset.role} group. ${preset.blurb}`}
                        className="rounded-lg border px-1.5 py-1.5 text-left transition hover:brightness-125"
                        style={{ borderColor: `${preset.color}33`, background: `${preset.color}12` }}
                      >
                        <span className="flex items-center gap-1">
                          <span
                            className="size-1.5 shrink-0 rounded-full"
                            style={{ background: preset.color, boxShadow: `0 0 6px ${preset.color}` }}
                          />
                          <span className="truncate text-[10.5px] font-semibold text-slate-100">{preset.name}</span>
                        </span>
                        <span className="mt-0.5 block truncate text-[8px] uppercase tracking-[0.1em] text-slate-500">
                          {preset.role} · {preset.modules.length} mods
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
                {grouped.map((group) => {
                  const color = CATEGORY_COLOR[group.category];
                  const isCollapsed = collapsed[group.category];
                  return (
                    <div key={group.category} className="mb-1">
                      <button
                        onClick={() => setCollapsed((s) => ({ ...s, [group.category]: !s[group.category] }))}
                        className="flex w-full items-center gap-1.5 rounded-md px-1.5 py-1 text-left transition hover:bg-white/[0.03]"
                        data-hint={`${isCollapsed ? 'Show' : 'Hide'} the ${group.category} modules`}
                      >
                        <span
                          className="size-1.5 rounded-full"
                          style={{ background: color, boxShadow: `0 0 8px ${color}` }}
                        />
                        <span className="flex-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                          {group.category}
                        </span>
                        <ChevronDown
                          className={cn('size-3 text-slate-600 transition-transform', isCollapsed && '-rotate-90')}
                        />
                      </button>
                      <AnimatePresence initial={false}>
                        {!isCollapsed && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.18 }}
                            className="overflow-hidden"
                          >
                            {group.modules.map((module) => (
                              <button
                                key={module.kind}
                                onClick={() => place(module.kind)}
                                title={module.blurb}
                                data-hint={`${module.name} — ${module.blurb} Click to place it at the viewport centre.`}
                                className="group/item mb-0.5 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition hover:bg-white/[0.06]"
                              >
                                <span
                                  className="flex size-5 shrink-0 items-center justify-center rounded-md ring-1 ring-inset ring-white/10"
                                  style={{ background: `${module.color}1f` }}
                                >
                                  <ModuleIcon category={module.category} className="size-3" style={{ color: module.color }} />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-[11px] font-medium text-slate-200">
                                    {module.name}
                                  </span>
                                  <span className="block truncate text-[9px] text-slate-500">
                                    {module.blurb}
                                  </span>
                                </span>
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-white/[0.07] px-3 py-2 text-[9px] leading-relaxed text-slate-500">
                Click a module to drop it at the viewport centre. Ports only connect to matching signal types.
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
        <button
          onClick={() => setOpen((v) => !v)}
          className="pointer-events-auto ml-2 mt-1 h-7 self-start rounded-lg bg-white/[0.04] p-1.5 text-slate-400 ring-1 ring-white/10 transition hover:text-white"
          title={open ? 'Hide module list' : 'Show module list'}
          data-hint={open ? 'Hide the module palette' : 'Show the module palette'}
        >
          <ChevronLeft className={cn('size-4 transition-transform', !open && 'rotate-180')} />
        </button>
      </div>
    </>
  );
}

export function categoryStyle(category: Category) {
  return { color: CATEGORY_COLOR[category] };
}
