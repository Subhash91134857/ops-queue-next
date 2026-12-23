import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export const handle = (fn: (req: Request) => Promise<Response>) => async (req: Request) => {
  try { return await fn(req); }
  catch (e) {
    if (e instanceof ZodError)
      return NextResponse.json({ error: 'Validation failed', details: e.issues.map((i) => ({ field: i.path.join('.'), message: i.message })) }, { status: 400 });
    if (e instanceof SyntaxError) return NextResponse.json({ error: 'Malformed JSON body' }, { status: 400 });
    console.error(e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
};
