import { NextResponse } from 'next/server';
import { getDb } from '../../../lib/db';
import { agentsWithUsage } from '../../../lib/repo';
import { handle } from '../../../lib/http';

export const dynamic = 'force-dynamic';
export const GET = handle(async () => NextResponse.json(await agentsWithUsage(await getDb())));
