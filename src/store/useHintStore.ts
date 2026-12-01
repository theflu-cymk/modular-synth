import { create } from 'zustand';

interface HintStore {
  hint: string | null;
  setHint: (hint: string | null) => void;
}

/** Hover/focus hint shown in the bottom status bar. */
export const useHintStore = create<HintStore>((set) => ({
  hint: null,
  setHint: (hint) => set((state) => (state.hint === hint ? state : { hint })),
}));
