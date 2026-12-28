# Edu-apps research backlog (PO-maintained)

CR candidates ranked by expected impact x feasibility. Source reports:
`docs/research/edu-apps/`. Status: filed / in-SDLC / shipped / deferred / dropped.

| # | Candidate | Evidence | Status |
|---|---|---|---|
| 1 | **Class practice trouble-spots** (CR-152) - per-skill accuracy + struggling-learner count + most-missed bank questions on the teacher progress tab, 30-day window | IXL Trouble Spots + Azota "cau sai nhieu" parity; DMT meta ES=.14 primary; Zearn teacher-report usage | shipped W49 (055afc9, r268 clean) |
| 2 | **Teacher weekly digest email** (CR-153) - teacher_contacts opt-in/verify + send_teacher_weekly_digest + cron; per-class personalized stats | Zearn megastudy N=140k teachers: personalized-data nudge +5.06% student math progress, +2.26% vs generic | filed W49 |
| 3 | **math-vi live arena** (CR-143) - extend arenaLive realtime races to math-vi bank via server-side room question snapshot, accuracy-first scoring | VioEdu đấu trường 5M+; Kahoot meta g=0.772 achievement / RCIC meta +7.34pts at primary; competition+collab strongest combo | shipped W52 - 0a86faf + mig 0090 remote, 13/13 smoke; review clean at r285 |
| 4 | **Missed-assignment line in parent digest** (CR-154) - extend weekly_report_html with open/overdue assignments per child | Bergman-Chan RCT: missed-assignment alerts drove -27% course failures | filed W49 |
| 5 | **Predict-first science round** (CR-145) - child commits to a prediction before the correct claim appears, then reconciles | POE meta-analysis g=0.979 overall / g=1.015 elementary | filed W48 |
| 6 | **Spaced missed-item resurfacing** (CR-155) - ~20-25% of each authenticated practice draw re-serves variant-groups the learner missed >=1d ago and never corrected; "Ôn lại" chip | Rohrer mixed-vs-blocked 77v38; Barzagar Nazari grade-3 spacing effect | shipped W50/W52 - code 6f2d1ec+3864b89 (r274 clean); migrations 0088+0089 applied remote W52 via pooler path |
| 6b | **Process-praise verdict copy** (CR-158) - replace person/ability praise ("Giỏi quá!") with action/effort praise across FeedbackPanel, pronunciation, PetCard | Mueller & Dweck 1998 (6 studies): person praise -> helplessness after failure; Kamins & Dweck ages 5-6; Khan Kids scripts praise-the-action | shipped W51 - 8a1b080; review loop clean at r284 |
| 6c | **Retry-action parity on async errors** (CR-159) - "Thử lại" buttons on CreditsScreen, ClassTroubleCard, LeaderboardCard where copy already promises "thử lại" | wrong-is-safe agency pattern (Khan); NN/g affordance consistency | shipped W51 - 8a1b080 + r276-r283 hardening; clean at r284 |
| 6d | **Trouble-card daily-check** (CR-160) - auto-select single class / remember last selection on CR-152 card | CR-152 audit W51: daily-check pattern vs reset dropdown | shipped W51 - 8a1b080 + r278 focus model; clean at r284 |
| 7 | **Latency/fluency modifier** (CR-156) - slow-but-correct caps ZPD promotion; fast+correct promotes; incl. CPA representation-fading note | fluency/automaticity moderator; EEF fade-to-abstract guidance | filed W50 |
| 8 | **Worked-example path for stuck skills** (CR-157) - skill at <0.5 over >=10 events gets a faded worked example before more items; no self-explanation prompts | worked-examples meta g=0.48; fading > example-problem pairs; self-explanation NEGATIVE moderator | filed W50 |
| 9 | **Chosen-option logging (teacher analytics)** - record which distractor was picked; extends CR-152 trouble report into "what they believe instead" | CR-144 misconception framing; adaptive-selection value dropped W50 (DreamBox +0.10 package-only) | backlog - schema change; after teacher channel CRs prove engagement |
| 10 | **Live class monitor** - real-time roster view of who is practicing now + stuck alerts | Inq-ITS RCT: alerted teachers helped 2x students; IXL Real-Time Center | backlog - our usage is async at-home; needs per-class presence channel; after CR-153 proves teacher channel engagement |
| 11 | **Teacher utilities pack** - CSV export of progress/assignment reports + printable phiếu bài tập | Khan CSV export; Azota/OLM xuat Excel + in phieu = VN table stakes | backlog - utility not learning evidence; batch when a cycle has slack |
| 11b | **Hear-it affordance for instructions** - tap-to-speak on instructions + non-listening prompts for weak readers (grade 1-2) | Khan Kids: every text element tappable-to-hear (pre-reader design) | backlog - design-system-wide affordance decision, needs a slack cycle |
| 12 | **Productive-struggle puzzle bank** - logic/pattern/multi-step puzzles for Nâng cao | Beast Academy puzzle-first engagement | backlog - content authoring cost |
| 13 | **Science fact imagery** - picture pairing on concrete science terms | IOE primary format is word<->picture; imagery studies favor delayed recall BUT provided-picture evidence is mixed (image CREATION beats provided pictures) | backlog - asset cost; consider "draw it" prompt instead |
| 14 | **Collectible depth pass** - sticker rarity tiers + album completeness display | Blooket Blooks = replay driver | backlog - marginal evidence; needs more album content first |
| 15 | **Teacher-awarded recognition** - class points for effort/teamwork | ClassDojo: on-task up, learning outcomes unproven; grades 1-2 null; never rank | backlog - design constraint: effort/team only; blocked on teacher dashboard growth |
| 16 | **Team/coop arena mode** - team race where score = sum of each member's OWN corrects (STAD individual-accountability condition); NO zero-reset on wrong (Quizlet Live's reset is the anxiety mechanism, age-wrong for K-5) | Meta-analysis: competition+collab combo; Slavin STAD 78% positive / 0 negative; Quizlet Live format | backlog - after CR-143 proves arena engagement |
| 16b | **Streak earn-back** (CR-161) - return within window + complete today's round restores a single-day-broken streak; never purchasable | Duolingo Earn Back beat paid repair in A/B ("retention winner", Shuttleworth) | filed W52 - next-in-queue after CR-143 |
| 16c | **Self-set daily goal** (CR-162) - learner picks 3/5/10 q/day; applies next day | Frontiers 2024 ALT co-regulation: goal prompts -> more problems + higher accuracy at primary; Duolingo signup goal | filed W52 |
| 16d | **League cohorts / near-me board framing** - cohorts of ~N matched on activity (Duolingo leagues) vs our flat top-10+self | Duolingo vendor A/B D1+, BUT gamification meta: leaderboard+reward elements negative for motivation; MyReadscape g2-3 effort+ via social comparison; our board already self-frames | backlog - large build, thin K-5 evidence; never add demotion pressure without stronger evidence |
| 17 | **Narrative/comic wrapper** - characters + unit arcs | Beast Academy, Prodigy | deferred - highest content cost |
| 20 | **Class weekly board** (CR-163) - "Bảng lớp" scope on the leaderboard card; caller's class resolved server-side, same top-N+self semantics | IOE nested cohorts (class->school->xa->tinh->quoc gia): every child tops SOME board; MyReadscape effort+ via social comparison | shipped W53 - 625e762 + mig 0091 remote, 8/8 smoke + prod UI verified; review clean at r286 |
| 21 | **Season arc + weekly appointment** (CR-164) - scheduled weekly đấu trường slot + season Điểm sức mạnh + danh hiệu milestones | VioEdu 25-week season spine (vendor engagement structure, no efficacy study) | filed W53 |
| 22 | **Post-arena skill readback** (CR-165) - "Kỹ năng của em" per-skill correct/total on the arena result screen, own data only | VioEdu post-match skill report; MyReadscape self-monitoring; data already recorded via recordSkillAnswer | filed W53 |
| 23 | **1v1 thách đấu quick-match + weekly quota** - "find me an opponent" button, quota uniform for all accounts (never pay-gated) | VioEdu đấu đôi; competition evidence from W52 | backlog - batches with #16 team arena once arena engagement proves out |
| 24 | **Mixed-subject race** - one race drawing across banks (VioEdu primary duel: math+TV+math-EN+EN) | VioEdu primary duel format | backlog - Tiếng Việt has no bank; novelty unproven |
| 25 | **Weekly missions** - nhiệm vụ tuần layer on top of daily quests | VioEdu/IOE weekly cadence | backlog - batch into CR-164 design |
| 18 | **Phenomenon-anchored video units** - Mystery Science analog | BrainPOP transfer ES=1.00 but tied to a produced-video library; Mystery Science itself has no included efficacy study | deferred - highest content cost |
| 19 | **AI teacher assistant** - Khanmigo-analog question drafting + report summaries | No K-5 outcome evidence; flexible-provider AI rule exists | deferred - scope large, evidence nil |

## Done / absorbed

- CPA visual models (bar model, number bond, groups) - shipped CR-133
- Semantic correctness + collocation typing + guard - shipped CR-135
- Visual-puzzle question_type - shipped CR-136 (W46)
- Distractor-aware misconception feedback - shipped CR-137 (W46)
- Verdict mascot reaction + session combo - shipped CR-139 (W46)
- Server-truth streak + separated daily goal - shipped CR-138 (W47)
- Science misconception distractors + per-option why-wrong feedback - shipped CR-144 (W48; external-review clean r224)
- Weekly parent digest email - shipped CR-31 + KUX-12 (verified contacts, cron+Resend)
- Result-screen celebration pass (confetti/star-fly on result reveal) - shipped via RewardFx/StarRain/ChestReveal on result surfaces (W46-ux backlog item 3, closed W51)

## Dropped (do not resurrect without new evidence)

- Speed-scored competition (Kahoot trap: rewards fast guessing) - W47
- Real-prize redemption / đổi quà (ops-heavy, extrinsic-reward risk) - W47
- Hearts/lives punitive mechanics - W46-ux
- Pay-to-win loops - W46-ux
- Virtual-lab / hands-on simulation layer (Slavin: materials alone ES=+0.02) - W48
- Interactive-slide lesson layer (Pear Deck/Nearpod analog: thin evidence, huge build; ClassShow covers sync surface) - W49
- Parent portal for teacher-visible data (Bergman-Chan: ~27% portal use; push beats pull - digest already exists) - W49
- Opaque "strategy detection" as an adaptive-selection driver (DreamBox marketing claim; package ES +0.10, no isolated evidence; chosen-option value re-homed to teacher analytics #9) - W50
- Delayed/elaboration-later feedback for hard items at K-5 (Kandemir 2026: timing null g=0.03; Hattie's difficult-item advantage is for older students; no benefit shown under 8) - W51
- Variable/mystery reward drops (loot-box harm evidence for children - EU Parliament + AIFS reviews: reliable association with problem-gambling markers; reveal mechanic itself is the hook) - W52
- Pay-stratified reward rates / paid repair mechanics (Prodigy: members advancing faster for the same work is internalized as rigged; Duolingo earn-back beat paid streak repair) - W52
- Zero-reset team mechanics in live play (Quizlet Live's wrong-answer-resets-team is the anxiety trigger Wang & Tahir flag - age-wrong for K-5; W52 G7 spec uses summed-individual scoring instead) - W52
- Lucky-spin / quay thưởng post-match rewards (VioEdu does it; same variable-reward class as the W52 loot-box drop - deterministic, disclosed-odds-only if ever revisited) - W53
- Pay-stratified competitive quotas (VioEdu free-3/paid-10 duel cap = the Prodigy pattern; any future quota is uniform) - W53
- In-person supervised exam rounds (IOE vòng cấp trường - org operations, not a product feature) - W53
