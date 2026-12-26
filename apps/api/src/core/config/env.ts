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

const matching = (pattern: RegExp, message: string) =>
  optional().refine((v) => v === undefined || pattern.test(v), message);

/** What a Twilio configuration still lacks, or undefined if it is complete or absent. */
function twilioProblem(env: {
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_AUTH_TOKEN?: string;
  TWILIO_API_KEY_SID?: string;
  TWILIO_API_KEY_SECRET?: string;
  TWILIO_VERIFY_SERVICE_SID?: string;
  TWILIO_MESSAGING_SERVICE_SID?: string;
  TWILIO_FROM_NUMBER?: string;
}): { path: string; message: string } | undefined {
  const sender =
    env.TWILIO_VERIFY_SERVICE_SID ?? env.TWILIO_MESSAGING_SERVICE_SID ?? env.TWILIO_FROM_NUMBER;
  const used =
    env.TWILIO_ACCOUNT_SID ??
    env.TWILIO_AUTH_TOKEN ??
    env.TWILIO_API_KEY_SID ??
    env.TWILIO_API_KEY_SECRET ??
    sender;
  if (!used) return undefined;
  if (!env.TWILIO_ACCOUNT_SID)
    return { path: 'TWILIO_ACCOUNT_SID', message: 'Required by the other TWILIO_ settings' };
  if (Boolean(env.TWILIO_API_KEY_SID) !== Boolean(env.TWILIO_API_KEY_SECRET))
    return {
      path: env.TWILIO_API_KEY_SID ? 'TWILIO_API_KEY_SECRET' : 'TWILIO_API_KEY_SID',
      message: 'Set both TWILIO_API_KEY_SID and TWILIO_API_KEY_SECRET',
    };
  if (!env.TWILIO_API_KEY_SID && !env.TWILIO_AUTH_TOKEN)
    return {
      path: 'TWILIO_API_KEY_SID',
      message: 'Twilio needs an API key and its secret, or TWILIO_AUTH_TOKEN',
    };
  if (!sender)
    return {
      path: 'TWILIO_VERIFY_SERVICE_SID',
      message: 'Twilio needs a Verify service, a messaging service or a sender number',
    };
  return undefined;
}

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
    /** A session ends after this many days without use … */
    REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(7),
    /** … and this many days after the code was entered, however much it is used. */
    SESSION_MAX_DAYS: z.coerce.number().int().positive().default(30),
    OTP_PEPPER: z.string().min(16, 'OTP_PEPPER must be at least 16 characters'),
    OTP_TTL_SECONDS: z.coerce.number().int().positive().default(600),
    OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
    OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().nonnegative().max(3600).default(60),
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
    /**
     * The public website, which hosts the page a farmer or customer opens to answer a call. Browsers
     * give a page the microphone only over https, or on localhost for trying it out on one computer.
     */
    WEB_URL: z.string().default('http://localhost:3000'),

    SMTP_HOST: optional(),
    SMTP_PORT: z.coerce.number().default(587),
    SMTP_SECURE: bool(false),
    SMTP_USER: optional(),
    SMTP_PASS: optional(),
    MAIL_FROM: z.string().default('Agahani <no-reply@agahani.in>'),

    TWILIO_ACCOUNT_SID: matching(/^AC[0-9a-f]{32}$/i, 'Must be "AC" and 32 characters'),
    TWILIO_API_KEY_SID: matching(/^SK[0-9a-f]{32}$/i, 'Must be "SK" and 32 characters'),
    TWILIO_API_KEY_SECRET: optional(),
    /** Used only without an API key. */
    TWILIO_AUTH_TOKEN: optional(),
    TWILIO_VERIFY_SERVICE_SID: matching(/^VA[0-9a-f]{32}$/i, 'Must be "VA" and 32 characters'),
    TWILIO_MESSAGING_SERVICE_SID: matching(/^MG[0-9a-f]{32}$/i, 'Must be "MG" and 32 characters'),
    TWILIO_FROM_NUMBER: matching(
      /^(\+[1-9]\d{7,14}|(?=.*[a-z])[a-z0-9 ]{1,11})$/i,
      'Must be a number such as +14155550100 or a sender name of up to 11 characters',
    ),
    NOTIFY_FARMERS_SMS: bool(false),

    /** Agora project for voice calls from the dashboard. Both or neither. */
    AGORA_APP_ID: matching(/^[0-9a-f]{32}$/i, 'Must be 32 hexadecimal characters'),
    AGORA_APP_CERTIFICATE: matching(/^[0-9a-f]{32}$/i, 'Must be 32 hexadecimal characters'),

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
    const problem = twilioProblem(env);
    if (problem) ctx.addIssue({ code: 'custom', path: [problem.path], message: problem.message });
    if (Boolean(env.AGORA_APP_ID) !== Boolean(env.AGORA_APP_CERTIFICATE))
      ctx.addIssue({
        code: 'custom',
        path: [env.AGORA_APP_ID ? 'AGORA_APP_CERTIFICATE' : 'AGORA_APP_ID'],
        message: 'Set both AGORA_APP_ID and AGORA_APP_CERTIFICATE',
      });
    const callPages =
      env.NODE_ENV === 'production' ? /^https:\/\// : /^(https:\/\/|http:\/\/localhost(:|\/|$))/;
    if (env.AGORA_APP_ID && !callPages.test(env.WEB_URL))
      ctx.addIssue({
        code: 'custom',
        path: ['WEB_URL'],
        message: 'Calls need the https:// address of the website: people answer them there',
      });
    if (env.TWILIO_VERIFY_SERVICE_SID && env.OTP_MAX_ATTEMPTS > 5)
      ctx.addIssue({
        code: 'custom',
        path: ['OTP_MAX_ATTEMPTS'],
        message: 'Twilio Verify allows at most 5 attempts per code',
      });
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
