import { SmsProvider } from './sms-provider.interface';
import { TestSmsProvider } from './test-sms.provider';

/**
 * Choisit le fournisseur SMS selon SMS_PROVIDER.
 * Les fournisseurs réels (Africa's Talking, agrégateur Unitel/Africell) seront
 * ajoutés ici une fois le contrat obtenu.
 */
export function createSmsProvider(): SmsProvider {
  const kind = process.env.SMS_PROVIDER || 'test';
  if (kind === 'test') {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Le fournisseur SMS de test est interdit en production.');
    }
    return new TestSmsProvider();
  }
  throw new Error(`Fournisseur SMS non configuré : ${kind}`);
}
