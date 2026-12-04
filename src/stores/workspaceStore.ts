"use client";

import { create } from "zustand";

export type RightDrawerTab = "vault" | "map";
export type MobileSheetTab = "tree" | "vault" | "map";

export interface WorkspaceState {
  expandedTripIds: Record<string, boolean>;
  expandedCityIds: Record<string, boolean>;
  expandedDayIds: Record<string, boolean>;
  activeDayId: string | null;
  rightDrawerTab: RightDrawerTab;
  hoveredBlockId: string | null;
  selectedBlockId: string | null;
  mobileSheetOpen: boolean;
  mobileSheetTab: MobileSheetTab;
  isSidebarCollapsed: boolean;

  toggleTripExpanded: (tripId: string) => void;
  setTripExpanded: (tripId: string, expanded: boolean) => void;
  toggleCityExpanded: (cityId: string) => void;
  setCityExpanded: (cityId: string, expanded: boolean) => void;
  expandCities: (cityIds: string[]) => void;
  toggleDayExpanded: (dayId: string) => void;
  setDayExpanded: (dayId: string, expanded: boolean) => void;
  setActiveDayId: (dayId: string | null) => void;
  setRightDrawerTab: (tab: RightDrawerTab) => void;
  setHoveredBlockId: (blockId: string | null) => void;
  setSelectedBlockId: (blockId: string | null) => void;
  setMobileSheetOpen: (open: boolean) => void;
  setMobileSheetTab: (tab: MobileSheetTab) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  resetWorkspace: () => void;
}

const initialState = {
  expandedTripIds: {} as Record<string, boolean>,
  expandedCityIds: {} as Record<string, boolean>,
  expandedDayIds: {} as Record<string, boolean>,
  activeDayId: null as string | null,
  rightDrawerTab: "vault" as RightDrawerTab,
  hoveredBlockId: null as string | null,
  selectedBlockId: null as string | null,
  mobileSheetOpen: false,
  mobileSheetTab: "vault" as MobileSheetTab,
  isSidebarCollapsed: false,
};

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  ...initialState,

  toggleTripExpanded: (tripId) =>
    set((state) => ({
      expandedTripIds: {
        ...state.expandedTripIds,
        [tripId]: !state.expandedTripIds[tripId],
      },
    })),

  setTripExpanded: (tripId, expanded) =>
    set((state) => ({
      expandedTripIds: {
        ...state.expandedTripIds,
        [tripId]: expanded,
      },
    })),

  toggleCityExpanded: (cityId) =>
    set((state) => ({
      expandedCityIds: {
        ...state.expandedCityIds,
        [cityId]: !state.expandedCityIds[cityId],
      },
    })),

  setCityExpanded: (cityId, expanded) =>
    set((state) => ({
      expandedCityIds: {
        ...state.expandedCityIds,
        [cityId]: expanded,
      },
    })),

  expandCities: (cityIds) =>
    set((state) => {
      const next = { ...state.expandedCityIds };
      for (const id of cityIds) {
        next[id] = true;
      }
      return { expandedCityIds: next };
    }),

  toggleDayExpanded: (dayId) =>
    set((state) => ({
      expandedDayIds: {
        ...state.expandedDayIds,
        [dayId]: !state.expandedDayIds[dayId],
      },
    })),

  setDayExpanded: (dayId, expanded) =>
    set((state) => ({
      expandedDayIds: {
        ...state.expandedDayIds,
        [dayId]: expanded,
      },
    })),

  setActiveDayId: (dayId) => set({ activeDayId: dayId }),

  setRightDrawerTab: (tab) => set({ rightDrawerTab: tab }),

  setHoveredBlockId: (blockId) => set({ hoveredBlockId: blockId }),

  setSelectedBlockId: (blockId) => set({ selectedBlockId: blockId }),

  setMobileSheetOpen: (open) => set({ mobileSheetOpen: open }),

  setMobileSheetTab: (tab) => set({ mobileSheetTab: tab }),

  setSidebarCollapsed: (collapsed) => set({ isSidebarCollapsed: collapsed }),

  toggleSidebar: () =>
    set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),

  resetWorkspace: () => set(initialState),
}));
