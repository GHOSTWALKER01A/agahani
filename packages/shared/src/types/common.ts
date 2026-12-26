import type { ImportEntityType, OtpChannel, Role } from '../enums';

export type Serialized<T> = T extends Date
  ? string
  : T extends (infer U)[]
    ? Serialized<U>[]
    : T extends object
      ? { [K in keyof T]: Serialized<T[K]> }
      : T;

export interface Ref {
  id: string;
  name: string;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
}

/** One device a person is signed in on. */
export interface DeviceSession {
  id: string;
  current: boolean;
  userAgent: string | null;
  ip: string | null;
  signedInAt: string;
  lastActiveAt: string;
}

export interface AuthOptions {
  channels: OtpChannel[];
}

export interface UserSummary extends SessionUser {
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface BulkImportRowPreview {
  rowNumber: number;
  status: 'READY' | 'DUPLICATE' | 'INVALID';
  summary: string;
  reason?: string;
  consentPending?: boolean;
}

export interface BulkImportPreviewResult {
  entity: ImportEntityType;
  fileName: string;
  totalRows: number;
  readyCount: number;
  duplicateCount: number;
  invalidCount: number;
  rows: BulkImportRowPreview[];
}

export interface BulkImportCommitResult {
  entity: ImportEntityType;
  importedCount: number;
  skippedCount: number;
  importLogId: string;
}
