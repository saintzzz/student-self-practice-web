// CR-143 smoke: math-vi live arena - server-side question snapshot at
// create + member-only arena_live_questions RPC + keyless rows.
// Same provisioning pattern as _arena-live-smoke.mjs (service key from
// devin secrets, ephemeral users, cleanup).
// Usage: node scripts/_arena-live-mathvi-smoke.mjs
import { createClient } from '@supabase/supabase-js';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const KEYS = [
  join(process.env.APPDATA ?? '', 'devin/secrets/supabase_new_keys.json'),
  join(process.env.USERPROFILE ?? '', '.config/devin/secrets/supabase_new_keys.json'),
].find(existsSync);
if (!KEYS) { console.log('SKIP: no supabase keys file'); process.exit(0); }
const { url, keys } = JSON.parse(readFileSync(KEYS, 'utf8'));

setTimeout(() => process.exit(0), 120_000).unref();
const admin = createClient(url, keys.service_role, { db: { schema: 'practice' }, auth: { persistSession: false } });
const stamp = Date.now().toString(36);
const USERS = [
  { username: `mv${stamp}a`, name: 'MathV Live A' },
  { username: `mv${stamp}b`, name: 'MathV Live B' },
];
const results = [];
const ok = (name, cond, extra = '') => { results.push({ name, cond, extra }); console.log(`${cond ? 'PASS' : 'FAIL'} ${name} ${extra}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const TEST_PW = process.env.SMOKE_TEST_PASSWORD ?? 'change_me';
let userIds = [];
try {
  for (const u of USERS) {
    const { data, error } = await admin.auth.admin.createUser({
      email: `${u.username}@students.ioe-practice.example`,
      password: TEST_PW, email_confirm: true,
    });
    if (error) throw new Error('createUser: ' + error.message);
    userIds.push(data.user.id);
    const { error: insErr } = await admin.from('accounts').insert({
      id: data.user.id, username: u.username, display_name: u.name, role: 'student',
    });
    if (insErr) throw new Error('accounts insert: ' + insErr.message);
  }
  ok('provision users', true, userIds.join(','));

  const mk = async (i) => {
    const c = createClient(url, keys.anon, { db: { schema: 'practice' }, auth: { persistSession: false } });
    const { error } = await c.auth.signInWithPassword({
      email: `${USERS[i].username}@students.ioe-practice.example`, password: TEST_PW,
    });
    if (error) throw new Error('signIn ' + i + ': ' + error.message);
    return c;
  };
  const [a, b] = await Promise.all([mk(0), mk(1)]);

  // 1. math-vi room: CHECK constraint now accepts it + snapshot lands
  const { data: created, error: cErr } = await a.rpc('arena_live_create', { p_grade_id: 'grade-3', p_program_id: 'math-vi', p_question_count: 10 });
  ok('math-vi create', !cErr && created?.[0]?.code?.length === 6, cErr?.message ?? created?.[0]?.code);
  const roomId = created[0].room_id, code = created[0].code;

  const { data: roomRow } = await admin.from('arena_rooms').select('question_ids').eq('id', roomId).single();
  ok('snapshot ids persisted', Array.isArray(roomRow?.question_ids) && roomRow.question_ids.length === 10,
     `ids=${roomRow?.question_ids?.length}`);

  // 2. joiner + members pull the identical keyless form
  const { error: jErr } = await b.rpc('arena_live_join', { p_code: code });
  ok('join math-vi room', !jErr, jErr?.message ?? '');

  const [{ data: qA, error: qErrA }, { data: qB }] = await Promise.all([
    a.rpc('arena_live_questions', { p_room_id: roomId }),
    b.rpc('arena_live_questions', { p_room_id: roomId }),
  ]);
  ok('questions RPC serves both members', !qErrA && qA?.length === 10 && qB?.length === 10,
     `a=${qA?.length} b=${qB?.length} ${qErrA?.message ?? ''}`);
  ok('both members get identical set',
     JSON.stringify(qA?.map((r) => r.id)) === JSON.stringify(qB?.map((r) => r.id)));
  ok('rows carry no answer key', qA?.every((r) => r.answer === undefined), '');
  ok('rows are math-vi mcq-family', qA?.every((r) => r.subject === 'math-vi'), qA?.map((r) => r.question_type).join(','));

  // 3. access control: non-member signed-in + anon both denied
  const { data: c3 } = await admin.auth.admin.createUser({
    email: `mv${stamp}c@students.ioe-practice.example`, password: TEST_PW, email_confirm: true,
  });
  userIds.push(c3.user.id);
  await admin.from('accounts').insert({ id: c3.user.id, username: `mv${stamp}c`, display_name: 'Outsider', role: 'student' });
  const out = createClient(url, keys.anon, { db: { schema: 'practice' }, auth: { persistSession: false } });
  await out.auth.signInWithPassword({ email: `mv${stamp}c@students.ioe-practice.example`, password: TEST_PW });
  const { error: nmErr } = await out.rpc('arena_live_questions', { p_room_id: roomId });
  ok('non-member questions rejected', !!nmErr, nmErr?.message ?? '');
  const anon = createClient(url, keys.anon, { db: { schema: 'practice' }, auth: { persistSession: false } });
  const { error: anonErr } = await anon.rpc('arena_live_questions', { p_room_id: roomId });
  ok('anon questions rejected', !!anonErr, anonErr?.message ?? '');

  // 4. lifecycle still works on a math-vi room
  const { error: sErr } = await a.rpc('arena_live_start', { p_room_id: roomId });
  ok('host start', !sErr, sErr?.message ?? '');
  await a.rpc('arena_live_finish', { p_room_id: roomId, p_score: 70 });
  await b.rpc('arena_live_finish', { p_room_id: roomId, p_score: 90 });
  const { data: st } = await a.rpc('arena_live_state', { p_room_id: roomId });
  ok('math-vi room settles done', st?.[0]?.status === 'done', st?.[0]?.status);
  ok('standings by score', st?.[0]?.player_name === USERS[1].name && st?.[0]?.score === 90,
     st?.map((r) => `${r.player_name}:${r.score}`).join('|'));

  // cleanup: delete the test rooms so stale waiting-room GC stays clean
  await admin.from('arena_rooms').delete().eq('id', roomId);
} catch (e) {
  ok('smoke crashed', false, e.message);
} finally {
  await Promise.all(userIds.map((id) => Promise.race([
    admin.auth.admin.deleteUser(id),
    sleep(8000),
  ])).map((p) => p.catch(() => {})));
  const fails = results.filter((r) => !r.cond).length;
  console.log(`\n=== ${results.length - fails}/${results.length} checks passed ===`);
  process.exit(fails ? 1 : 0);
}
