import { z } from 'zod';

const bool = (fallback: boolean) =>
  z
    .enum(['true', 'false', '1', '0', ''])
    .optional()
    .transform((v) => (v === undefined || v === '' ? fallback : v === 'true' || v === '1'));

const optional = () =>
  z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined));

export const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().default(4000),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    DIRECT_URL: optional(),
    SUPABASE_URL: optional(),
    SUPABASE_PUBLISHABLE_KEY: optional(),
    SUPABASE_SECRET_KEY: optional(),
    SUPABASE_JWKS_URL: optional(),

    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
    JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
    REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(7),
    OTP_PEPPER: z.string().min(16, 'OTP_PEPPER must be at least 16 characters'),
    OTP_TTL_SECONDS: z.coerce.number().int().positive().default(600),
    OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
    OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().nonnegative().default(60),
    OTP_MAX_PER_HOUR: z.coerce.number().int().positive().default(5),
    /** Development only: comma-separated emails/phones that always get DEV_FIXED_OTP_CODE. Ignored unless NODE_ENV=development. */
    DEV_FIXED_OTP_TARGETS: z.string().default(''),
    DEV_FIXED_OTP_CODE: z
      .string()
      .regex(/^\d{6}$/, 'DEV_FIXED_OTP_CODE must be 6 digits')
      .default('123456'),
    /** Test-only deterministic OTP code for Playwright / automated test runs; rejected in production. */
    OTP_FIXED_CODE: optional(),
    FIELD_ENCRYPTION_KEY: z
      .string()
      .refine(
        (v) => Buffer.from(v, 'base64').length === 32,
        'FIELD_ENCRYPTION_KEY must be 32 bytes, base64-encoded (openssl rand -base64 32)',
      ),
    FIELD_ENCRYPTION_KEY_V2: z
      .string()
      .optional()
      .transform((v) => (v ? v : undefined))
      .refine(
        (v) => v === undefined || Buffer.from(v, 'base64').length === 32,
        'FIELD_ENCRYPTION_KEY_V2 must be 32 bytes, base64-encoded',
      ),

    COOKIE_DOMAIN: optional(),
    COOKIE_SECURE: bool(false),
    CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:3001'),
    TRUST_PROXY_HOPS: z.coerce.number().int().nonnegative().default(1),
    DASHBOARD_URL: z.string().default('http://localhost:3001'),

    SMTP_HOST: optional(),
    SMTP_PORT: z.coerce.number().default(587),
    SMTP_SECURE: bool(false),
    SMTP_USER: optional(),
    SMTP_PASS: optional(),
    MAIL_FROM: z.string().default('Agahani <no-reply@agahani.in>'),

    TWILIO_ACCOUNT_SID: optional(),
    TWILIO_AUTH_TOKEN: optional(),
    TWILIO_VERIFY_SERVICE_SID: optional(),
    TWILIO_MESSAGING_SERVICE_SID: optional(),
    TWILIO_FROM_NUMBER: optional(),
    NOTIFY_FARMERS_SMS: bool(false),

    DATA_GOV_API_KEY: optional(),
    AGMARKNET_RESOURCE_ID: z.string().default('9ef84268-d588-465a-a308-a864a43d0070'),
    PRICE_SYNC_STATES: z.string().default('Bihar,Jharkhand'),

    GOOGLE_SERVICE_ACCOUNT_JSON: optional(),
    LEADS_SHEET_ID: optional(),
    LEADS_SHEET_URL: optional(),
    LEADS_SHEET_TAB: z.string().default('Leads'),
    LEADS_AUTO_SNAPSHOT_XLSX: bool(true),
    MS365_TENANT_ID: optional(),
    MS365_CLIENT_ID: optional(),
    MS365_CLIENT_SECRET: optional(),
    MS365_DRIVE_ID: optional(),
    MS365_ITEM_ID: optional(),
    MS365_TABLE_NAME: z.string().default('AgahaniLeads'),
    MS365_WORKBOOK_WEB_URL: optional(),
    TURNSTILE_SECRET_KEY: optional(),

    ANTHROPIC_API_KEY: optional(),
    WHATSAPP_CLOUD_TOKEN: optional(),
    WHATSAPP_PHONE_NUMBER_ID: optional(),
    WHATSAPP_VERIFY_TOKEN: optional(),
    WHATSAPP_APP_SECRET: optional(),
    GOOGLE_MAPS_SERVER_KEY: optional(),
    GOOGLE_ROUTES_API_KEY: optional(),

    SWAGGER_ENABLED: bool(false),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production') {
      if (!env.COOKIE_SECURE)
        ctx.addIssue({
          code: 'custom',
          path: ['COOKIE_SECURE'],
          message: 'Must be true in production',
        });
      if (env.OTP_FIXED_CODE)
        ctx.addIssue({
          code: 'custom',
          path: ['OTP_FIXED_CODE'],
          message: 'OTP_FIXED_CODE is forbidden in production',
        });
      if (!env.SMTP_HOST && !env.TWILIO_ACCOUNT_SID) {
        ctx.addIssue({
          code: 'custom',
          path: ['SMTP_HOST'],
          message: 'Configure SMTP or Twilio so staff can receive sign-in codes',
        });
      }
    }
  });

export type Env = z.infer<typeof EnvSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const parsed = EnvSchema.safeParse(raw);
  if (!parsed.success) {
    const lines = parsed.error.issues
      .map((i) => `  • ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${lines}`);
  }
  return parsed.data;
}
