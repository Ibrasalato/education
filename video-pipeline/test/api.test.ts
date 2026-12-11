import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseJobScript, unwrapEnvelope } from '../src/api';
import { AzureTts } from '../src/tts/azure';

const job = { videoId: 'v1', lessonId: 'l1', dialect: 'Egyptian', script: '{"version":1}' };

test('unwraps the Classti envelope, with or without the Ardalis.Result layer', () => {
  assert.deepEqual(unwrapEnvelope({ data: job, isSuccess: true, message: 'SUCCESS' }), job);
  assert.deepEqual(
    unwrapEnvelope({ value: { data: job, isSuccess: true, message: 'SUCCESS' }, status: 'Ok', isSuccess: true }),
    job,
  );
  assert.equal(unwrapEnvelope({ data: null, isSuccess: true, message: 'SUCCESS' }), null);
  assert.throws(() => unwrapEnvelope({ data: null, isSuccess: false, message: 'nope' }), /nope/);
});

test('job scripts may be JSON strings', () => {
  assert.deepEqual(parseJobScript(job.script), { version: 1 });
  assert.deepEqual(parseJobScript({ version: 1 }), { version: 1 });
});

test('Azure SSML escapes the narration and picks the dialect voice', () => {
  const azure = new AzureTts('k', 'westeurope');
  const ssml = azure.ssml('a < b & "c"', 'Egyptian');
  assert.ok(ssml.includes('ar-EG-SalmaNeural'));
  assert.ok(ssml.includes('xml:lang="ar-EG"'));
  assert.ok(ssml.includes('a &lt; b &amp; &quot;c&quot;'));
  assert.ok(azure.ssml('x', 'Saudi').includes('ar-SA-ZariyahNeural'));
});
