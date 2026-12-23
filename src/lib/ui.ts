"use client";

import { create } from "zustand";
import type { Answer } from "./insights";

export type ChatMsg = { id: string; role: "user"; text: string } | { id: string; role: "ai"; answer: Answer; animate: boolean };

interface UiState {
  commandOpen: boolean;
  integrityOpen: boolean;
  mobileNav: boolean;
  createScenario: { projectId: string; fromId?: string } | null;
  lastProjectId: string;
  chats: Record<string, ChatMsg[]>;
  set: (p: Partial<Omit<UiState, "set">>) => void;
}

export const useUi = create<UiState>()((set) => ({
  commandOpen: false,
  integrityOpen: false,
  mobileNav: false,
  createScenario: null,
  lastProjectId: "al-corniche",
  chats: {},
  set: (p) => set(p),
}));
