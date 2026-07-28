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

  const [matches, connections] = await Promise.all([
    db.match.findMany({
      where: { sourceId: userId, deletedAt: null },
      orderBy: { matchedAt: 'desc' },
      take: 10,
      include: { target: { select: { id: true, name: true, role: true, image: true } } },
    }),
    db.connection.findMany({
      where: {
        OR: [{ requesterId: userId }, { receiverId: userId }],
        status: 'accepted',
        deletedAt: null,
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: {
        requester: { select: { id: true, name: true, role: true } },
        receiver: { select: { id: true, name: true, role: true } },
      },
    }),
  ]);

  const investorMatches = matches.filter((m: typeof matches[0]) => m.target.role === 'investor');
  const supplierShortlist = matches.filter((m: typeof matches[0]) => m.target.role === 'supplier');

  const collabFeed = connections.map((c: typeof connections[0]) => {
    const other = c.requesterId === userId ? c.receiver : c.requester;
    return { id: c.id, type: 'connection', user: other, timestamp: c.createdAt };
  });

  return NextResponse.json({
    fundingStage: null, // extend when Profile has fundingStage field
    investorMatches,
    supplierShortlist,
    collabFeed,
  });
}
