// Asks AWS (IAM Access Analyzer, free) to check every permission policy in a folder. Changes nothing.
// Sign in to AWS, then in infra/terraform/global or infra/terraform/production:
//
//   terraform plan -out tfplan
//   terraform show -json tfplan | node ../validate-policies.mjs
//
// A policy that needs a value AWS has not created yet is listed as "after apply". Run it once more then:
//   terraform show -json | node ../validate-policies.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const KINDS = {
  'aws_iam_role.assume_role_policy': ['RESOURCE_POLICY', 'AWS::IAM::AssumeRolePolicyDocument'],
  'aws_iam_role_policy.policy': ['IDENTITY_POLICY'],
  'aws_s3_bucket_policy.policy': ['RESOURCE_POLICY', 'AWS::S3::Bucket'],
};

const document = JSON.parse(readFileSync(0, 'utf8'));
const root = (document.planned_values ?? document.values)?.root_module;
if (!root) throw new Error('Pipe the output of "terraform show -json" into this script.');

const resources = (module) => [
  ...(module.resources ?? []),
  ...(module.child_modules ?? []).flatMap(resources),
];

let checked = 0;
let problems = 0;
for (const resource of resources(root)) {
  for (const [kind, [type, resourceType]] of Object.entries(KINDS)) {
    const [resourceKind, attribute] = kind.split('.');
    if (resource.type !== resourceKind) continue;
    const name = `${resource.address} (${attribute})`;
    const policy = resource.values[attribute];
    if (!policy) {
      console.log(`after apply  ${name}`);
      continue;
    }
    const output = execFileSync(
      'aws',
      [
        ...['accessanalyzer', 'validate-policy', '--output', 'json', '--policy-type', type],
        ...(resourceType ? ['--validate-policy-resource-type', resourceType] : []),
        ...['--policy-document', policy],
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] },
    );
    const findings = JSON.parse(output).findings;
    checked += 1;
    console.log(`${findings.length ? 'LOOK       ' : 'ok         '}  ${name}`);
    for (const finding of findings) {
      if (['ERROR', 'SECURITY_WARNING'].includes(finding.findingType)) problems += 1;
      console.log(`    ${finding.findingType}: ${finding.findingDetails}`);
    }
  }
}
console.log(`${checked} policies checked, ${problems} errors or security warnings.`);
process.exitCode = problems || !checked ? 1 : 0;
