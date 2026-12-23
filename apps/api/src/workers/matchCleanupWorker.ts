import { Worker, Queue, Job } from 'bullmq';
import { getClient, Region, getClientForRegion } from '@vb/database';
import { redisConnection } from './queues';

const WEAK_SCORE_THRESHOLD = 0.40;
const RETENTION_DAYS = 90;

export interface MatchCleanupJobData {
  region?: string;
}

export const matchCleanupQueue = new Queue<MatchCleanupJobData>('match-cleanup', {
  connection: redisConnection,
  defaultJobOptions: {
    removeOnComplete: 10,
    removeOnFail: 50,
  },
});

export const matchCleanupWorker = new Worker<MatchCleanupJobData>(
  'match-cleanup',
  async (job: Job<MatchCleanupJobData>) => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - RETENTION_DAYS);

    const db = job.data.region
      ? getClientForRegion(job.data.region as Region)
      : getClient();

    const result = await db.match.deleteMany({
      where: {
        matchedAt: { lt: cutoff },
        score: { lt: WEAK_SCORE_THRESHOLD },
        deletedAt: null,
      },
    });

    console.log(
      `[match-cleanup] Deleted ${result.count} stale weak-band matches` +
      ` older than ${RETENTION_DAYS} days (region: ${job.data.region ?? 'default'})`,
    );
    return { deleted: result.count };
  },
  { connection: redisConnection, concurrency: 1 },
);

matchCleanupWorker.on('failed', (job, err) => {
  console.error(`[match-cleanup] Job ${job?.id} failed:`, err);
});

// Schedule daily cleanup at 02:00 UTC — idempotent (BullMQ deduplicates by jobId).
matchCleanupQueue.add(
  'daily',
  {},
  {
    repeat: { pattern: '0 2 * * *' },
    jobId: 'match-cleanup-daily',
  },
).catch((err) => console.error('[match-cleanup] Failed to register daily schedule:', err));
