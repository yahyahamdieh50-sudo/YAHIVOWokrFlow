import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAREER_SUBSCRIPTION_PLANS,
  DEFAULT_CAREER_PROFILE,
  INITIAL_RECOMMENDED_JOBS,
  buildApplicationDedupeKey,
  buildTruthfulFallbackCoverLetter,
  buildTruthfulFallbackCvCustomization,
  buildTruthfulFallbackInterviewPrep,
  classifyCompatibilityTier,
  computeSmartJobMatch,
  filterCareerJobs,
  hasDuplicateApplication,
  isSafeOfficialPortalUrl,
} from './careerEngine';

test('INITIAL_RECOMMENDED_JOBS contains the exact 5 requested UAE engineering roles and scores', () => {
  assert.equal(INITIAL_RECOMMENDED_JOBS.length, 5);
  const expected = [
    ['Project Engineer – HVAC Modernization', 'Carrier', 'Dubai, UAE', 96, 'Strong compatibility'],
    ['Chiller Project Engineer', 'Trane', 'Abu Dhabi, UAE', 94, 'Strong compatibility'],
    ['Mechanical Project Engineer', 'Johnson Controls', 'Dubai, UAE', 91, 'Strong compatibility'],
    ['Senior HVAC Project Engineer', 'Daikin', 'Abu Dhabi, UAE', 89, 'Strong compatibility'],
    ['Mechanical Engineer', 'ADNOC', 'Abu Dhabi, UAE', 78, 'Further qualification review required'],
  ];

  expected.forEach(([title, company, location, score, label], idx) => {
    const job = INITIAL_RECOMMENDED_JOBS[idx];
    assert.equal(job.title, title);
    assert.equal(job.company, company);
    assert.equal(job.location, location);
    assert.equal(job.compatibilityScore, score);
    assert.equal(job.compatibilityLabel, label);
    assert.equal(isSafeOfficialPortalUrl(job.officialApplyUrl), true);
  });
});

test('computeSmartJobMatch scores HVAC modernization higher than oil & gas role and identifies missing qualifications honestly', () => {
  const carrierMatch = computeSmartJobMatch(DEFAULT_CAREER_PROFILE, INITIAL_RECOMMENDED_JOBS[0]);
  const adnocMatch = computeSmartJobMatch(DEFAULT_CAREER_PROFILE, INITIAL_RECOMMENDED_JOBS[4]);

  assert.ok(carrierMatch.score >= 85, `Expected strong match for Carrier, got ${carrierMatch.score}`);
  assert.equal(carrierMatch.label, 'Strong compatibility');
  assert.equal(carrierMatch.missingQualifications.length, 0);

  assert.ok(adnocMatch.score < carrierMatch.score, 'Expected ADNOC oil & gas role to score lower than HVAC role');
  assert.ok(adnocMatch.missingQualifications.length >= 2, 'Expected missing oil & gas qualifications to be flagged');
});

test('hasDuplicateApplication prevents duplicate submissions by jobId or normalized company/title/location key', () => {
  const carrierJob = INITIAL_RECOMMENDED_JOBS[0];
  const dedupeKey = buildApplicationDedupeKey(carrierJob);
  const existing = [
    {
      jobId: carrierJob.id,
      dedupeKey,
      status: 'pending_approval' as const,
    },
  ];

  assert.equal(hasDuplicateApplication(existing, carrierJob), true);
  assert.equal(
    hasDuplicateApplication(existing, {
      id: 'different-id',
      company: 'CARRIER',
      title: 'Project Engineer - HVAC Modernization',
      location: 'Dubai, UAE',
    }),
    true
  );
  assert.equal(hasDuplicateApplication(existing, INITIAL_RECOMMENDED_JOBS[1]), false);
});

test('isSafeOfficialPortalUrl accepts https URLs and blocks javascript/data/http schemes', () => {
  assert.equal(isSafeOfficialPortalUrl('https://jobs.carrier.com/apply/123'), true);
  assert.equal(isSafeOfficialPortalUrl('javascript:alert(1)'), false);
  assert.equal(isSafeOfficialPortalUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeOfficialPortalUrl('http://insecure.example.com'), false);
});

test('ATS CV customization never invents missing qualifications and documents qualification gaps honestly', () => {
  const adnocJob = INITIAL_RECOMMENDED_JOBS[4];
  const customized = buildTruthfulFallbackCvCustomization(DEFAULT_CAREER_PROFILE, adnocJob);

  assert.equal(customized.truthfulnessVerified, true);
  assert.ok(customized.missingQualificationsNotice.length >= 2);
  assert.match(customized.optimizedCvText, /NOT ADDED TO CV/i);

  const coverLetter = buildTruthfulFallbackCoverLetter(DEFAULT_CAREER_PROFILE, adnocJob);
  assert.match(coverLetter.subjectLine, /Mechanical Engineer/);
  assert.match(coverLetter.body, /ADNOC/);

  const prep = buildTruthfulFallbackInterviewPrep(DEFAULT_CAREER_PROFILE, adnocJob);
  assert.ok(prep.technicalQuestions.length >= 3);
  assert.ok(prep.hrQuestions.length >= 3);
});

test('Career subscription plans are independent of Shopify and all include a 7-day free trial', () => {
  assert.equal(CAREER_SUBSCRIPTION_PLANS.length, 3);
  for (const plan of CAREER_SUBSCRIPTION_PLANS) {
    assert.equal(plan.trialDays, 7);
    assert.equal(plan.requiresShopify, false);
    assert.ok(plan.monthlyPriceUsd > 0);
  }
});

test('filterCareerJobs filters accurately by query, location, platform, and minScore', () => {
  assert.equal(filterCareerJobs(INITIAL_RECOMMENDED_JOBS, { location: 'Abu Dhabi' }).length, 3);
  assert.equal(filterCareerJobs(INITIAL_RECOMMENDED_JOBS, { minScore: 90 }).length, 3);
  assert.equal(filterCareerJobs(INITIAL_RECOMMENDED_JOBS, { platform: 'linkedin' }).length, 1);
  assert.equal(filterCareerJobs(INITIAL_RECOMMENDED_JOBS, { query: 'Trane' })[0].company, 'Trane');
  assert.equal(classifyCompatibilityTier(96), 'Strong compatibility');
  assert.equal(classifyCompatibilityTier(78), 'Further qualification review required');
});
