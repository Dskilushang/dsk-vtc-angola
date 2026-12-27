import { HttpException, UnauthorizedException } from '@nestjs/common';
import { OtpService } from './otp.service';

// Faux Redis en mémoire : seules les opérations utilisées par OtpService.
function fakeRedis() {
  const store = new Map<string, string>();
  return {
    store,
    incr: async (k: string) => {
      const v = Number(store.get(k) ?? 0) + 1;
      store.set(k, String(v));
      return v;
    },
    expire: async () => 1,
    set: async (k: string, v: string) => {
      store.set(k, v);
      return 'OK';
    },
    get: async (k: string) => store.get(k) ?? null,
    del: async (...keys: string[]) => {
      keys.forEach((k) => store.delete(k));
      return keys.length;
    },
  };
}

const TENANT = '11111111-1111-4111-8111-111111111111';
const PHONE = '+244912345678';

describe('OtpService (CCT Module 1)', () => {
  let sent: string[];
  let redis: ReturnType<typeof fakeRedis>;
  let otp: OtpService;

  const lastCode = () => sent[sent.length - 1].match(/\d{6}/)![0];
  const expectStatus = async (p: Promise<unknown>, status: number) => {
    await expect(p).rejects.toBeInstanceOf(HttpException);
    await p.catch((e: HttpException) => expect(e.getStatus()).toBe(status));
  };

  beforeAll(() => {
    process.env.OTP_PEPPER = 'pepper_de_test_123456789';
  });

  beforeEach(() => {
    sent = [];
    redis = fakeRedis();
    otp = new OtpService(redis as any, { send: async (_to, msg) => void sent.push(msg) });
  });

  it('envoie un code à 6 chiffres et ne le stocke pas en clair', async () => {
    await otp.send(TENANT, PHONE);
    const code = lastCode();
    expect(code).toMatch(/^\d{6}$/);
    const stored = redis.store.get(`otp:code:${TENANT}:${PHONE}`)!;
    expect(stored).toBeDefined();
    expect(stored).not.toContain(code);
  });

  it('refuse un mauvais code (401)', async () => {
    await otp.send(TENANT, PHONE);
    const wrong = lastCode() === '000000' ? '111111' : '000000';
    await expectStatus(otp.verify(TENANT, PHONE, wrong), 401);
  });

  it('accepte le bon code une seule fois', async () => {
    await otp.send(TENANT, PHONE);
    const code = lastCode();
    await expect(otp.verify(TENANT, PHONE, code)).resolves.toBeUndefined();
    await expect(otp.verify(TENANT, PHONE, code)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('bloque après 3 mauvaises tentatives, même avec le bon code ensuite', async () => {
    await otp.send(TENANT, PHONE);
    const code = lastCode();
    const wrong = code === '000000' ? '999999' : '000000';
    await expectStatus(otp.verify(TENANT, PHONE, wrong), 401);
    await expectStatus(otp.verify(TENANT, PHONE, wrong), 401);
    await expectStatus(otp.verify(TENANT, PHONE, wrong), 401);
    await expectStatus(otp.verify(TENANT, PHONE, wrong), 429);
    await expectStatus(otp.verify(TENANT, PHONE, code), 401);
  });

  it('limite à 3 SMS sur 15 minutes, même après une connexion réussie', async () => {
    await otp.send(TENANT, PHONE);
    await otp.verify(TENANT, PHONE, lastCode());
    await otp.send(TENANT, PHONE);
    await otp.send(TENANT, PHONE);
    await expectStatus(otp.send(TENANT, PHONE), 429);
  });

  it('préfixe toutes les clés Redis par tenant_id', async () => {
    await otp.send(TENANT, PHONE);
    expect([...redis.store.keys()].every((k) => k.includes(TENANT))).toBe(true);
  });
});
