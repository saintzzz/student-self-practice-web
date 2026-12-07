// Self-test for the CR-155 spaced-resurface contract
// (docs/research/edu-apps/2026-W50.md G1). 0088 introduced the feature;
// 0089 re-ships fetch_questions_adaptive__impl with the r273 fix
// (quota after eligibility) - migrations are append-only once
// committed, so the LIVE contract is asserted on the latest file.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const IMPL_OF = (file) =>
  readFileSync(join(ROOT, `supabase/migrations/${file}`), "utf8").match(
    /create or replace function\s+practice\.fetch_questions_adaptive__impl[\s\S]*?\$\$;/i,
  )?.[0] ?? "";
const SRC = readFileSync(
  join(ROOT, "supabase/migrations/0089_spaced_resurface_quota_gate.sql"),
  "utf8",
);
const IMPL = IMPL_OF("0089_spaced_resurface_quota_gate.sql");
assert.ok(IMPL, "adaptive __impl not found in 0089");
assert.ok(IMPL_OF("0088_spaced_resurface.sql"), "0088 must create the function it introduced");

test("AC-155.1: open-miss definition - latest outcome wrong, 1-30d old", () => {
  assert.match(IMPL, /miss_latest as \(/, "miss_latest CTE missing");
  assert.match(IMPL, /open_misses as \(/, "open_misses CTE missing");
  // Latest event per variant-group only.
  assert.match(IMPL,
    /distinct on \(coalesce\(q2\.variant_group_id, q2\.id\)\)[\s\S]*?e\.answered_at desc/,
    "miss_latest must take the latest event per variant-group");
  // Spacing window: >=1 day old, <=30 days old, latest outcome wrong.
  assert.match(IMPL, /is_correct = false/, "open miss must require latest outcome wrong");
  assert.match(IMPL, /answered_at <= now\(\) - interval '1 day'/, "miss must be at least 1 day old");
  assert.match(IMPL, /answered_at >= now\(\) - interval '30 days'/, "miss older than 30d must not resurface");
});

test("AC-155.2: bounded share + pool exclusion + resurface flag", () => {
  // r272: the ~25%/max-5 quota must be taken AFTER eligibility - misses
  // in another subject/grade/drilled-out skill/taught row must not
  // starve eligible older misses of retry slots.
  assert.match(IMPL,
    /open_misses as \([\s\S]*?exists \(select 1 from eligible[\s\S]*?limit least\(ceil\(n \* 0\.25\)::int, 5\)/,
    "open_misses must restrict to groups with an eligible variant before limiting");
  assert.match(IMPL, /true as resurface/, "resurfaced rows must carry resurface:true");
  assert.match(IMPL, /false as resurface/, "pool rows must carry resurface:false");
  assert.match(IMPL,
    /not in \(select grp from open_misses\)/,
    "open-miss groups must not double-serve through the normal pool");
  // Internal columns stripped; resurface stays in the payload.
  assert.match(IMPL, /-\s*'zpd_target'\s*-\s*'bucket'/, "internal columns must be stripped");
  assert.doesNotMatch(IMPL, /-\s*'resurface'/, "resurface flag must reach the client");
});

test("AC-155.3: practice-mode only - mock/exam draws unchanged", () => {
  assert.match(IMPL, /p_mode = 'practice'/, "miss scan must be gated to practice mode");
  // The mode arms survive in the shared eligible filter.
  for (const arm of ["examEligible", "mockEligible", "practiceEligible"])
    assert.ok(IMPL.includes(arm), `impl missing ${arm} arm`);
});

test("AC-155.4: ordering - resurfaced first (bucket), then ZPD band order", () => {
  assert.match(IMPL, /order by combined\.bucket/,
    "resurfaced rows must emit before the ZPD fill (bucket 0)");
  assert.match(IMPL,
    /combined\.bucket[\s\S]{0,200}?abs\(combined\.difficulty - combined\.zpd_target\)[\s\S]{0,120}?random\(\)/,
    "final ordering must key bucket -> band -> distance -> random");
});

test("CR-107 invariants preserved: ZPD model, gates, taught exclusion", () => {
  assert.match(IMPL, /rn\s*<=\s*30/, "last-30 window missing");
  assert.match(IMPL, /avg\(is_correct::int\)\s*<\s*0\.5\s*then\s*2/, "struggle tier missing");
  assert.match(IMPL, /avg\(is_correct::int\)\s*>=\s*0\.85\s*then\s*4/, "mastery tier missing");
  assert.match(IMPL, /requiresHumanApprovalForExam/, "exam approval gate missing");
  assert.match(IMPL, /commercialReleaseEligible/, "commercial gate missing");
  assert.match(IMPL, /practice\.taught_marks/, "taught-mark exclusion missing");
  assert.match(IMPL, /security definer/, "impl must run definer-side");
  assert.match(IMPL, /set search_path = practice, pg_catalog/, "search_path must be pinned");
  assert.doesNotMatch(IMPL, /where\s+abs\(/, "difficulty must stay a preference, not a filter");
});

test("AC-155.5: __impl stays revoked from every role", () => {
  assert.match(SRC,
    /revoke all on function practice\.fetch_questions_adaptive__impl[\s\S]*?from\s+public,\s*anon,\s*authenticated/i,
    "__impl must be revoked from public+anon+authenticated");
  assert.doesNotMatch(SRC, /grant execute on function practice\.fetch_questions_adaptive__impl/i,
    "__impl must never be granted directly");
});
