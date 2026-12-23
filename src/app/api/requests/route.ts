import { NextResponse } from 'next/server';
import { getDb } from '../../../lib/db';
import { createRequest, listRequests } from '../../../lib/repo';
import { createRequestSchema, listFilterSchema } from '../../../lib/validation';
import { handle } from '../../../lib/http';

export const dynamic = 'force-dynamic';

export const GET = handle(async (req) => {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const filters = listFilterSchema.parse(params);
  return NextResponse.json(await listRequests(await getDb(), filters));
});

export const POST = handle(async (req) => {
  const input = createRequestSchema.parse(await req.json());
  return NextResponse.json(await createRequest(await getDb(), input, new Date().toISOString()), { status: 201 });
});
