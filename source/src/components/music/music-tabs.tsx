"use client";

import type { ReactNode } from "react";
import { SectionTabs } from "@/components/dashboard/section-tabs";
import { useTabs } from "@/components/music/tabs-context";
import { cn } from "@/lib/format";

/**
 * The music page's tabs. It reuses the app's own Liquid Glass tab bar (the one
 * on the home page) and shows one panel at a time. The other panels stay on the
 * page but hidden, so nothing is lost when switching (a playing sound tracker,
 * for example).
 */
export function MusicTabs({
  tabs,
  panels,
  footer,
  hideFooterOn,
}: {
  tabs: readonly { key: string; label: string }[];
  panels: Record<string, ReactNode>;
  /** Shown under the panels, except on the tab named by `hideFooterOn`. */
  footer?: ReactNode;
  hideFooterOn?: string;
}) {
  const { active, setActive } = useTabs();
  return (
    <>
      <SectionTabs
        sections={tabs.map((tab) => ({ ...tab, Icon: null, soon: false }))}
        active={active}
        onSelect={setActive}
        className="w-full [&>button]:flex-1 [&>button]:justify-center max-sm:[&>button]:px-1.5"
      />
      {tabs.map((tab) => (
        <div key={tab.key} role="region" aria-label={tab.label} hidden={tab.key !== active} className={cn("flex min-w-0 flex-col gap-8", tab.key !== tabs[0].key && "pt-4")}>
          {panels[tab.key]}
        </div>
      ))}
      {active !== hideFooterOn && footer}
    </>
  );
}
