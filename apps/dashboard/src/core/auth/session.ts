'use client';

import { api } from '../api/client';
import { canWrite, isAdmin, useSession } from '../api/queries';

export { canWrite, isAdmin, useSession };

export async function logoutSession(): Promise<void> {
  await api.post('/auth/logout').catch(() => undefined);
}
