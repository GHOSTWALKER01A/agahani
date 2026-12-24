import { z } from 'zod';
import { OTP_CHANNELS, ROLES } from '../enums';
import { MOBILE_REGEX, optionalIndianMobile, requiredText, withoutDefaults } from './common';

export function normalizeIdentifier(channel: 'EMAIL' | 'SMS', raw: string): string {
  return channel === 'SMS'
    ? raw.replace(/[\s()-]/g, '').replace(/^(\+91|91|0)(?=[6-9]\d{9}$)/, '')
    : raw.trim().toLowerCase();
}

const identifierIssue = (channel: 'EMAIL' | 'SMS', identifier: string): string | null => {
  if (channel === 'SMS' && !MOBILE_REGEX.test(identifier))
    return 'Enter a 10-digit Indian mobile number';
  if (channel === 'EMAIL' && !z.email().safeParse(identifier).success)
    return 'Enter a valid email address';
  return null;
};

export const RequestOtpSchema = z
  .object({
    channel: z.enum(OTP_CHANNELS),
    identifier: z.string().trim().min(3, 'Required').max(254),
  })
  .transform((d) => ({ ...d, identifier: normalizeIdentifier(d.channel, d.identifier) }))
  .superRefine((d, ctx) => {
    const issue = identifierIssue(d.channel, d.identifier);
    if (issue) ctx.addIssue({ code: 'custom', path: ['identifier'], message: issue });
  });
export type RequestOtpInput = z.input<typeof RequestOtpSchema>;

export const VerifyOtpSchema = z
  .object({
    channel: z.enum(OTP_CHANNELS),
    identifier: z.string().trim().min(3).max(254),
    code: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'Enter the 6-digit code'),
  })
  .transform((d) => ({ ...d, identifier: normalizeIdentifier(d.channel, d.identifier) }));
export type VerifyOtpInput = z.input<typeof VerifyOtpSchema>;

const UserBaseSchema = z.object({
  name: requiredText(120, 2),
  email: z.email('Enter a valid email').transform((v) => v.toLowerCase()),
  phone: optionalIndianMobile(),
  role: z.enum(ROLES),
});

export const CreateUserSchema = UserBaseSchema.extend({
  role: z.enum(ROLES).default('FIELD_OFFICER'),
});
export type CreateUserInput = z.input<typeof CreateUserSchema>;

export const UpdateUserSchema = withoutDefaults(UserBaseSchema).partial().extend({
  isActive: z.boolean().optional(),
});
export type UpdateUserInput = z.input<typeof UpdateUserSchema>;
