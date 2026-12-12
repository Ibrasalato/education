import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseOutline, normalizeTitle, countOf, OutlineError } from './parse.mjs';
import { defaultFiles, loadTracks, runImport, learnAdminClient, parseArgs } from './import.mjs';

const sample = `<!-- a comment
over two lines -->
# Math 10 T1
id: eg-g10-math-t1
country: EG
stage: Secondary
grade: 10
gradeNameAr: الصف الأول الثانوي
subjectKey: math
subjectNameAr: الرياضيات
term: 1
dialect: Egyptian
minutes: 20
review: reviewed

## الجبر
> هدف الوحدة
- الأعداد المركبة
> هدف الدرس
> سطر ثان
- إشارة الدالة {30}
`;

test('parses a track, its units, lessons, objectives and minutes', () => {
  const [t] = parseOutline(sample, 'x.md');
  assert.equal(t.id, 'eg-g10-math-t1');
  assert.equal(t.review, 'reviewed');
  assert.deepEqual(
    { country: t.track.country, stage: t.track.stage, gradeNumber: t.track.gradeNumber, term: t.track.term, status: t.track.status, dialect: t.track.defaultDialect },
    { country: 'EG', stage: 'Secondary', gradeNumber: 10, term: 1, status: 'Draft', dialect: 'Egyptian' },
  );
  assert.equal(t.outline.merge, true);
  const [u] = t.outline.units;
  assert.equal(u.objectives, 'هدف الوحدة');
  assert.deepEqual(u.lessons, [
    { title: 'الأعداد المركبة', objectives: 'هدف الدرس\nسطر ثان', minutes: 20 },
    { title: 'إشارة الدالة', objectives: null, minutes: 30 },
  ]);
});

test('errors name the file and the line', () => {
  assert.throws(() => parseOutline('## وحدة\n', 'a.md'), (e) => e instanceof OutlineError && e.message.startsWith('a.md:1:'));
  assert.throws(() => parseOutline(sample.replace('- إشارة الدالة {30}', '- الأعداد المركبه'), 'b.md'), /b\.md:21: duplicate lesson/);
  assert.throws(() => parseOutline(sample.replace('country: EG', 'country: US'), 'c.md'), /country must be one of/);
  assert.throws(() => parseOutline(sample.replace('subjectKey: math', 'subjectKey: Math!'), 'd.md'), /subjectKey/);
  assert.throws(() => parseOutline(sample.replace('{30}', '{500}'), 'e.md'), /minutes must be/);
  assert.throws(() => parseOutline(sample + '\n## وحدة فارغة\n', 'f.md'), /has no lessons/);
  assert.throws(() => parseOutline(sample.replace('term: 1', 'term: 1\nfoo: bar'), 'g.md'), /unknown key "foo"/);
  assert.throws(() => parseOutline(sample + 'just some text\n', 'h.md'), /cannot read this line/);
});

test('title folding matches the server merge (hamza, taa marbuta, diacritics, digits)', () => {
  assert.equal(normalizeTitle('الأعداد المركبة'), normalizeTitle('الاعداد  المركبه'));
  assert.equal(normalizeTitle('الدَّرسُ ٣'), normalizeTitle('الدرس 3'));
  assert.notEqual(normalizeTitle('الجبر'), normalizeTitle('الهندسة'));
});

test('the outline files of the repo parse, with unique ids and tracks, all marked draft for review', () => {
  const files = defaultFiles();
  assert.ok(files.length >= 2);
  const { send, skipped } = loadTracks(files, {});
  assert.equal(send.length, 0, 'nothing is sent before the content team marks it reviewed');
  const all = loadTracks(files, { includeDrafts: true }).send;
  assert.equal(all.length, skipped.length);
  const c = countOf(all);
  assert.ok(c.tracks >= 7 && c.units >= 30 && c.lessons >= 150, JSON.stringify(c));
  for (const t of all) {
    assert.ok(t.source, `${t.id} names its source book`);
    assert.ok(t.track.gradeNameEn && t.track.subjectNameEn, `${t.id} has English names`);
  }
  assert.deepEqual(new Set(all.map((t) => t.track.country)), new Set(['EG', 'SA']));
  assert.ok(loadTracks(files, { includeDrafts: true, country: 'SA' }).send.every((t) => t.track.country === 'SA'));
  assert.throws(() => loadTracks(files, { only: ['nope'] }), /no track "nope"/);
});

test('arguments', () => {
  assert.deepEqual(parseArgs(['a.md', '--dry-run', '--only', 'x,y', '--country', 'sa', '--include-drafts']), {
    files: ['a.md'], dryRun: true, only: ['x', 'y'], country: 'SA', includeDrafts: true, json: null,
  });
  assert.equal(parseArgs(['--json', 'eg-g12-physics']).json, 'eg-g12-physics');
  assert.throws(() => parseArgs(['--only']), /needs a value/);
  assert.throws(() => parseArgs(['--bogus']), /unknown option/);
});

/** Fake api/LearnAdmin: one EG math track exists already. */
function fakeServer() {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const u = new URL(url);
    const body = init.body ? JSON.parse(init.body) : undefined;
    calls.push({ method: init.method, path: u.pathname + u.search, body, auth: init.headers.Authorization });
    const ok = (data) => ({ ok: true, status: 200, json: async () => ({ isSuccess: true, data }) });
    if (init.method === 'GET' && u.pathname === '/api/LearnAdmin/tracks') {
      return ok(u.searchParams.get('country') === 'EG'
        ? [{ id: 'existing', country: 'EG', stage: 'Secondary', gradeNumber: 10, subjectKey: 'math', term: 1 }]
        : []);
    }
    if (init.method === 'POST' && u.pathname === '/api/LearnAdmin/tracks') return ok('new-' + body.subjectKey + '-' + body.term);
    if (init.method === 'POST' && u.pathname.endsWith('/outline')) {
      if (u.pathname.includes('fail')) return { ok: false, status: 400, json: async () => ({ isSuccess: false, message: 'bad' }) };
      return ok(body.units.reduce((n, x) => n + x.lessons.length, 0));
    }
    return { ok: false, status: 404, json: async () => null };
  };
  return { calls, fetchImpl };
}

test('import: merges into an existing track, creates the missing ones, sends the token', async () => {
  const { calls, fetchImpl } = fakeServer();
  const client = learnAdminClient({ api: 'https://x.test/api/', token: 'T', fetchImpl });
  const tracks = loadTracks(defaultFiles(), { includeDrafts: true, only: ['eg-g10-math-t1', 'eg-g10-math-t2'] }).send;
  const results = await runImport(tracks, { client });
  assert.deepEqual(results.map((r) => [r.id, r.action, r.trackId]), [
    ['eg-g10-math-t1', 'update', 'existing'],
    ['eg-g10-math-t2', 'create', 'new-math-2'],
  ]);
  assert.equal(results[0].added, 18);
  assert.ok(calls.every((c) => c.auth === 'Bearer T'));
  const create = calls.find((c) => c.method === 'POST' && c.path === '/api/LearnAdmin/tracks');
  assert.equal(create.body.status, 'Draft');
  assert.equal(calls.filter((c) => c.path.endsWith('/outline')).length, 2);
  assert.ok(calls.filter((c) => c.path.endsWith('/outline')).every((c) => c.body.merge === true));
});

test('dry run with a client reads but never writes; without a client it only plans', async () => {
  const { calls, fetchImpl } = fakeServer();
  const client = learnAdminClient({ api: 'https://x.test/api', token: 'T', fetchImpl });
  const tracks = loadTracks(defaultFiles(), { includeDrafts: true, country: 'EG' }).send;
  const results = await runImport(tracks, { client, dryRun: true });
  assert.ok(calls.every((c) => c.method === 'GET'));
  assert.equal(results.find((r) => r.id === 'eg-g10-math-t1').action, 'update');
  assert.ok(results.filter((r) => r.id !== 'eg-g10-math-t1').every((r) => r.action === 'create'));
  const plan = await runImport(tracks);
  assert.ok(plan.every((r) => r.action === 'plan' && r.lessons > 0));
});

test('an API failure stops with the server message', async () => {
  const { fetchImpl } = fakeServer();
  const client = learnAdminClient({ api: 'https://x.test/api', token: 'T', fetchImpl });
  client.createTrack = async () => 'fail';
  const tracks = loadTracks(defaultFiles(), { includeDrafts: true, only: ['sa-g10-physics1'] }).send;
  await assert.rejects(runImport(tracks, { client }), /POST \/tracks\/fail\/outline: bad/);
});
