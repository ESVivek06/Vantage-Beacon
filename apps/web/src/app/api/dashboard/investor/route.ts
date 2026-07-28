export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getClient } from '@vb/database';

export async function GET(): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = getClient();
  const userId = session.user.id;

  const [pipeline, portfolio] = await Promise.all([
    db.match.findMany({
      where: { sourceId: userId, deletedAt: null },
      orderBy: { matchedAt: 'desc' },
      take: 20,
      include: { target: { select: { id: true, name: true, role: true, image: true } } },
    }),
    db.connection.findMany({
      where: {
        OR: [{ requesterId: userId }, { receiverId: userId }],
        status: 'accepted',
        deletedAt: null,
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: {
        requester: { select: { id: true, name: true, role: true } },
        receiver: { select: { id: true, name: true, role: true } },
      },
    }),
  ]);

  const portfolioCompanies = portfolio.map((c: typeof portfolio[0]) => {
    const other = c.requesterId === userId ? c.receiver : c.requester;
    return { id: c.id, name: other.name ?? 'Unknown', role: other.role, connectedAt: c.createdAt };
  });

  return NextResponse.json({ pipeline, portfolio: portfolioCompanies });
}
