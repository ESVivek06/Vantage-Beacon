import { Queue, type ConnectionOptions } from 'bullmq';
import IORedis from 'ioredis';

// QUEUE_REDIS_URL must point to a noeviction Redis instance — BullMQ keys must never be evicted.
// GDPR delayed-job keys carry no TTL; any allkeys-* eviction policy silently drops them (Art. 17 breach).
const queueRedisUrl = process.env.QUEUE_REDIS_URL ?? process.env.REDIS_URL ?? 'redis://localhost:6379';

// bullmq bundles its own ioredis; cast to avoid dual-ioredis type conflicts
export const redisConnection = new IORedis(queueRedisUrl, { maxRetriesPerRequest: null }) as unknown as ConnectionOptions;

export const hardDeleteQueue = new Queue<HardDeleteJobData>('gdpr-hard-delete', {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: 'exponential', delay: 10000 },
    removeOnComplete: 50,
    removeOnFail: 500,
  },
});

export const dataExportQueue = new Queue<DataExportJobData>('gdpr-data-export', {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: 'exponential', delay: 10000 },
    removeOnComplete: 50,
    removeOnFail: 500,
  },
});

export const embeddingQueue = new Queue<EmbeddingJobData>('embedding', {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: 100,
    removeOnFail: 200,
  },
});

export interface HardDeleteJobData {
  gdprRequestId: string;
  userId: string;
  region: string;
}

export interface DataExportJobData {
  gdprRequestId: string;
  userId: string;
  region: string;
  userEmail: string;
}

export interface EmbeddingJobData {
  entityId: string;
  entityType: 'user' | 'project';
  text: string;
}
