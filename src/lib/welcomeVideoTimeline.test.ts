import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWebVttSubtitles,
  clampTimelineTime,
  formatTimecode,
  formatVttTimestamp,
  getActiveChapter,
  getActiveSegment,
  getActiveStepIndex,
  getChapterProgress,
  getFullWalkthroughTranscript,
  PRESENTER_POSTER_URL,
  SEGMENT_DURATION_SECONDS,
  TOTAL_WELCOME_SEGMENTS,
  TOTAL_WELCOME_TOUR_SECONDS,
  WELCOME_VIDEO_CONTENT,
} from './welcomeVideoTimeline';

test('both EN and AR tours span 120 seconds across 6 chapters and 8 contiguous 15s speaking segments', () => {
  assert.ok(PRESENTER_POSTER_URL.includes('welcome_presenter_studio_'));

  for (const lang of ['en', 'ar'] as const) {
    const content = WELCOME_VIDEO_CONTENT[lang];
    assert.equal(content.totalDurationSec, TOTAL_WELCOME_TOUR_SECONDS);
    assert.equal(content.chapters.length, 6);
    assert.equal(content.chapters[0].startSec, 0);
    assert.equal(content.chapters[content.chapters.length - 1].endSec, 120);

    for (let i = 1; i < content.chapters.length; i += 1) {
      assert.equal(
        content.chapters[i].startSec,
        content.chapters[i - 1].endSec,
        `Chapter ${i} in ${lang} should start immediately after previous chapter`
      );
      assert.ok(content.chapters[i].steps.length >= 3, `Chapter ${i} in ${lang} should list detailed steps`);
    }

    assert.equal(content.segments.length, TOTAL_WELCOME_SEGMENTS);
    assert.equal(content.segments[0].startSec, 0);
    assert.equal(content.segments[content.segments.length - 1].endSec, 120);

    for (let s = 0; s < content.segments.length; s += 1) {
      const seg = content.segments[s];
      assert.equal(seg.endSec - seg.startSec, SEGMENT_DURATION_SECONDS);
      if (s > 0) {
        assert.equal(seg.startSec, content.segments[s - 1].endSec);
      }
      assert.ok(seg.spokenScript.trim().length > 60, `Segment ${s} in ${lang} should have natural spoken script`);
      assert.ok(seg.screenshotAsset.endsWith('.jpg'), `Segment ${s} should specify a screenshot asset`);
    }

    const transcript = getFullWalkthroughTranscript(content);
    assert.ok(transcript.length > 900, `Full ${lang} transcript should provide thorough explanation`);
  }
});

test('EN and AR scripts cover all 12 required YahivoWorkflow topics including Career Assistant and reporting', () => {
  const enTranscript = getFullWalkthroughTranscript(WELCOME_VIDEO_CONTENT.en).toLowerCase();
  assert.ok(enTranscript.includes('yahivoworkflow'));
  assert.ok(enTranscript.includes('free trial'));
  assert.ok(enTranscript.includes('shopify'));
  assert.ok(enTranscript.includes('whatsapp'));
  assert.ok(enTranscript.includes('instagram'));
  assert.ok(enTranscript.includes('facebook'));
  assert.ok(enTranscript.includes('tiktok'));
  assert.ok(enTranscript.includes('snapchat'));
  assert.ok(enTranscript.includes('oauth'));
  assert.ok(enTranscript.includes('career assistant'));
  assert.ok(enTranscript.includes('net profit'));
  assert.ok(enTranscript.includes('human review'));

  const arTranscript = getFullWalkthroughTranscript(WELCOME_VIDEO_CONTENT.ar);
  assert.ok(arTranscript.includes('التسجيل'));
  assert.ok(arTranscript.includes('شوبيفاي'));
  assert.ok(arTranscript.includes('واتساب'));
  assert.ok(arTranscript.includes('إنستغرام'));
  assert.ok(arTranscript.includes('تيك توك'));
  assert.ok(arTranscript.includes('سناب شات'));
  assert.ok(arTranscript.includes('مساعد التوظيف'));
});

test('buildWebVttSubtitles produces valid WebVTT cues across 00:00:00.000 to 00:02:00.000', () => {
  assert.equal(formatVttTimestamp(0), '00:00:00.000');
  assert.equal(formatVttTimestamp(75), '00:01:15.000');
  assert.equal(formatVttTimestamp(120), '00:02:00.000');

  for (const lang of ['en', 'ar'] as const) {
    const vtt = buildWebVttSubtitles(lang);
    assert.ok(vtt.startsWith('WEBVTT\n'));
    assert.ok(vtt.includes('00:00:00.000 -->'));
    assert.ok(vtt.includes('--> 00:02:00.000'));
  }
});

test('formatTimecode and clampTimelineTime handle edge values cleanly', () => {
  assert.equal(formatTimecode(0), '0:00');
  assert.equal(formatTimecode(9), '0:09');
  assert.equal(formatTimecode(15.8), '0:15');
  assert.equal(formatTimecode(60), '1:00');
  assert.equal(formatTimecode(105), '1:45');
  assert.equal(formatTimecode(120), '2:00');
  assert.equal(formatTimecode(-5), '0:00');

  assert.equal(clampTimelineTime(-10, 120), 0);
  assert.equal(clampTimelineTime(42, 120), 42);
  assert.equal(clampTimelineTime(999, 120), 120);
});

test('getActiveChapter, getActiveSegment, getChapterProgress, and getActiveStepIndex advance across the 2-minute timeline', () => {
  const chapters = WELCOME_VIDEO_CONTENT.en.chapters;
  const segments = WELCOME_VIDEO_CONTENT.en.segments;

  assert.equal(getActiveChapter(chapters, 5)?.id, 'overview');
  assert.equal(getActiveSegment(segments, 5)?.segmentIndex, 0);

  const ch2 = getActiveChapter(chapters, 15);
  assert.equal(ch2?.id, 'register');
  assert.equal(getChapterProgress(ch2!, 15), 0);
  assert.equal(getActiveStepIndex(ch2!, 15), 0);
  assert.equal(getActiveStepIndex(ch2!, 29.5), 3);

  assert.equal(getActiveChapter(chapters, 45)?.id, 'connect');
  assert.equal(getActiveSegment(segments, 95)?.segmentIndex, 6);
  assert.equal(getActiveChapter(chapters, 65)?.id, 'support');
  assert.equal(getActiveChapter(chapters, 90)?.id, 'growth');
  assert.equal(getActiveChapter(chapters, 120)?.id, 'security');
});
