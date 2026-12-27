import { Logger } from '@nestjs/common';
import { SmsProvider } from './sms-provider.interface';

/**
 * Fournisseur de test : n'envoie aucun SMS, écrit le message dans les logs.
 * Interdit en production (vérifié dans sms-provider.factory.ts).
 */
export class TestSmsProvider implements SmsProvider {
  private readonly logger = new Logger('TestSmsProvider');

  async send(toE164: string, message: string): Promise<void> {
    this.logger.warn(`[SMS TEST] vers ${toE164} : ${message}`);
  }
}
