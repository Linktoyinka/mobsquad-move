import { NextResponse } from 'next/server';
import { getRepository } from '@/server/instance';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const repo = await getRepository();
    return NextResponse.json(
      { status: 'ok', store: repo.kind, time: new Date().toISOString() },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json(
      { status: 'error', store: 'unavailable', time: new Date().toISOString() },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
