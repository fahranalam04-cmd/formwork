# Recorded motion for more sports

Checked 22 December 2026. Nothing was signed up for, accepted or committed. Judged on stick-figure drawings and joint positions, not on our figure.

Frame numbers count from 0 (`mocap.amc()` / `mocap.bvh()`). Files are under `body/assets/motion/raw/`. CMU is 120 fps **except subject 88 (60 fps: call `amc(..., fps=60)`)**.

## Picks

| Sport | File | Seconds (fps) | Frames | Key frame | Side | What it looks like, and what is wrong | Licence |
|---|---|---|---|---|---|---|---|
| Baseball swing | `cmu-asfamc/124_07.amc` + `124.asf` | 1.8 | 250-470 | 339 bat meets ball | right-handed, left foot strides | Stance, stride, hip turn, follow-through. Feet nearly planted. No bat; ends in the follow-through, not standing. Second swing at about 960-1180. `body/figure/batting.py` already uses this clip | CMU |
| Baseball pitch | `cmu-asfamc/124_01.amc` | 2.7 | 260-580 | 445 release (hand-speed peak) | right hand, left leg lifts | Leg lift, long stride, throw, trail leg comes through, stands up. Very clear. Backup `124_02` 180-560, release 403 | CMU |
| Volleyball spike (**staged**) | body `cmu-asfamc/124_06.amc` ("Basketball Lay Up"), mirrored; arms from `tennis-mocap/jarua_Remate.bvh` | 2.2 | 240-500 (arms 132-260 at 100 fps) | jump top 411; arm contact 216, placed near 405 | right hand after mirroring | See below | CMU + CC BY-SA 3.0 (or + CC0) |
| Boxing | `cmu-asfamc/14_02.amc` + `14.asf` | 1.1 | 2990-3120 | 3033 right, 3056 left, 3090 right | left foot forward | Cross, jab, cross; right foot steps back into stance, ends in guard. Longer: 640-860, hits 680 R, 715 R, 753 L, 792 R | CMU |
| Butterfly | `cmu-asfamc/125_05.amc` + `125.asf` | 1.4 | 1715-1887, **loops** (ends within 5 cm) | 1824 arms wide, over water | both arms | Simultaneous pull and wide recovery, head lifts. Acted on dry land; only one small kick a stroke (real butterfly has two). Good cycles from about 1388 to 2412 | CMU |
| Martial-arts side kick | `accad/Male2_G3_SidekickLeadingRight.bvh` | 2.0 (30) | 0-59 | 24 foot highest (140 cm) | right leg | Guard, chamber, high kick, back to guard, so it repeats cleanly. 30 fps | ACCAD CC BY 3.0 |
| Spinning back kick | `accad/Male2_G4_SpinningBackKick.bvh` | 2.8 (30) | 0-82 | 36 | left leg | As above, more spectacular. `G6_AxeKick` (right, 0-87, about 53) and `G2_FrontKick` also work | ACCAD CC BY 3.0 |
| Cartwheel | `cmu-asfamc/90_02.amc` + `90.asf` | 2.4 | 312-600 | 416 upside down | n/a | Full cartwheel from and to arms-out standing. Travels 3 m; planted feet slide up to 50 cm | CMU |
| Backflip | `cmu-asfamc/88_01.amc` + `88.asf` | 3.4 (**60**) | 0-201 | 67 inverted, high | n/a | Standing backflip, lands and stands. `88_05` is cartwheel into backflip (0-148) | CMU |
| Softball underhand pitch | `cmu-asfamc/124_13.amc` | 1.8 | 500-720 | 618 release | right hand, left foot forward | Arm swings back high then under; lunge. Not a full windmill | CMU |
| Hurdle-style leap | `cmu-asfamc/127_25.amc` + `127.asf` | 1.9 | 0-229 | 95 top | n/a | Run, big leap with knees tucked, lands and runs on. 6 m of travel; no obstacle in the data | CMU |

Licence words and links:

- **CMU:** "This dataset of motions is free for all uses." FAQ: "may be copied, modified, or redistributed without permission." You "may not resell this data directly, even in converted form." Credit: "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217." <http://mocap.cs.cmu.edu/> (files fetched from `https://web.archive.org/web/2024id_/http://mocap.cs.cmu.edu/subjects/NN/NN_MM.amc`).
- **Tennis-MoCap:** "Creative Commons Attribution-ShareAlike 3.0 Unported". <https://github.com/jdpulgarin/Tennis-MoCap>. Edited clips must be shared under the same licence.
- **ACCAD:** "licensed under a Creative Commons Attribution 3.0 Unported License". <https://accad.osu.edu/research/motion-lab/mocap-system-and-data>. Credit, and say we changed it.
- **MultiSenseBadminton:** CC0. <https://doi.org/10.6084/m9.figshare.c.6725706.v1>.

## Volleyball

**No true volleyball recording was found.** The staged one should still look right, because the body part is a real run-up and jump:

- `124_06`, 240-500: approach at about 3 m/s, plant, both feet leave the floor together (about frame 368), arms swing up, pelvis goes from 80 cm to 158 cm, top at 411 with the hand 42 cm above the head, two-foot landing about 460.
- **Mirror it** (`Clip.flip()`). As recorded, the last two steps are left then right, which is a left-hander's footwork. Mirrored, it is right then left, correct for a right-handed hitter.
- **Replace both arms** from the top of the jump with `jarua_Remate` 132-260: free arm points up, elbow draws back, contact at 216, follow-through across the body. The lay-up itself only reaches straight up, with no wind-up. Line up donor contact (216) just before the top of the jump (about 405); 180 to 216 is 0.36 s, about the takeoff-to-top time.
- **No share-alike:** use `multisensebadminton/Sub14_forehand_clear.npz` 41550-41630 (contact about 41598) for the arms instead. It is also a good overhead hit, CC0, but from a body suit at about 63 fps.
- **Serve:** the tennis serve we already have, without a racket, is a reasonable overhand serve. A jump serve would be the composite above plus a toss we author.
- Guessed: how the grafted arms look on the torso. Not tried on the figure.

## Ranking

**Would look right**

1. Baseball pitch: unmistakable even without a ball.
2. Side kick, spinning back kick: clean, start and end in guard.
3. Volleyball composite: needs the work above and a net and ball.
4. Baseball swing: needs the bat (already being added).
5. Butterfly: needs a water line.
6. Boxing: clear with gloves; the punches are moderate, not explosive.
7. Cartwheel, backflip: obvious, but hard on the figure (upside down, hands on the floor). Test `specs()` early; foot targets and the floor logic assume an upright body.

**Would not read well**

- Frisbee `124_09`: looks like a slow arm extension without the disc.
- Bunt `124_08`: almost no motion (hands under 3.3 m/s).
- Skateboard (CMU 134): only `134_06` looked at; small pushes and crouches, meaningless without a board.
- Standing long jump `75_15`: repeats with long pauses; only subject 75's low-speed set, not an athletic long jump.
- CMU `135` and `143_24` kicks: low or weak next to ACCAD.
- Swimming `126_06`: labelled fly, but its arms stay narrow in the front view. `126_07` to `126_09` are usable backups to `125_05`.

## Nothing usable

For **rowing, weightlifting, fencing, javelin, discus, shot put, bowling, cricket, ice hockey, ice skating, snowboarding, handball, rugby, wrestling**:

- The CMU motion index (about 2,660 table rows) lists no proper capture. Rowing and weight lifting exist only under subject 79, "actor everyday activities" (mimes; the rowing one was rejected earlier).
- One web search for open cricket, fencing, rowing, javelin and shot put data found nothing openly licensed for those. A handball penalty-throw C3D database and a karate C3D set turned up; licences not checked.

**Volleyball**, additionally: CMU index, DataCite dataset search, figshare and Dryad APIs, Hugging Face datasets, GitHub repository search, several web searches. Found only tables of numbers ([Frese, figshare, CC BY](https://doi.org/10.6084/m9.figshare.29715929), OpenCap peak values, no motion), games and video datasets. Zenodo refused automated requests this time (403). Not checked directly: OSF, Kaggle pages, HDM05, university sites beyond what search returned. ACCAD's three BVH zips have no volleyball file name.

## Needs the owner

| Source | What it might add | What it needs |
|---|---|---|
| [Zenodo 23540261](https://doi.org/10.5281/zenodo.23540261), DIY volleyball spike field test, CC BY 4.0 | Its description lists wrist sensor files and camera-derived features, so probably no full skeleton | Open in a browser (Zenodo blocked us); not read beyond the DataCite description |
| [SportsPose](https://christianingwersen.github.io/SportsPose/) | Reported to include volleyball, baseball pitch, tennis | Access request; reported academic-use only (from search summaries) |
| [AthletePose3D](https://github.com/calvinyeungck/AthletePose3D) | Running, track and field, skating | Licence agreement; non-commercial research |
| [Driveline OpenBiomechanics](https://github.com/drivelineresearch/openbiomechanics) | Lab-grade baseball pitching and hitting (C3D) | A decision on its terms: CC BY-NC-SA 4.0, and it bars anyone employed by or associated with a professional sports team or a financial analysis firm. CMU already covers baseball |
| [Wearlab volleyball](https://ieee-dataport.org/open-access/wearlab-beach-volleyball-serves-and-games) | Wearable-sensor serves | IEEE login |
| KIT motion database, Mixamo | Not checked | Registration or account and terms |

## New files

CMU `.asf`/`.amc` in `cmu-asfamc/`; `cferrero_Remate`, `adorozco_Remate_11seg`, `jarua_Remate` in `tennis-mocap/`; five `Male2_G*` kicks unpacked into `accad/`. Since then also `Male2_G14_RoundhouseBodyLeft.bvh` and `Male2_E8_Bounce.bvh`, taken from the `Male2_bvh.zip` that was already here (nothing new downloaded; same performer, same licence, ACCAD CC BY 3.0). The martial arts combination joins, in order, E8, G2, G14, G3, G4 (mirrored) and the end of G3 again: `body/figure/kicking.py`. About 80 MB.
