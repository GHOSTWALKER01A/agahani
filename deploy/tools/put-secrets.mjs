// Copies the API's settings from a file on your computer to AWS Parameter Store, encrypted.
//
//   node deploy/tools/put-secrets.mjs deploy/api.env            shows what would change
//   node deploy/tools/put-secrets.mjs deploy/api.env --apply    changes it
//
// Start the file from apps/api/.env.example. Values are never printed. Empty ones are skipped.
// The running site uses the new values after the next release. Needs "pnpm install", Node 22.18 or newer, and
// the AWS CLI, signed in.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

const FOLDER = '/agahani/production/api/';
const REGION = process.env.AWS_REGION || 'ap-south-1';

// deploy/server/compose.yaml sets these itself, so a value here would do nothing. The API checks the first three.
const SET_BY_COMPOSE = {
  NODE_ENV: 'production',
  COOKIE_SECURE: 'true',
  WEB_URL: 'https://set-by-compose.invalid',
  PORT: undefined,
  CORS_ORIGINS: undefined,
  DASHBOARD_URL: undefined,
  TRUST_PROXY_HOPS: undefined,
  SWAGGER_ENABLED: undefined,
  SEED_DEMO_DATA: undefined,
};
const DEVELOPMENT_ONLY = /^(DEV_|OTP_FIXED_CODE$)/;

const REQUIRED = [
  'DATABASE_URL',
  'DIRECT_URL',
  'JWT_ACCESS_SECRET',
  'OTP_PEPPER',
  'FIELD_ENCRYPTION_KEY',
];

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const file = args.find((arg) => !arg.startsWith('--'));
if (!file) fail('Usage: node deploy/tools/put-secrets.mjs <file> [--apply]');

const wanted = new Map();
const problems = [];
for (const [name, value] of Object.entries(parseEnv(readFileSync(file, 'utf8')))) {
  if (!value || name in SET_BY_COMPOSE || DEVELOPMENT_ONLY.test(name)) continue;
  if (!/^[A-Z][A-Z0-9_]*$/.test(name)) problems.push(`${name}: not a valid name`);
  if (/[\r\n]/.test(value)) problems.push(`${name}: must be one line`);
  if (/replace-with|<password>|<project-ref>/.test(value))
    problems.push(`${name}: still has the example text`);
  if (Buffer.byteLength(value) > 4096) problems.push(`${name}: longer than 4 KB`);
  wanted.set(name, value);
}
for (const name of REQUIRED) if (!wanted.has(name)) problems.push(`${name}: missing`);
// The API does not start with settings that its own check refuses, so run that check now.
const { validateEnv } = await import('../../apps/api/src/core/config/env.ts').catch((error) =>
  fail(`Could not load the API's own check. Run "pnpm install" and use Node 22.18 or newer.\n${error.message}`),
);
if (!problems.length)
  try {
    validateEnv({ ...Object.fromEntries(wanted), ...SET_BY_COMPOSE });
  } catch (error) {
    problems.push(...error.message.split('\n').slice(1).map((line) => line.replace(/^[\s•]+/, '')));
  }
if (problems.length) fail(`Nothing was changed. Fix these in ${file}:\n  ${problems.join('\n  ')}`);

const stored = new Map(
  aws('get-parameters-by-path', { Path: FOLDER, WithDecryption: true }).Parameters.map((p) => [
    p.Name.slice(FOLDER.length),
    p.Value,
  ]),
);

let changes = 0;
for (const [name, value] of wanted) {
  if (stored.get(name) === value) continue;
  changes += 1;
  console.log(`${stored.has(name) ? 'change' : 'add   '}  ${name}`);
  if (apply)
    aws('put-parameter', {
      Name: FOLDER + name,
      Value: value,
      Type: 'SecureString',
      Overwrite: true,
    });
}
for (const name of stored.keys())
  if (!wanted.has(name))
    console.log(
      `only in AWS, not touched  ${name}   (aws ssm delete-parameter --name ${FOLDER}${name})`,
    );

if (!changes) console.log('Everything is up to date.');
else if (apply) console.log(`Saved ${changes}. Release again so the site uses them.`);
else console.log(`${changes} to save. Run again with --apply.`);

/** The request goes through a private file, because other programs can see command lines. */
function aws(command, input) {
  const folder = mkdtempSync(join(tmpdir(), 'agahani-'));
  const request = join(folder, 'request.json');
  try {
    writeFileSync(request, JSON.stringify(input), { mode: 0o600 });
    const output = execFileSync(
      'aws',
      [
        'ssm',
        command,
        '--region',
        REGION,
        '--output',
        'json',
        '--cli-input-json',
        `file://${request}`,
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] },
    );
    return output ? JSON.parse(output) : {};
  } catch {
    process.exitCode = 1;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
  return fail(`aws ssm ${command} failed. Are you signed in? Try: aws sts get-caller-identity`);
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
