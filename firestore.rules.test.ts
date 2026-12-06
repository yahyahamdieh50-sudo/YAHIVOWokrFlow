import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesText = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8'));

test('firestore.rules enforces Pillar 0 default-deny catch-all', () => {
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('firestore.rules enforces email_verified check on super admin and writes', () => {
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /yahyahamdieh50@gmail\.com/);
});

test('firestore.rules isolates PII on /users/{userId} and blocks non-admin list', () => {
  assert.match(rulesText, /match \/users\/\{userId\}[\s\S]*?allow list: if isSuperAdmin\(\);/);
});

test('firestore.rules makes auditLogs strictly append-only', () => {
  assert.match(rulesText, /match \/auditLogs\/\{logId\}[\s\S]*?allow update, delete: if false;/);
});

test('firestore.rules prevents campaigns from bypassing human review on create', () => {
  assert.match(rulesText, /incoming\(\)\.status in \['draft', 'ai_generated'\]/);
  assert.match(rulesText, /incoming\(\)\.approvedBy == request\.auth\.uid/);
});

test('firestore.rules covers every collection declared in firebase-blueprint.json', () => {
  const paths = Object.keys(blueprint.firestore);
  assert.ok(paths.length >= 10);
  for (const collectionPath of paths) {
    const leaf = collectionPath.split('/').filter(Boolean).slice(-2).join('/');
    assert.ok(
      rulesText.includes(`match /${leaf}`),
      `Expected firestore.rules to include match block for ${leaf}`
    );
  }
});

test('firestore.rules strictly isolates Career AI profiles and enforces HTTPS + userApproved on applications', () => {
  assert.match(rulesText, /match \/careerProfiles\/\{userId\}[\s\S]*?allow list: if isSuperAdmin\(\);/);
  assert.match(rulesText, /officialApplyUrl\.matches\('\^https:\/\/\.\*\$'\)/);
  assert.match(rulesText, /incoming\(\)\.userApproved == false/);
  assert.match(rulesText, /incoming\(\)\.userApproved == true/);
});

