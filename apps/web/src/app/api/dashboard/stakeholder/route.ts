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

  const [profileCount, matchCount, connectionCount] = await Promise.all([
    db.profile.count(),
    db.match.count({ where: { OR: [{ sourceId: userId }, { targetId: userId }], deletedAt: null } }),
    db.connection.count({
      where: { OR: [{ requesterId: userId }, { receiverId: userId }], status: 'accepted', deletedAt: null },
    }),
  ]);

  const stats = [
    { label: 'Platform members', value: profileCount },
    { label: 'Your matches', value: matchCount },
    { label: 'Connections', value: connectionCount },
  ];

  // Entities: the stakeholder's own connections as people entries (read-only view)
  const connections = await db.connection.findMany({
    where: {
      OR: [{ requesterId: userId }, { receiverId: userId }],
      status: 'accepted',
      deletedAt: null,
    },
    include: {
      requester: { select: { id: true, name: true, role: true, updatedAt: true } },
      receiver: { select: { id: true, name: true, role: true, updatedAt: true } },
    },
    take: 50,
    orderBy: { createdAt: 'desc' },
  });

  const COMPANY_ROLES = new Set(['founder', 'investor', 'supplier']);

  const entities = connections.map((c: typeof connections[0]) => {
    const other = c.requesterId === userId ? c.receiver : c.requester;
    const role = other.role ?? '';
    return {
      id: other.id,
      name: other.name ?? 'Unknown',
      type: (COMPANY_ROLES.has(role) ? 'company' : 'person') as 'company' | 'person' | 'project',
      status: role,
      updatedAt: other.updatedAt?.toISOString(),
    };
  });

  return NextResponse.json({ stats, entities });
}
