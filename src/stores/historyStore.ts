"use client";

import { create } from "zustand";

const MAX_HISTORY_STEPS = 30;

export interface HistoryCommand {
  id: string;
  label: string;
  timestamp: number;
  undo: () => Promise<void> | void;
  redo: () => Promise<void> | void;
}

export interface HistoryState {
  past: HistoryCommand[];
  future: HistoryCommand[];
  isApplying: boolean;

  pushCommand: (command: Omit<HistoryCommand, "id" | "timestamp">) => void;
  undo: () => Promise<boolean>;
  redo: () => Promise<boolean>;
  clearHistory: () => void;
}

export const useHistoryStore = create<HistoryState>((set, get) => ({
  past: [],
  future: [],
  isApplying: false,

  pushCommand: (command) =>
    set((state) => {
      if (state.isApplying) return state;
      const entry: HistoryCommand = {
        ...command,
        id: `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
      };
      const nextPast = [...state.past, entry].slice(-MAX_HISTORY_STEPS);
      return {
        past: nextPast,
        future: [],
      };
    }),

  undo: async () => {
    const { past, isApplying } = get();
    if (isApplying || past.length === 0) return false;

    const target = past[past.length - 1];
    set({ isApplying: true });
    try {
      await target.undo();
      set((state) => ({
        past: state.past.slice(0, -1),
        future: [target, ...state.future].slice(0, MAX_HISTORY_STEPS),
        isApplying: false,
      }));
      return true;
    } catch {
      set({ isApplying: false });
      return false;
    }
  },

  redo: async () => {
    const { future, isApplying } = get();
    if (isApplying || future.length === 0) return false;

    const target = future[0];
    set({ isApplying: true });
    try {
      await target.redo();
      set((state) => ({
        past: [...state.past, target].slice(-MAX_HISTORY_STEPS),
        future: state.future.slice(1),
        isApplying: false,
      }));
      return true;
    } catch {
      set({ isApplying: false });
      return false;
    }
  },

  clearHistory: () => set({ past: [], future: [], isApplying: false }),
}));
