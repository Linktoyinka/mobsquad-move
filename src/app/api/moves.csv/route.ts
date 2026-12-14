import { todayIso } from '@/domain/dates';
import { SAMPLE_CLIENT } from '@/domain/seed';
import { movesToCsv } from '@/lib/csv';
import { getRepository } from '@/server/instance';

export const dynamic = 'force-dynamic';

/** The Moves board as a spreadsheet, for people who live in Excel. */
export async function GET() {
  const today = todayIso();
  const repo = await getRepository();
  const csv = movesToCsv(await repo.list(SAMPLE_CLIENT), today);
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="harbourline-moves-${today}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
