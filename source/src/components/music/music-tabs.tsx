"use client";

import { Carrot, LayoutGrid, ListMusic } from "lucide-react";
import type { ComponentType } from "react";
import { tr, useLang } from "@/lib/i18n";
import type { MessageId } from "@/lib/messages-en";

import type { ReactNode } from "react";
import { SectionTabs } from "@/components/dashboard/section-tabs";
import { useTabs } from "@/components/music/tabs-context";
import { cn } from "@/lib/format";

/**
 * The music page's tab panels: one shows at a time (the tab bar is MusicTabBar, in the top bar). The other panels stay on the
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
  useLang();
  const { active } = useTabs();
  return (
    <>
      {tabs.map((tab) => (
        <div key={tab.key} role="region" aria-label={tr(tab.label as MessageId)} hidden={tab.key !== active} className={cn("flex min-w-0 flex-col gap-8", tab.key !== tabs[0].key && "pt-4")}>
          {panels[tab.key]}
        </div>
      ))}
      {active !== hideFooterOn && footer}
    </>
  );
}

/** One icon per tab: a music list for the Live Playlist, a carrot for Resources, four tiles for More. */
const TAB_ICONS: Record<string, ComponentType<{ className?: string }>> = { request: ListMusic, resources: Carrot, more: LayoutGrid };

/** The 3 music tabs. */
export const MUSIC_TABS = [
  { key: "request", label: "tab.live" },
  { key: "resources", label: "tab.resources" },
  { key: "more", label: "tab.more" },
] as const;

/** The tab bar itself, the same as the one on kinsppl.com. It sits in the bottom bar, under the search bar (like Apple Music's tab bar under its player). */
export function MusicTabBar({ tabs }: { tabs: readonly { key: string; label: string }[] }) {
  useLang();
  const { active, setActive } = useTabs();
  return (
    <SectionTabs
      sections={tabs.map((tab) => ({ ...tab, label: tr(tab.label as MessageId), Icon: TAB_ICONS[tab.key] ?? null, soon: false }))}
      iconOnly
      active={active}
      onSelect={setActive}
      className="pointer-events-auto mx-auto [&_svg]:text-logo max-sm:mx-0 max-sm:w-full max-sm:no-scrollbar max-sm:overflow-x-auto max-sm:overscroll-x-contain max-sm:[&>*]:flex-auto max-sm:[&>*]:justify-center max-sm:[&>*]:h-[38px] max-sm:[&>*]:px-2.5 max-sm:[&>*]:gap-1 max-sm:[&>*]:text-[12.5px] land:mx-0 land:w-full land:p-1 land:[&>.liquid-glass]:top-1 land:[&>.liquid-glass]:bottom-1 land:[&>*]:flex-auto land:[&>*]:justify-center land:[&>*]:h-10 land:[&>*]:gap-1 land:[&>*]:px-2 land:[&>*]:text-[15px]"
    />
  );
}
