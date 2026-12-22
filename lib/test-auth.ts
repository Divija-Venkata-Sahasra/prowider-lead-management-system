import { NextResponse } from 'next/server'; import { requireTestSecret } from '@/lib/http';
export function testGuard(req:Request){if(!requireTestSecret(req))return NextResponse.json({ok:false,error:'Testing tools are protected. Provide the test access key.'},{status:403});return null;}
