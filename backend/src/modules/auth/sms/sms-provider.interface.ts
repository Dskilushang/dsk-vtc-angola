/** Adaptateur d'envoi de SMS (CCT Module 1 : fournisseur principal + secours). */
export interface SmsProvider {
  send(toE164: string, message: string): Promise<void>;
}

export const SMS_PROVIDER = 'SMS_PROVIDER';
