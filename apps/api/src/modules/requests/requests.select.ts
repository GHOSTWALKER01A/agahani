import type { Prisma } from '@prisma/client';

export const REQUEST_LIST_SELECT = {
  id: true,
  ticketNo: true,
  kind: true,
  category: true,
  title: true,
  priority: true,
  status: true,
  channel: true,
  quantity: true,
  unit: true,
  estimatedValueInr: true,
  neededBy: true,
  slaDueAt: true,
  resolvedAt: true,
  createdAt: true,
  farmer: {
    select: {
      id: true,
      code: true,
      firstName: true,
      lastName: true,
      village: true,
      district: true,
      stateCode: true,
      phone: true,
    },
  },
  fpo: { select: { id: true, name: true } },
  assignedTo: { select: { id: true, name: true } },
  resourceType: { select: { id: true, code: true, name: true } },
} satisfies Prisma.FarmerRequestSelect;
