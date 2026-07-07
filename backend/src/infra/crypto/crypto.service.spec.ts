import { ConfigService } from '@nestjs/config';
import { CryptoService } from './crypto.service';

function makeService(): CryptoService {
  const config = {
    get: (key: string) => {
      if (key === 'crypto.encryptionKey')
        return Buffer.from('0123456789abcdef0123456789abcdef').toString('base64');
      if (key === 'crypto.hashPepper') return 'test_pepper';
      return undefined;
    },
  } as unknown as ConfigService;
  return new CryptoService(config);
}

describe('CryptoService (PII, ADR 0004)', () => {
  const svc = makeService();

  it('encrypt→decrypt round-trips', () => {
    const plain = '+919876543210';
    const enc = svc.encrypt(plain);
    expect(enc).not.toContain(plain);
    expect(svc.decrypt(enc)).toBe(plain);
  });

  it('hash is deterministic and case/space-insensitive for lookup', () => {
    expect(svc.hash(' User@Example.com ')).toBe(svc.hash('user@example.com'));
  });

  it('secret hashing verifies correctly and rejects wrong secret', () => {
    const stored = svc.hashSecret('123456');
    expect(svc.verifySecret('123456', stored)).toBe(true);
    expect(svc.verifySecret('654321', stored)).toBe(false);
  });

  it('two encryptions of the same value differ (random IV)', () => {
    expect(svc.encrypt('abc')).not.toBe(svc.encrypt('abc'));
  });
});
