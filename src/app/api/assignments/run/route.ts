import { NextResponse } from 'next/server';
import { getDb } from '../../../../lib/db';
import { runAssignment } from '../../../../lib/repo';
import { handle } from '../../../../lib/http';

export const dynamic = 'force-dynamic';
export const POST = handle(async () => NextResponse.json(await runAssignment(await getDb(), new Date().toISOString())));
