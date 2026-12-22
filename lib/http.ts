import { NextResponse } from 'next/server';
export function errorResponse(error: unknown, status=400) { const message = error instanceof Error ? error.message : 'Unexpected server error'; return NextResponse.json({ok:false,error:message},{status}); }
export function monthKey(date=new Date()) { return `${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,'0')}`; }
export function requireTestSecret(request: Request) { const secret=process.env.TEST_TOOLS_SECRET; return !!secret && request.headers.get('x-test-secret')===secret; }
