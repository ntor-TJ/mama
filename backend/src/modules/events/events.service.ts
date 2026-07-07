import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { QueueService, Topic } from '../../infra/queue/queue.service';
import { ConsentService } from '../consent/consent.service';
import { ConfigStoreService } from '../config-store/config-store.service';
import { BatchEventDto, EventsBatchDto } from './dto';

/**
 * Offline event sync (Sprint 4, DC-001/007). Each event carries a stable
 * event_id + idempotency_key generated on-device; re-uploads are deduped.
 * Restricted event types are gated by consent scope (and feature flags for
 * optional-signal types); rejected events go to the dead-letter table.
 */
@Injectable()
export class EventsService {
  /** Maps event types to the consent category they require (if any). */
  private static readonly SCOPE_BY_EVENT: Record<string, string> = {
    location_ping: 'coarse_location',
    ride_completed_manual: 'ride_activity',
    ride_started: 'ride_activity',
    earnings_submitted: 'earnings',
    referral_link_shared: 'referral_activity',
    notification_ride_signal: 'notifications_optional',
  };

  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService,
    private readonly consent: ConsentService,
    private readonly configStore: ConfigStoreService,
  ) {}

  async ingestBatch(riderId: string, dto: EventsBatchDto) {
    const cfg = await this.configStore.get();
    const results: { eventId: string; status: 'accepted' | 'duplicate' | 'rejected'; reason?: string }[] = [];

    for (const ev of dto.events) {
      const outcome = await this.ingestOne(riderId, dto.deviceId, ev, cfg.flags);
      results.push(outcome);
    }

    const accepted = results.filter((r) => r.status === 'accepted').length;
    return {
      received: dto.events.length,
      accepted,
      duplicates: results.filter((r) => r.status === 'duplicate').length,
      rejected: results.filter((r) => r.status === 'rejected').length,
      results,
    };
  }

  private async ingestOne(
    riderId: string,
    deviceId: string,
    ev: BatchEventDto,
    flags: { notificationParserEnabled: boolean },
  ) {
    // Optional-signal gate: notification events only when the flag is ON.
    if (ev.eventType === 'notification_ride_signal' && !flags.notificationParserEnabled) {
      await this.deadLetter(riderId, ev, 'notification_parser_disabled');
      return { eventId: ev.eventId, status: 'rejected' as const, reason: 'feature_disabled' };
    }

    // Consent gate for restricted types.
    const requiredScope = EventsService.SCOPE_BY_EVENT[ev.eventType];
    if (requiredScope && !(await this.consent.hasScope(riderId, requiredScope))) {
      await this.deadLetter(riderId, ev, `consent_missing:${requiredScope}`);
      return { eventId: ev.eventId, status: 'rejected' as const, reason: 'consent_required' };
    }

    // Idempotent insert keyed by client idempotency key.
    const existing = await this.prisma.riderEvent.findUnique({
      where: { idempotencyKey: ev.idempotencyKey },
    });
    if (existing) return { eventId: ev.eventId, status: 'duplicate' as const };

    try {
      await this.prisma.riderEvent.create({
        data: {
          id: ev.eventId,
          riderId,
          eventType: ev.eventType,
          eventTime: new Date(ev.occurredAt),
          sessionId: ev.sessionId ?? null,
          deviceId,
          appVersion: ev.appVersion ?? null,
          platformContext: ev.platformContext ?? null,
          metadataJson: (ev.metadata ?? {}) as Prisma.InputJsonValue,
          idempotencyKey: ev.idempotencyKey,
        },
      });
      this.queue.enqueue(Topic.EVENT_INGESTED, { riderId, eventType: ev.eventType });
      return { eventId: ev.eventId, status: 'accepted' as const };
    } catch (err) {
      // Unique-violation race → treat as duplicate; otherwise dead-letter.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return { eventId: ev.eventId, status: 'duplicate' as const };
      }
      await this.deadLetter(riderId, ev, `error:${(err as Error).message}`);
      return { eventId: ev.eventId, status: 'rejected' as const, reason: 'ingest_error' };
    }
  }

  private async deadLetter(riderId: string, ev: BatchEventDto, reason: string) {
    await this.prisma.eventDeadLetter.create({
      data: { riderId, rawJson: ev as unknown as Prisma.InputJsonValue, reason },
    });
  }
}
