import { EntitlementService } from './entitlement.service';
import { EntitlementStatus, EntitlementSource } from '@prisma/client';

function svcWith(rows: unknown[]) {
  const prisma = {
    entitlement: {
      findMany: jest.fn().mockResolvedValue(rows),
      create: jest.fn(),
    },
  };
  const audit = { record: jest.fn() };
  const queue = { enqueue: jest.fn() };
  return new EntitlementService(prisma as never, audit as never, queue as never);
}

const now = Date.now();
const hours = (h: number) => new Date(now + h * 3600 * 1000);

describe('EntitlementService.status (ADR 0003 ledger)', () => {
  it('reports active when a current window covers now', async () => {
    const svc = svcWith([
      { status: EntitlementStatus.active, startAt: hours(-1), endAt: hours(23), source: EntitlementSource.signup_verified },
    ]);
    const s = await svc.status('r1');
    expect(s.active).toBe(true);
    expect(s.status).toBe('active');
  });

  it('reports expired when the newest window has passed', async () => {
    const svc = svcWith([
      { status: EntitlementStatus.active, startAt: hours(-48), endAt: hours(-24), source: EntitlementSource.share_challenge },
    ]);
    const s = await svc.status('r1');
    expect(s.active).toBe(false);
    expect(s.status).toBe('expired');
  });

  it('frozen overrides an otherwise-active window', async () => {
    const svc = svcWith([
      { status: EntitlementStatus.frozen, startAt: hours(-1), endAt: hours(23), source: EntitlementSource.admin_grant },
      { status: EntitlementStatus.active, startAt: hours(-1), endAt: hours(23), source: EntitlementSource.signup_verified },
    ]);
    const s = await svc.status('r1');
    expect(s.active).toBe(false);
    expect(s.status).toBe('frozen');
  });

  it('reports none when there is no ledger history', async () => {
    const svc = svcWith([]);
    const s = await svc.status('r1');
    expect(s.status).toBe('none');
  });
});
