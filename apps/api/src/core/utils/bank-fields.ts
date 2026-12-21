import type { CryptoService } from '../security/crypto.service';

export interface EncryptedBankFields {
  bankAccountEnc?: string;
  bankAccountLast4?: string;
}

/**
 * Encrypts a farmer or FPO bank account number using the active keyring version
 * and retains only the masked last 4 digits for UI display.
 */
export function buildEncryptedBankFields(
  crypto: CryptoService,
  accountNumber?: string | null,
): EncryptedBankFields {
  if (!accountNumber) return {};
  return {
    bankAccountEnc: crypto.encrypt(accountNumber),
    bankAccountLast4: accountNumber.slice(-4),
  };
}
