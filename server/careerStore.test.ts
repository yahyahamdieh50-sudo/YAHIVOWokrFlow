import test from 'node:test';
import assert from 'node:assert/strict';
import {
  approveAndDispatchCareerApplication,
  getCareerState,
  getRawEncryptedCareerRecord,
  prepareOrUpdateApplication,
  resetCareerStoreForTests,
  runCareerAutopilotPipeline,
  updateCareerApplicationStatus,
  updateCareerProfile,
  updateCareerSubscription,
} from './careerStore.ts';
import { resetMemoryStoreForTests } from './orchestratorStore.ts';

test('Career profile CV and PII are encrypted at rest with AES-256-GCM', () => {
  resetCareerStoreForTests();
  const wsId = 'ws-career-enc-test';
  updateCareerProfile(wsId, {
    fullName: 'Layla Al-Hashimi',
    email: 'layla.secret@example.com',
    baseCvText: 'CONFIDENTIAL_CV_CONTENT_12345 ASHRAE Chiller Specialist',
  });

  const rawRecord = getRawEncryptedCareerRecord(wsId);
  assert.ok(rawRecord.encryptedProfilePayload.includes(':'));
  assert.equal(rawRecord.encryptedProfilePayload.includes('CONFIDENTIAL_CV_CONTENT_12345'), false);
  assert.equal(rawRecord.encryptedProfilePayload.includes('layla.secret@example.com'), false);

  const decrypted = getCareerState(wsId);
  assert.equal(decrypted.profile.fullName, 'Layla Al-Hashimi');
  assert.match(decrypted.profile.baseCvText, /CONFIDENTIAL_CV_CONTENT_12345/);
});

test('1-Click Career Autopilot runs all 9 stages, pauses at User Approval, and blocks duplicate applications', () => {
  resetCareerStoreForTests();
  resetMemoryStoreForTests();
  const wsId = 'ws-career-auto-test';

  const firstRun = runCareerAutopilotPipeline({
    workspaceId: wsId,
    jobId: 'job-carrier-hvac-dubai',
    actor: 'Tariq Al-Mansoori',
  });

  assert.equal(firstRun.ok, true);
  assert.equal(firstRun.run?.steps.length, 9);
  assert.equal(firstRun.run?.status, 'awaiting_approval');
  assert.equal(firstRun.application?.status, 'pending_approval');
  assert.equal(firstRun.application?.userApproved, false);

  const approvalStep = firstRun.run?.steps.find((s) => s.key === 'user_approval');
  assert.equal(approvalStep?.status, 'awaiting_approval');

  // Second autopilot run for the exact same vacancy must be rejected as duplicate
  const duplicateRun = runCareerAutopilotPipeline({
    workspaceId: wsId,
    jobId: 'job-carrier-hvac-dubai',
  });
  assert.equal(duplicateRun.ok, false);
  assert.equal(duplicateRun.duplicate, true);
  assert.match(duplicateRun.error || '', /Duplicate application prevented/i);
});

test('Approving an unsupported external platform prepares official HTTPS portal redirect without fabricating submission', () => {
  resetCareerStoreForTests();
  resetMemoryStoreForTests();
  const wsId = 'ws-career-honest-submit';

  const prepared = prepareOrUpdateApplication({
    workspaceId: wsId,
    jobId: 'job-trane-chiller-abudhabi',
  });
  assert.equal(prepared.ok, true);
  assert.ok(prepared.application?.id);

  const approved = approveAndDispatchCareerApplication({
    workspaceId: wsId,
    applicationId: prepared.application!.id,
    actor: 'Tariq Al-Mansoori',
  });

  assert.equal(approved.ok, true);
  assert.equal(approved.redirectRequired, true);
  assert.equal(approved.application?.status, 'ready_for_official_portal');
  assert.equal(approved.application?.submissionMethod, 'prepared_portal_redirect');
  assert.match(approved.officialApplyUrl || '', /^https:\/\//);

  // User manually confirms after submitting on official portal -> transitions to submitted & interview
  const confirmed = updateCareerApplicationStatus({
    workspaceId: wsId,
    applicationId: prepared.application!.id,
    status: 'submitted',
    note: 'Confirmed submitted on Trane official careers portal.',
  });
  assert.equal(confirmed.ok, true);
  assert.equal(confirmed.application?.status, 'submitted');

  // Attempting to re-approve an already submitted application is blocked
  const blockedResubmit = approveAndDispatchCareerApplication({
    workspaceId: wsId,
    applicationId: prepared.application!.id,
  });
  assert.equal(blockedResubmit.ok, false);
  assert.match(blockedResubmit.error || '', /Duplicate submission prevented/i);
});

test('Independent Career AI subscription supports 7-day free trial and cancellation without Shopify', () => {
  resetCareerStoreForTests();
  const wsId = 'ws-career-sub-test';
  const started = updateCareerSubscription({
    workspaceId: wsId,
    planId: 'career_executive',
    billingCycle: 'annual',
    action: 'start_trial',
  });
  assert.equal(started.subscription.planId, 'career_executive');
  assert.equal(started.subscription.status, 'trialing');
  assert.equal(started.subscription.trialDaysRemaining, 7);
  assert.equal(started.subscription.requiresShopifyOrBusinessAccount, false);

  const canceled = updateCareerSubscription({
    workspaceId: wsId,
    planId: 'career_executive',
    action: 'cancel',
  });
  assert.equal(canceled.subscription.status, 'canceled');
});
