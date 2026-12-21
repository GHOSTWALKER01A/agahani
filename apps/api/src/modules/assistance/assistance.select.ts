import type { Prisma } from '@prisma/client';

export const ASSISTANCE_LIST_SELECT = {
  id: true,
  code: true,
  nature: true,
  type: true,
  title: true,
  quantity: true,
  unit: true,
  amountInr: true,
  farmerBenefitInr: true,
  beneficiaryCount: true,
  isRepayable: true,
  amountRepaidInr: true,
  repaymentStatus: true,
  repaymentDueDate: true,
  status: true,
  deliveredOn: true,
  createdAt: true,
  farmer: {
    select: {
      id: true,
      code: true,
      firstName: true,
      lastName: true,
      village: true,
      stateCode: true,
    },
  },
  fpo: { select: { id: true, name: true } },
  request: { select: { id: true, ticketNo: true } },
  resourceType: { select: { id: true, code: true, name: true } },
} satisfies Prisma.AssistanceRecordSelect;
