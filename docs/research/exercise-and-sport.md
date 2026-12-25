# Exercise, muscle, sport and form: what the evidence supports

Researched 2026-12-21. `[P:12345]` means the PubMed record with that number, at pubmed.ncbi.nlm.nih.gov. All cited records were opened and their titles matched.

**How to read this file**
- For papers I read the **abstract only** (fetched through NCBI E-utilities, often only its closing part). No full texts. Check the full text before quoting a number in the app.
- "Inferred" marks my own reasoning.
- Not legal advice; licence notes are a plain reading.

## 0. Bottom line

1. No dataset I inspected records muscle **heads** as targets. The head-level and evidence layer must be hand-curated.
2. The best "helps your sport" evidence is for **programmes** (plyometrics, heavy strength training, specific injury-prevention exercises), not single-muscle isolation moves. The app should not say "biceps curls help badminton".
3. The free datasets' **images** are the licence trap, not the JSON.
4. None of the sources I looked at supplies skeletal animation data for a 3D mannequin (inferred from the fields and media listed; plan to author animations yourself).

## 1. Exercise databases

| Source | Licence (exact name) | Count | Muscles / media | Ship in a public web app? |
|---|---|---|---|---|
| free-exercise-db | "The Unlicense" for JSON; images explicitly **not** assumed public domain | 897 (counted, `dist/exercises.json` on main) | 17 coarse groups, primary + secondary; equipment, instructions, 2 photos | JSON yes. Images **no** |
| wger | Code AGPL-3.0-or-later; data "Creative Commons (see individual entries)" | 988 (API) | 15 muscles; images, videos | Yes, with per-record attribution and share-alike |
| ExerciseDB (AscendAPI) | Repo "GNU AFFERO GENERAL PUBLIC LICENSE Version 3"; API terms reserve all rights | "11,000+" (vendor claim, not counted) | GIFs, video | Effectively no: storage banned |
| MuscleWiki | Proprietary API terms | "1,900+" (vendor claim) | video | Only as a live paid/keyed API, no permanent storage |
| ExRx | Not read (403 / bot check) | unknown | | Treat as not reusable |
| RepDB (free tier) | "RepDB Free Tier License (v1.0)" (the MIT file covers only the viewer) | 708 | ~29 finer keys, illustrations | In-app yes with visible credit; **no republishing the data** |
| MoveKit | "CC BY 4.0" for metadata; video/poster previews excluded | 708 | 16 coarse groups, movement pattern; watermarked previews | Metadata licensed with credit, provenance unverified; media no |

### free-exercise-db
- [README](https://github.com/yuhonas/free-exercise-db) and [LICENSE](https://github.com/yuhonas/free-exercise-db/blob/main/LICENSE). The upstream [wrkout/exercises.json CONTRIBUTING.md](https://github.com/wrkout/exercises.json/blob/master/CONTRIBUTING.md) says the images were scraped from the internet and advises against commercial use. [Issue 13](https://github.com/yuhonas/free-exercise-db/issues/13) is still open; a commenter says some look like ExRx's (unconfirmed).
- Provenance of the instruction text is not documented anywhere I found (inferred residual risk).
- Quality, from reading records: 272 have no secondary muscle; "shoulders" is one bucket (no front/side/rear deltoid); deadlift variants get inconsistent primaries (`lower back`, `hamstrings`, `quadriceps`, or three at once); the behind-the-neck pulldown record tells the user to touch the bar to the neck with no caution; the Standing Military Press steps are muddled. Equipment includes 137 "other".

### wger
- [Repo](https://github.com/wger-project/wger), [API](https://wger.de/api/v2/exerciseinfo/), [licence list](https://wger.de/api/v2/license/). Exercise records: CC-BY-SA 4 (830), CC-BY-SA 3 (132), CC0 (26). Images and videos carry their own licence and author.
- Quality: 160 exercises have no primary muscle, 534 no secondary, 229 no equipment, 698 no image, 895 no video. 104 of 402 images have an empty author; 46 are flagged AI-generated. No side or rear deltoid, forearm, erector spinae or adductor muscle in the set used.
- Plainly wrong records: "Seated Hip Adduction" primary = gluteus maximus; "Deadlifts" primary = latissimus dorsi; "Front Squats" primary = gluteus maximus.
- `robots.txt` disallows `/api/v2` to crawlers. It is a documented public API, but cache a one-off export rather than calling it per page view (my advice).

### ExerciseDB
- [API terms](https://exercisedb.notion.site/ExerciseDB-API-Terms-of-Use-226983b728ca8090bf7be79564e4b356) (page found by web search; I could not confirm the repo's short link redirects to it): licence lasts only as long as the subscription; storing text or media is prohibited beyond a cache of at most 1 hour.
- The [AGPL repo](https://github.com/ExerciseDB/exercisedb-api) does not override those terms for API content (inferred). Third-party GitHub mirrors are not a safe source. One such mirror states its GIFs belong to [Gym visual](https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/NOTICE.md).

### MuscleWiki
- [API terms](https://api.musclewiki.com/api-terms) (dated 2026-12-16): no scraping or mass download, no redistribution, no permanent storage of media, metadata cache up to 30 days, attribution required.
- [robots.txt](https://musclewiki.com/robots.txt) disallows `/api/`. The site copyright page returned 403 (not read).

### ExRx
- `/Notes/Legal`, `/Notes/License`, `/Questions/Content` and `/Info/*` pages returned 403 or a Cloudflare challenge; I did not work around it. Only [robots.txt](https://exrx.net/robots.txt) was readable. **Do not scrape or copy.** Get written permission if wanted.

### RepDB and MoveKit (newer, vendor-run)
- [RepDB data licence](https://github.com/RepDB/exercise-dataset/blob/main/LICENSE-DATA.md): term 3 forbids republishing the data as a dataset, so committing `exercises.json` to a public portfolio repo is likely a breach (inferred). Term 5 forbids generative-AI use of images. Text and art used AI in production. Records carry tags such as `knee_safe` / `shoulder_safe` with no cited basis: never display them.
- [MoveKit](https://github.com/movekit-dev/exercise-database): repo created 2026-12-02, a funnel for paid videos; no track record. Lat pulldown primary is just "Back". It and RepDB both hold exactly 708 exercises; 135 names match after normalising, so I cannot tell whether they share a source. Treat provenance as unverified.

## 2. Muscle targeting evidence

**No single systematic, citable source maps every exercise to every muscle and head** (none found in my searches). Build it link by link, preferring in this order: (1) training studies measuring muscle size (MRI/ultrasound), (2) reviews of them, (3) EMG reviews, (4) anatomy textbooks for "this muscle performs this joint action". I did not open any textbook.

### Limits of EMG
- Amplitude comparisons are often used to predict strength or size in ways one methods review calls "unsubstantiated" [P:29354060].
- In a training trial, hip thrusts showed higher gluteal EMG than squats on day one, yet glute growth was similar [P:37877099].
- So label EMG-only links "activation, not proven growth". EMG also depends on electrode placement, normalisation and load; reviewers ask for unified methods [P:32107499].

### Training-study findings usable now

| Finding | Source | Caveat |
|---|---|---|
| Overhead cable elbow extension grew triceps, especially the **long head**, more than arm-at-side | [P:35819335] | One study |
| Incline curl grew biceps brachii a bit more; preacher curl grew brachialis and brachioradialis more; total similar | [P:42829982] | One study; **not** long vs short head |
| Seated leg curl beat prone for hamstrings (biarticular heads, not the short head of biceps femoris) | [P:33009197] | One study |
| Standing calf raise far better than seated for gastrocnemius; soleus similar | [P:38156065] | One study |
| Full squat beat half squat for glute max and adductors; neither grew rectus femoris or hamstrings | [P:31230110] | One study |
| Squat and hip thrust: similar glute growth; squat more thigh growth | [P:37877099] | One study, untrained people, 9 weeks |
| Leg extension grew all rectus femoris regions; Smith squat did not | [P:34743671] | One study |
| Dumbbell and cable lateral raise similar for side deltoid | [P:40692697] | One study |
| Muscle length: regional hypertrophy effect of long vs short is small/uncertain | [P:40570881] | Meta-analysis; tempers the single studies above |

EMG-only: deadlift variants [P:32107499]; glute max [P:32132843]; push-up variants and scapular muscles [P:38116582] ("push-up plus" raises serratus and mid-trapezius); lat pulldown grip [P:24662157] [P:20543740].

**Gaps:** I found no training evidence separating biceps long vs short head, or triceps lateral vs medial head by exercise. Show heads as anatomy; only attach exercise preference where a row above supports it (currently triceps long head).

## 3. Sport mapping

### Grading rubric (apply per link, per claim type)
- **Strong:** meta-analysis or large randomised trial showing the outcome in that sport's athletes, consistent.
- **Moderate:** trials or a meta-analysis with few, small or mixed studies, or a narrow population (e.g. youth males).
- **Weak:** EMG, biomechanics, time-motion or expert reasoning only; no training trial.

Two claim types must never share a grade: **A. "the sport uses X"** (descriptive) and **B. "training X improves performance / lowers injury"** (causal).

| Sport | A. What it loads (mostly descriptive) | B. Training improves performance | B grade | Injury link |
|---|---|---|---|---|
| Badminton | Lunging, jumping, overhead strokes [P:25549780]; lunge loads knee and ankle, more so in elite players [P:33194445]; faster smash goes with more internally rotated shoulder at contact [P:33663330] | Resistance training: clearest for jumping; upper-limb / smash evidence limited [P:40538759]. Core training helps some skills, small studies [P:38865415] | Moderate (jump), Weak (smash) | Rotator cuff and hamstring work suggested from risk-factor data [P:42217216]: Weak |
| Basketball | 42-56 jumps per game, heavy lateral movement [P:28801751] | **Plyometrics** improve jump, sprint, change of direction, 32 studies [P:33359798] | Strong for plyometrics; barbell lifts not graded here | none checked |
| Football (soccer) | Running, up to 800 cuts per game [P:28801751]; kick = hip then knee extension sequence [P:24149324] | Strength, plyometric, combined all improve jump/sprint in high-level **male youth** [P:37897637]; kick performance not shown here | Moderate (strong in that group) | Adductor programme: 41% lower groin-problem risk, cluster RCT [P:29891614]. Nordic-including programmes: hamstring injuries about halved [P:30808663]. **Strong** |
| Tennis | Serratus, rotator cuff active in serve [P:19530752] | Plyometrics may raise serve speed; certainty very low to moderate [P:36505069]; network meta-analysis agrees on serve velocity [P:42730140] | Moderate | none checked |
| Swimming | EMG research is mostly upper limb, with legs and trunk under-studied [P:36876189]; I did **not** verify a muscle list | Strength + swimming beat swimming alone, about 2-2.5%, no best method [P:35099631]; dry-land transfer unclear [P:32149877] | Weak-moderate | none checked |
| Running | Soleus/gastrocnemius dominate support up to 7 m/s; hip muscles and hamstrings matter more above [P:22573774] [P:25103134] | Heavy and plyometric training improve economy and time trial [P:38165636] [P:38627351] [P:36370207] [P:26694507] | **Strong** (middle/long distance) | none checked |
| Volleyball | Jumping [P:28801751]; rotator cuff in serve/spike [P:19530752] | Plyometrics raise vertical jump, meta-analysis of RCTs [P:32874101] | **Strong** (jump) | shoulder: not established here |
| Climbing | Forearm flexor strength and endurance, grip [P:31193395]; biceps, trapezius, lats vary with arm position in hangs [P:37927449] | Climbing-specific resistance training helps; few studies in climbers [P:36636194] | Moderate | none checked |

General: strength training across sports reduced injury risk in a meta-analysis of trials [P:30131332]; that supports "strength training", not a given muscle. A review of how to train strength [P:29372481] is useful for programming, not as proof of sport transfer.

**Plainly:** almost every "muscle X helps sport Y" sentence is plausible reasoning. What is measured is mostly "programme type improves a proxy (jump, sprint, serve speed)", not match results.

## 4. Data shape

Treat each arrow as its own record with its own evidence, not a property of the muscle.

| Entity | Key fields |
|---|---|
| Muscle | id, name, parent (so heads nest under muscle), mesh id on the mannequin |
| Exercise | id, name, equipment, own-written cues, animation id, data source + licence |
| Movement pattern | id (hinge, squat, vertical pull, overhead stroke, lunge, jump) |
| Sport | id, name |
| Source | id, title, year, URL, design, population, how far read (abstract/full) |

| Link | Claim type | Extra fields |
|---|---|---|
| Exercise → Muscle | `grows` / `activates` / `anatomical action` | role (primary/secondary), comparator exercise |
| Exercise → Pattern | `is an instance of` | |
| Pattern → Sport | `sport demands` | phase (smash, serve) |
| Exercise or programme → Sport | `improves performance` / `lowers injury risk` | outcome measured, population |
| Exercise → Fault | `guidance` | camera view, detectability, disagreement note |

Every link carries: grade (strong/moderate/weak), source ids, one-sentence paraphrase, date reviewed. Rules: a link with no source is not rendered; the chain muscle → pattern → sport **never inherits** a performance grade (show it as "used in" only); a chain's displayed grade is the weakest hop. Allow `programme` as a subject, since that is where the good evidence is.

## 5. Form faults

Camera column is **inferred** (single phone camera, pose landmarks) unless a source is given.

Main source: [NSCA TSAC exercise-technique module, 2013](https://www.nsca.com/contentassets/24f7e187e9aa4a588439c9612231c7fd/tsac-module-3.0--3.3.pdf) (exam-prep slides, © NSCA; paraphrase, don't copy). ACE pages: [pulldown](https://www.acefitness.org/resources/everyone/exercise-library/158/seated-lat-pulldown/), [push-up](https://www.acefitness.org/resources/everyone/exercise-library/41/push-up/), [seated curl](https://www.acefitness.org/resources/everyone/exercise-library/44/seated-biceps-curl/).

| Exercise | Cited faults (source) | Visible? (inferred) |
|---|---|---|
| Squat | rounded/arched back; knees past toes or in/out; heels rise; elbow position lost (NSCA) | Side: depth, knee travel, heels (small movement, shaky). Front: knee valgus. Back curvature: poor |
| Deadlift | rounded/arched back; bar not in a straight line; (NSCA); hips and knees not extending together (inferred by inverting an NSCA key point) | Side: hip-vs-knee timing good; bar path needs bar tracking; back curvature poor |
| Overhead press | hands, elbows, shoulders out of one vertical plane; buttocks lifting, low back arching, head off neutral (NSCA, **seated** barbell) | Side: lean and alignment fair. Standing press needs its own source |
| Lat pulldown | leaning back past ~30°; pulling past where elbows stop moving down; arching (ACE) | Side: lean good; elbow path fair; machine occludes |
| Biceps curl | arching/swinging; elbows drifting forward; shrugging (ACE) | Side: swing and elbow drift good |
| Push-up | low back sag, hips piking (ACE) | Side: good (hip angle) |
| Bent-over row | rounding back; body swinging; shrugging; heels rising (NSCA) | Side: swing good; rounding poor |

### What cameras can do
- 2D frontal-plane knee angle is reasonably reliable in **single-leg screening tasks** [P:22104115] [P:25540705]; that is not proof for loaded barbell squats.
- Single-camera MediaPipe knee angles: without quality filtering, squat agreement was poor (ICC 0.43, RMSE about 25°) and the authors support screening-level use only [P:42976294]. Gate on tracking confidence, show "can't judge" when low, and avoid hard degree thresholds.

### Where experts disagree
| Issue | One side | Other side | App wording |
|---|---|---|---|
| Knees past toes | NSCA module lists it as an error | Restricting it cuts knee torque but shifts much load to hips/low back [P:14636100] | Don't flag as a fault; mention only as information |
| Squat depth | NSCA module cue: stop at parallel | Review finds injury fears about deep squats unfounded with good technique [P:23821469]; full squat grew more glute/adductor [P:31230110] | Depth is a goal/mobility choice |
| Lumbar flexion when lifting | NSCA: keep neutral | Low-quality evidence found no link to back pain [P:31775556]; a 2026 review calls spine motion a modifiable risk factor [P:42823924]. Both are largely everyday/work lifting | "Coaches commonly advise a neutral back"; no injury prediction |
| Behind-the-neck pulldown/press | EMG study says avoid [P:19855327]; association with shoulder instability in lifters [P:22836608] | No causal trial; not universally banned | Recommend front version, say why |
| Elbow flare in push-ups | Common coaching cue to tuck (inferred) | ACE treats flare as standard, tucked as triceps/shoulder-friendly option | Offer as variation, not fault |
| Pulldown grip | Pronated raised lat EMG [P:20543740] | Grip width made little difference [P:24662157] | No grip is "wrong" |

Rowing: the standing bent-over row gave high back activation and the highest spine load of the rows compared [P:19620925].

## 6. Safety and wording

**Avoid claiming**
- "Prevents injury" from form feedback. Screening tests do not predict individual injury well enough [P:27095747].
- "Your form is safe / correct". Say what was measured and that the camera can miss things.
- "Builds the long head / short head" without a training study; EMG as proof of growth.
- "Improves your badminton/basketball game" from one exercise or muscle.
- Diagnosis, treatment, rehab, pain relief, or clinical-grade accuracy. FDA's [General Wellness guidance (6 Jan 2026)](https://www.fda.gov/media/90652/download) treats general fitness claims such as strength and coordination as wellness; disease or medical claims fall outside (US only; other jurisdictions not checked).
- "AI coach", "certified", or endorsement by NSCA/ACE.

**What comparable products say (paraphrased)**
- [Peloton](https://www.onepeloton.com/terms-of-service): consult a physician first; use at your own risk; not medical or healthcare advice; users affirm no medical reason not to exercise.
- [JEFIT](https://jefit.com/terms-of-use): consult a physician; stop if pain or discomfort; not a substitute for medical advice.
- [EGYM](https://egym.com/us/terms): recommendations are not medical advice; stop on pain or severe discomfort.
- [RepDB](https://github.com/RepDB/exercise-dataset/blob/main/LICENSE-DATA.md): informational only, perform at your own risk.

**Suggested text (draft, not legally reviewed):** "Educational information, not medical advice. Form feedback is an automated estimate from your camera and can be wrong or miss problems. Talk to a health professional before starting, especially with an injury or condition, and stop if you feel pain, dizziness or shortness of breath."

Privacy (my advice): process video on-device and say so.

## Recommendations

**Data source.** Own a small curated table (20-30 exercises) with your own cue text and your own animations. Optionally seed names and equipment from free-exercise-db's JSON (Unlicense); **no images**, and rewrite instructions. Don't import any dataset's muscle tags unreviewed. If you want third-party illustrations fast, RepDB is the alternative, keeping its data out of any public repo.

**First muscles:** triceps (with long head), gluteus maximus, quadriceps (rectus femoris vs vasti), hamstrings, gastrocnemius/soleus, adductors, latissimus dorsi, elbow flexors, side deltoid, rotator cuff, serratus anterior.

**First exercises:** overhead triceps extension, seated leg curl, Nordic curl, standing calf raise, full back squat, leg extension, deadlift, Copenhagen adduction, lat pulldown, curl, lateral raise, push-up (plus), row, overhead press, plus one jump drill. (Rotator-cuff exercise needs its own source before launch.) Form checking first on **push-up, curl, squat** (inferred: easiest side/front view).

**First sports:** running, volleyball, basketball, football (best evidence), then badminton and tennis with visible "moderate/weak" badges. Swimming and climbing later.

**Claims to avoid:** section 6, above.

## Could not reach or did not verify
- ExRx content/licence/terms pages (403, bot check).
- The NSCA and FDA PDFs were saved locally (temp folder) to extract text. MuscleWiki site copyright page (403). Fitbod terms (403). iFIT disclaimer (body not returned). Peloton Form Assist help page (did not render). NSCA article pages and acsm.org (403 to curl). Tempo and Kaia terms: not found.
- No paper full texts; no textbooks; no ACSM or federation (BWF, FIBA, FIFA) statements opened.
- ExerciseDB and MuscleWiki exercise counts are vendor claims.
- Not checked: overhead press and curl technique from a second authority; rotator-cuff exercise hypertrophy; injury links for basketball, tennis, swimming, running, climbing.
