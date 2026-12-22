
import { NextResponse } from 'next/server';
import crypto from 'crypto';
import mongoose from 'mongoose';

import { connectDB } from '@/lib/db';
import { Payment, Provider } from '@/models';
import { testGuard } from '@/lib/test-auth';
import { seedDatabase } from '@/lib/seed';

export async function POST(req: Request) {
  try {
    const denied = testGuard(req);
    if (denied) return denied;

    await connectDB();
    await seedDatabase();

    const {
      providerId,
      status = 'success',
      duplicate = false,
      invalidSignature = false
    } = await req.json();

    // Support both Provider ObjectId and Provider name
    let provider;

    if (providerId && mongoose.Types.ObjectId.isValid(providerId)
        && String(new mongoose.Types.ObjectId(providerId)) === providerId) {
      provider = await Provider.findById(providerId);
    } else if (providerId) {
      provider = await Provider.findOne({ name: providerId });
    } else {
      provider = await Provider.findOne({ name: 'Provider 1' });
    }

    if (!provider) {
      return NextResponse.json(
        { ok: false, error: 'Provider not found' },
        { status: 404 }
      );
    }

    const payment = await Payment.create({
      provider: provider._id,
      status: 'pending'
    });

    const eventId = `evt_${crypto.randomUUID()}`;

    const body = JSON.stringify({
      eventId,
      paymentId: String(payment._id),
      status
    });

    const signature = crypto
      .createHmac(
        'sha256',
        process.env.PAYMENT_WEBHOOK_SECRET || ''
      )
      .update(body)
      .digest('hex');

    const call = () =>
      fetch(new URL('/api/webhook/payment-success', req.url), {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-payment-signature': invalidSignature
            ? 'bad-signature'
            : signature
        },
        body
      });

    const first = await call();
    const firstData = await first.json();

    let secondData = null;

    if (duplicate) {
      const second = await call();
      secondData = await second.json();
    }

    return NextResponse.json({
      ok: true,
      providerId: String(provider._id),
      paymentId: String(payment._id),
      first: firstData,
      duplicateResult: secondData,
      invalidSignature,
      expectedHttpStatus: invalidSignature ? 401 : 200
    });

  } catch (error) {
    console.error('Payment test error:', error);

    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error
          ? error.message
          : 'Internal server error'
      },
      { status: 500 }
    );
  }
}
