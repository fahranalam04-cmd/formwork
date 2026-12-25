# Front crawl: movement numbers and muscles

For replacing butterfly. Skilled adults; most data are male competitive swimmers. Kind: **M** measured, **D** derived from measured, **C** coaching or general reference, **G** my design guess (no source).
0% of the cycle = LEFT hand enters; breathing is to the RIGHT.

## Movement

| Item | Value to animate | Kind, source |
|---|---|---|
| Arm cycle (both arms) | 1.5 s (1.43-1.64 s at 200-400 m race pace) | D from stroke frequency 0.70/s [A], 0.61-0.68/s [F] |
| Shoulder roll, each side | 50-60° (total 102° at 400 m pace, 108-119° in a 200 m) | D: half of total [A], [F] |
| Hip roll, each side | about 25° (total 50°) | D: half of total [A] |
| Roll when breathing | shoulders roll more to the breathing side (sprint: 62° vs 54° without a breath) | M [B], sprint pace |
| Kicks per arm cycle | 6 (3 per leg) | D: kick 1.85-2.02 Hz per leg [F]; M: six-beat studied swimmers, PMIDs 19117572, 22315962 |
| Toe up-down travel | downbeat to about 30 cm deep; foot depth 47-48 cm measured (toe, reference point not stated) | C [U]; M [F] |
| Leg downbeats | right 3%, left 16%, left 53%, right 65% measured; six-beat pattern: R 0, L 17, R 33, L 50, R 67, L 83 | M [T] (first beats); D/G for the even spacing |
| Which leg with which hand | as one hand enters, the opposite leg beats down | D from [T] |
| Face out of water | about 17% to 48% (about 0.45 s, derived) | M [T]: exit 16-19%, re-entry 48% |
| Face back | just before the right hand enters (49%) | M [T]; C [S] |
| Head and neck, not breathing | face down, eyes on the pool bottom, slightly forward | C [W] |
| Elbow, pull and push (180° = straight) | entry about 150°; most bent about 95-105° with hand under shoulder; end of push 135-145° | M [F], 200 m |
| Hand depth | fingertip about 70 cm, wrist 57 cm, elbow 36 cm at the deepest | M [F], read as depth below the surface |
| Heels and feet | at the surface at the top of the kick, not thrown clear of it | C [U], [W] |
| Waterline, head | between eyebrows and hairline | C [W] |

### No source: suggested defaults (my design guesses)

| Item | Default |
|---|---|
| Ankle up-down travel | 30-45 cm (only toe travel was found) |
| Largest knee bend | about 40° from straight; nearly straight on the up-beat (C [U]: little or no bend) |
| Head starts turning | about 10-15% of the cycle, with the body roll (C [S]) |
| Head turn relative to trunk | 25-35° beyond shoulder roll, about 90° from face-down in all |
| Head and neck line | in line with the spine |
| Elbow, recovery | about 90°, elbow higher than hand (C [W]: high elbow) |
| Waterline, back | upper back and buttocks just at the surface |

- [A] Andersen 2020, 13 elite, 400 m pace, abstract: https://pubmed.ncbi.nlm.nih.gov/31567840/
- [F] Figueiredo 2013, 10 international, maximal 200 m, open full text: https://www.pure.ed.ac.uk/ws/files/17748780/FigueiredoSandersetal2013.pdf
- [B] McCabe 2015, 10 male, 25 m sprint, accepted manuscript: https://www.pure.ed.ac.uk/ws/files/21759131/McCabe_et_al_2015_accepted_version.pdf
- [T] Fantozzi 2022, 12 swimmers, 100 m self-selected speed, open full text, Table 1: https://pmc.ncbi.nlm.nih.gov/articles/PMC8879882/
- [S] Swim England: https://swimming.org/members/front-crawl-breathing
- [U] US Masters Swimming: https://www.usms.org/fitness-and-training/guides/freestyle/kick
- [W] Wikipedia, Front crawl: https://en.wikipedia.org/wiki/Front_crawl

## Muscles (front crawl EMG only), strongest first

```json
{"muscle": "lats", "sport": "swimming", "why": "The lats help pull your body forward through the water.", "kind": "uses", "strength": "some", "source": "Freestyle shoulder EMG study, PMID 1781492, https://pubmed.ncbi.nlm.nih.gov/1781492/"}
{"muscle": "chest", "sport": "swimming", "why": "The chest helps drive your body forward during the underwater pull.", "kind": "uses", "strength": "some", "source": "Freestyle shoulder EMG study, PMID 1781492, https://pubmed.ncbi.nlm.nih.gov/1781492/"}
{"muscle": "front-delt", "sport": "swimming", "why": "The front shoulder helps place the arm as the hand leaves and re-enters the water.", "kind": "uses", "strength": "some", "source": "Freestyle shoulder EMG study, PMID 1781492, https://pubmed.ncbi.nlm.nih.gov/1781492/"}
{"muscle": "triceps", "sport": "swimming", "why": "The back of the upper arm works mostly while the arm is underwater.", "kind": "uses", "strength": "some", "source": "Open-water front crawl EMG study, 9 swimmers, PMID 41150470, https://pubmed.ncbi.nlm.nih.gov/41150470/"}
{"muscle": "upper-back", "sport": "swimming", "why": "Muscles between the shoulder blades set them in position for each arm.", "kind": "uses", "strength": "some", "source": "Freestyle shoulder EMG study, PMID 1781492, https://pubmed.ncbi.nlm.nih.gov/1781492/"}
{"muscle": "obliques", "sport": "swimming", "why": "The side stomach muscles likely help keep your body steady as it rolls.", "kind": "uses", "strength": "some", "source": "Front crawl trunk EMG study, 15 swimmers, PMID 34002671, https://pubmed.ncbi.nlm.nih.gov/34002671/"}
{"muscle": "quads", "sport": "swimming", "why": "The front thighs work mostly as the leg kicks down.", "kind": "uses", "strength": "some", "source": "Front crawl 200 m EMG study, 10 swimmers, PMID 22903317, https://pubmed.ncbi.nlm.nih.gov/22903317/"}
```

Abstracts checked on the PubMed record. Two claims need the full text: quads on the down-kick (Figueiredo), and front crawl as the stroke in PMID 41150470 (its abstract does not name it).

- lats: Pink: lats and pectoralis major propel the body. Second study: lats higher underwater (PMID 41150470).
- front-delt: Pink says all three deltoid heads place the arm at entry and exit; 41150470 found front delt higher in the recovery.
- upper-back: Pink: rhomboids (with upper traps) position the scapula.
- obliques: the authors conclude trunk muscles are likely more for stability than for producing the twist.
- quads: Figueiredo full text says rectus femoris worked mainly in the downbeat ([F], full text). Kick-only backup: PMID 26590483.

## Not verified, or left out

- Movement: the items in the defaults table have no measured source. US Masters gives "about 120 degrees" knee bend, not used (no method given, looks implausible).
- No single study was at an easy "middle-distance" pace for all values; roll and elbow come from race-pace tests.
- Muscles left out to keep seven: upper traps (Pink, position the scapula), rear and side delts (Pink, entry and exit), hamstrings (PMID 26590483), biceps, forearms, abs (rectus abdominis, PMID 34002671).
- No id or not an entry: supraspinatus, subscapularis, serratus anterior, teres minor, infraspinatus.
- No usable front crawl abstract found: glutes, calves, shins, lower back (erector spinae did not rise with speed), adductors, neck.
- Martens 2015 review of four strokes (PMID 25556010): abstract gives no muscle-by-muscle front crawl finding, so nothing rests on it and no entry is rated strong.
- The 2023 review (PMID 36876189) says leg and trunk muscles are under-studied; its full text could not be read.
