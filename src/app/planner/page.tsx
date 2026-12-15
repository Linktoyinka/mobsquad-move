import type { Metadata } from 'next';
import { Providers } from '@/components/Providers';
import { GapPlanner } from '@/components/planner/GapPlanner';
import { addDays, todayIso } from '@/domain/dates';
import { PLAN_MOVE, type PlanInputVars } from '@/graphql/operations';
import { preload } from '@/server/preload';

export const metadata: Metadata = { title: 'Gap planner' };
export const dynamic = 'force-dynamic';

export default async function PlannerPage() {
  const today = todayIso();
  // A starting case worth reading: a visa two months out and a filing three weeks away.
  const defaults: PlanInputVars = {
    usVisaExpiry: addDays(today, 60),
    permitFilingOn: addDays(today, 21),
    office: 'CALGARY',
  };
  const preloaded = await preload(PLAN_MOVE, { input: defaults });
  return (
    <Providers>
      <GapPlanner today={preloaded?.today ?? today} defaults={defaults} preloaded={preloaded} />
    </Providers>
  );
}
