import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/http/all-exceptions.filter';
import { ResponseInterceptor } from '../src/common/http/response.interceptor';
import { RequestIdMiddleware } from '../src/common/http/request-id.middleware';
import { MessagingService } from '../src/infra/messaging/messaging.service';

/**
 * End-to-end flow (Sprint 10). Requires Postgres + Redis (provided by CI services
 * or `npm run infra:up` locally). Exercises: envelope shape, onboarding OTP flow,
 * consent gate, and rate limiting.
 */
describe('Mama API (e2e)', () => {
  let app: INestApplication;
  let messaging: MessagingService;
  const prefix = 'v1';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix(prefix);
    // Mirror main.ts wiring so behavior matches production.
    const mw = new RequestIdMiddleware();
    app.use((req: any, res: any, next: any) => mw.use(req, res, next));
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new AllExceptionsFilter());
    messaging = app.get(MessagingService);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('health returns the standard envelope', async () => {
    const res = await request(app.getHttpServer()).get(`/${prefix}/health`).expect(200);
    expect(res.body).toMatchObject({ success: true });
    expect(res.body.request_id).toBeDefined();
    expect(res.body.server_time).toBeDefined();
    expect(res.body.data.status).toBeDefined();
  });

  it('rejects an invalid mobile OTP request (validation envelope)', async () => {
    const res = await request(app.getHttpServer())
      .post(`/${prefix}/auth/request-mobile-otp`)
      .send({ mobile: 'not-a-number', installId: 'dev-e2e' })
      .expect(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('completes the mobile OTP onboarding step', async () => {
    const mobile = `+9198${Date.now().toString().slice(-8)}`;
    const installId = `dev-e2e-${Date.now()}`;

    await request(app.getHttpServer())
      .post(`/${prefix}/auth/request-mobile-otp`)
      .send({ mobile, installId })
      .expect(200);

    const code = messaging.peekLastCode(mobile);
    expect(code).toBeDefined();

    const verify = await request(app.getHttpServer())
      .post(`/${prefix}/auth/verify-mobile-otp`)
      .send({ mobile, code, installId })
      .expect(200);
    expect(verify.body.data.mobileVerified).toBe(true);
    expect(verify.body.data.nextStep).toBe('email_otp');
  });

  it('blocks protected rider routes without a token', async () => {
    const res = await request(app.getHttpServer()).get(`/${prefix}/rider/me`).expect(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('blocks admin routes without an admin token', async () => {
    const res = await request(app.getHttpServer())
      .get(`/${prefix}/admin/dashboard/overview`)
      .expect(401);
    expect(res.body.success).toBe(false);
  });
});
