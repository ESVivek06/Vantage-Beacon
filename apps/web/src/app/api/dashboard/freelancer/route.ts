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

  const [matches, pendingConnections, profile, user] = await Promise.all([
    db.match.findMany({
      where: { sourceId: userId, deletedAt: null },
      orderBy: { matchedAt: 'desc' },
      take: 10,
      include: { target: { select: { id: true, name: true, role: true, image: true } } },
    }),
    db.connection.findMany({
      where: { receiverId: userId, status: 'pending', deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: { requester: { select: { id: true, name: true, role: true, image: true } } },
    }),
    db.profile.findUnique({ where: { userId }, select: { bio: true, skills: true, tags: true } }),
    db.user.findUnique({ where: { id: userId }, select: { name: true, image: true } }),
  ]);

  // Profile completion: name, image, bio, skills (non-empty), tags (non-empty)
  const completionFields = [
    !!user?.name,
    !!user?.image,
    !!profile?.bio,
    Array.isArray(profile?.skills) && profile.skills.length > 0,
    Array.isArray(profile?.tags) && profile.tags.length > 0,
  ];
  const profileCompletion = Math.round((completionFields.filter(Boolean).length / completionFields.length) * 100);

  return NextResponse.json({
    profileCompletion,
    matches,
    collaborationInvites: pendingConnections,
  });
}
