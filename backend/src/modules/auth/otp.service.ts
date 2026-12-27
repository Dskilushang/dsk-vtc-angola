import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import Redis from 'ioredis';
import { createHmac, randomInt, timingSafeEqual } from 'crypto';
import { requiredEnv } from '../../common/env';
import { SMS_PROVIDER, SmsProvider } from './sms/sms-provider.interface';

// Règles du CCT, Module 1
const CODE_TTL_SEC = 300; // code valable 5 minutes
const MAX_ATTEMPTS = 3; // 3 tentatives par code
const MAX_SENDS_PER_WINDOW = 3; // 3 SMS maximum...
const SEND_WINDOW_SEC = 900; // ...par numéro sur 15 minutes

@Injectable()
export class OtpService {
  constructor(
    @Inject('REDIS_CLIENT') private readonly redis: Redis,
    @Inject(SMS_PROVIDER) private readonly sms: SmsProvider,
  ) {}

  private hashCode(code: string): string {
    // Le code n'est jamais stocké en clair : HMAC-SHA256 avec un poivre secret.
    return createHmac('sha256', requiredEnv('OTP_PEPPER')).update(code).digest('hex');
  }

  // Toutes les clés sont préfixées par tenant_id (CCT §2.2, niveau Redis).
  private keys(tenantId: string, phone: string) {
    return {
      code: `otp:code:${tenantId}:${phone}`,
      tries: `otp:tries:${tenantId}:${phone}`,
      sends: `otp:sends:${tenantId}:${phone}`,
    };
  }

  async send(tenantId: string, phone: string): Promise<void> {
    const k = this.keys(tenantId, phone);

    const sends = await this.redis.incr(k.sends);
    if (sends === 1) {
      await this.redis.expire(k.sends, SEND_WINDOW_SEC);
    }
    if (sends > MAX_SENDS_PER_WINDOW) {
      throw new HttpException(
        'Trop de SMS demandés pour ce numéro. Réessayez dans 15 minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    await this.redis.set(k.code, this.hashCode(code), 'EX', CODE_TTL_SEC);
    await this.redis.del(k.tries);
    await this.sms.send(phone, `Código de verificação: ${code} (válido 5 minutos)`);
  }

  async verify(tenantId: string, phone: string, code: string): Promise<void> {
    const k = this.keys(tenantId, phone);

    const stored = await this.redis.get(k.code);
    if (!stored) {
      throw new UnauthorizedException('Code expiré ou inexistant. Demandez un nouveau code.');
    }

    const tries = await this.redis.incr(k.tries);
    if (tries === 1) {
      await this.redis.expire(k.tries, CODE_TTL_SEC);
    }
    if (tries > MAX_ATTEMPTS) {
      await this.redis.del(k.code);
      throw new HttpException(
        'Trop de tentatives. Demandez un nouveau code.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const a = Buffer.from(stored, 'hex');
    const b = Buffer.from(this.hashCode(code), 'hex');
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedException('Code incorrect.');
    }

    // Code valide : on invalide le code et ses tentatives.
    // Le compteur d'envois n'est PAS remis à zéro : la limite de 3 SMS / 15 min reste stricte.
    await this.redis.del(k.code, k.tries);
  }
}
