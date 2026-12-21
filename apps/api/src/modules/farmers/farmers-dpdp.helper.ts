import type { Prisma } from '@prisma/client';
import type { ConsentMethod, Language } from '@agahani/shared';
import type { ActivityService } from '../activity/activity.service';

export interface ErasableFarmerTarget {
  id: string;
  code: string;
  consentNoticeVersion: string;
  consentLanguage: Language;
  consentMethod: ConsentMethod;
  withdrawnAt: Date | null;
  deletedAt: Date | null;
}

/**
 * Shared DPDP anonymisation primitive used by both manual DSR erasure and the nightly retention cron
 * so PII scrubbing, status deactivation, and ConsentHistory logging never diverge.
 */
export async function anonymiseFarmerPii(
  tx: Prisma.TransactionClient,
  farmer: ErasableFarmerTarget,
  options: {
    now?: Date;
    reason: string;
    actorId?: string;
    activity?: ActivityService;
  },
): Promise<void> {
  const now = options.now ?? new Date();

  await tx.farmer.update({
    where: { id: farmer.id },
    data: {
      firstName: '[ERASED]',
      lastName: null,
      fatherOrSpouseName: null,
      dateOfBirth: null,
      phone: `ERASED-${farmer.id}`,
      alternatePhone: null,
      email: null,
      photoUrl: null,
      aadhaarLast4: null,
      pmKisanId: null,
      pan: null,
      bankAccountHolder: null,
      bankName: null,
      bankIfsc: null,
      bankAccountEnc: null,
      bankAccountLast4: null,
      upiId: null,
      village: '[ERASED]',
      gramPanchayat: null,
      khasraNumbers: null,
      latitude: null,
      longitude: null,
      notes: null,
      consentGiven: false,
      withdrawnAt: farmer.withdrawnAt ?? now,
      status: 'INACTIVE',
      deletedAt: farmer.deletedAt ?? now,
    },
  });

  await tx.consentHistory.create({
    data: {
      farmerId: farmer.id,
      noticeVersion: farmer.consentNoticeVersion,
      language: farmer.consentLanguage,
      method: farmer.consentMethod,
      action: 'ERASURE_COMPLETED',
      reason: options.reason,
      recordedById: options.actorId,
    },
  });

  if (options.activity) {
    await options.activity.log(
      {
        actorId: options.actorId,
        entity: 'FARMER',
        entityId: farmer.id,
        action: 'ERASED',
        summary: `Anonymised PII for ${farmer.code} (${options.reason})`,
      },
      tx,
    );
  }
}
