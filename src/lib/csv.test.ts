import { describe, expect, it } from 'vitest';
import { seedMoves } from '@/domain/seed';
import { csvCell, movesToCsv } from './csv';

describe('csv', () => {
  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('Staff Backend Engineer, Go')).toBe('"Staff Backend Engineer, Go"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell(-6)).toBe('-6');
  });

  it('defuses spreadsheet formulas in text', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
  });

  it('exports one row per move, soonest expiry first', () => {
    const csv = movesToCsv(seedMoves('2026-12-14'), '2026-12-14');
    const lines = csv.trimEnd().split('\r\n');
    expect(lines).toHaveLength(7);
    expect(lines[0]).toMatch(/^Engineer,Role,Office,US visa,US visa expires/);
    expect(lines[1]).toMatch(/^Arjun Venkataraman,/);
    expect(lines.find((l) => l.startsWith('Mateo'))).toContain(',Gap,-6,6');
  });
});
