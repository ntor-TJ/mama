import { Injectable, Logger } from '@nestjs/common';

export type JobHandler = (payload: unknown) => Promise<void> | void;

/**
 * Broker-agnostic async queue abstraction (ADR 0001). MVP uses an in-process
 * async dispatcher so rider APIs stay fast while enrichment / fraud checks /
 * rollups run out of band. Swapping to SQS/RabbitMQ/Kafka is a driver change:
 * keep the enqueue/subscribe surface stable.
 */
@Injectable()
export class QueueService {
  private readonly logger = new Logger(QueueService.name);
  private readonly handlers = new Map<string, JobHandler[]>();

  subscribe(topic: string, handler: JobHandler): void {
    const list = this.handlers.get(topic) ?? [];
    list.push(handler);
    this.handlers.set(topic, list);
  }

  /**
   * Fire-and-forget enqueue. In MVP we run handlers on the next tick so the
   * caller's request returns immediately; failures are logged, not thrown.
   */
  enqueue(topic: string, payload: unknown): void {
    const handlers = this.handlers.get(topic) ?? [];
    for (const h of handlers) {
      setImmediate(async () => {
        try {
          await h(payload);
        } catch (err) {
          this.logger.error(
            `Job "${topic}" failed: ${(err as Error).message}`,
          );
        }
      });
    }
  }
}

/** Well-known async topics. */
export const Topic = {
  EVENT_INGESTED: 'event.ingested',
  RIDE_COMPLETED: 'ride.completed',
  EARNINGS_SUBMITTED: 'earnings.submitted',
  SHARE_INTENT: 'share.intent',
  REFERRAL_ACTIVATED: 'referral.activated',
  ENTITLEMENT_CHANGED: 'entitlement.changed',
  FRAUD_CHECK: 'fraud.check',
  ANALYTICS_ROLLUP: 'analytics.rollup',
} as const;
