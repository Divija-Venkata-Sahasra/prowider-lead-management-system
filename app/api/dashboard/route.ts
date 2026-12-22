
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { seedDatabase } from '@/lib/seed';
import { Provider, Assignment, Lead } from '@/models';
import { monthKey } from '@/lib/http';

export async function GET(req: Request) {
  try {
    await connectDB();
    await seedDatabase();

    const url = new URL(req.url);
    const q = url.searchParams.get('q') || '';
    const service = url.searchParams.get('service') || 'all';
    const page = Math.max(
      1,
      Number(url.searchParams.get('page') || 1)
    );

    const limit = 5;
    const month = monthKey();

    const providers = await Provider.find()
      .sort({ name: 1 })
      .lean();

    const output = [];

    for (const p of providers) {
      let rows: any[] = await Assignment.find({
        provider: p._id
      })
        .populate('lead')
        .sort({ createdAt: -1 })
        .lean();

      rows = rows.filter((a: any) =>
        a.lead &&
        (!q ||
          [
            a.lead.customerName,
            a.lead.mobile,
            a.lead.city,
            a.lead.description
          ].some((v: string) =>
            String(v).toLowerCase().includes(q.toLowerCase())
          )) &&
        (service === 'all' || a.lead.service === service)
      );

      const total = rows.length;
      const selected = rows.slice(
        (page - 1) * limit,
        page * limit
      );

      output.push({
        id: String(p._id),
        name: p.name,
        services: p.services,
        active: p.active,
        monthlyQuota: p.monthlyQuota,

        totalLeadsReceived:
          p.quotaMonth === month
            ? p.leadsReceivedThisMonth
            : 0,

        remainingQuota: Math.max(
          0,
          p.monthlyQuota -
          (p.quotaMonth === month
            ? p.leadsReceivedThisMonth
            : 0)
        ),

        leads: selected.map((a: any) => ({
          id: String(a._id),
          customerName: a.lead.customerName,
          mobile: a.lead.mobile,
          city: a.lead.city,
          service: a.lead.service,
          description: a.lead.description,
          dateReceived: a.receivedAt
        })),

        totalMatchingLeads: total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        page
      });
    }

    const pending = await Lead.find({
      allocationStatus: 'pending'
    })
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({
      providers: output,
      pendingAllocations: pending.map((l: any) => ({
        id: String(l._id),
        customerName: l.customerName,
        service: l.service,
        reason: l.allocationReason
      }))
    });

  } catch (error) {
    console.error('Dashboard API error:', error);

    return NextResponse.json(
      { error: 'Failed to load dashboard data' },
      { status: 500 }
    );
  }
}
