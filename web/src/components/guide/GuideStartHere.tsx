'use client';

/** /guide "Start here": Scout greets and offers the same launcher as the Mission page; the tour card tours this guide. */
import { Chip, HudPanel } from '@/components/ui/fx';
import Scout, { Say } from '@/components/companion/Scout';
import Launcher from '@/components/companion/Launcher';
import { startTour } from '@/components/companion/ScoutDock';

export default function GuideStartHere() {
  return (
    <div data-tour="guide-start" className="mt-6">
      <HudPanel as="div" title="START HERE · WITH SCOUT" status={<Chip tone="lock">≈ 1 MIN</Chip>}>
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <Scout mood="happy" size={80} className="shrink-0" title="Scout, the OptiTrack guide robot" />
          <div className="min-w-0 rounded-xl rounded-tl-sm border border-cyan-300/20 bg-cyan-300/[0.05] px-4 py-3">
            <p className="font-orbitron text-[15px] font-semibold text-star-white">New here? I’m Scout.</p>
            <Say className="mt-1 text-[13px] leading-relaxed text-slate-300"
              text="Tell me what you want to do and I’ll take you straight there, or let me walk you through this guide. “Ask Scout” at the bottom-right brings me back on every page." />
          </div>
        </div>
        <div className="mt-4">
          <Launcher canTour hide={['look']} onPick={it => { if (it.action === 'tour') startTour(); }} />
        </div>
      </HudPanel>
    </div>
  );
}
