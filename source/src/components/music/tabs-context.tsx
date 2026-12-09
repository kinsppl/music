"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

type TabsState = { active: string; setActive: (key: string) => void };

const TabsContext = createContext<TabsState | null>(null);

/** Holds which music tab is showing, so things outside the tab bar (like the banner at the top of the page) can switch it. */
export function TabsProvider({ initial, children }: { initial: string; children: ReactNode }) {
  const [active, setActive] = useState(initial);
  return <TabsContext.Provider value={{ active, setActive }}>{children}</TabsContext.Provider>;
}

export function useTabs() {
  const state = useContext(TabsContext);
  if (!state) throw new Error("useTabs must be used inside <TabsProvider>");
  return state;
}
