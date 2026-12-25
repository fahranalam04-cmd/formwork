# Recorded motion for the climbing and football scenes

Checked 22 December 2026. Nothing was signed up for or agreed to, and nothing was committed. New downloads are about 70 MB, in `body/assets/motion/raw/cmu-asfamc/` and `body/assets/motion/raw/accad/`.

**Frame numbers** count from 0, as `mocap.amc()` returns them. The number inside the `.amc` file is one higher, and so is the BVH frame number used in `sport-motion.md`.

"Seen on stick figures" means I drew the joint positions and looked. It is not a test on our figure.

## A. Rock climbing

**Used in the end: CMU `01_11`, frames 2210 to 2748**, found after this report was written. It loops: he ends in the pose he starts in, one body length of wall higher, so he can climb without stopping. It is the same person on the same playground equipment.

**First pick: CMU `01_12`, two climbs.** It is a real person, but on playground equipment, not a climbing wall. From the drawings I judge it better than the ladder clip (`13_33`). Ranking: 1. `01_12`; 2. the ladder, `13_33` frames 150-700; a real wall would need AscendMotion (see Needs Fahran).

| | |
|---|---|
| Files (downloaded) | `cmu-asfamc/01_12.amc` (3.3 MB) + `01.asf` (7 KB) |
| Link | https://web.archive.org/web/2024id_/http://mocap.cs.cmu.edu/subjects/01/01_12.amc and `.../01/01.asf` (the live site did not respond) |
| Format, speed | ASF/AMC, 120 fps |
| Source's words | "playground - climb, pull up, dangle, sit, lower self to ground" |
| **Climb 1** | **frames 3440-3800** (3.0 s) |
| **Climb 2** | **frames 1790-2110** (2.7 s) |

- **What the body does (seen on stick figures and joint positions):** one hand reaches overhead, then the other, while the feet step up one at a time. The pelvis rises about 55 cm in each range, and each foot rises 1.0 to 1.3 m.
- **Limits:** each range starts near standing height, takes only a few hand and foot moves, and ends tucked high up. It is the start of a climb, not a loop.
- **Guessed:** what the person was holding, and where any wall was. We would add the wall and put holds where the hands and feet stop. I did not check how still they stay while planted.
- **Backup:** `01_14` ("climb, jump down, dangle, legs push off against"), frames 1200-1800: hanging from both hands with the legs swinging up in front. Less like climbing.
- **Not examined:** `01_01`, `01_04` to `01_08`, `01_10`, `01_11` and `01_13` were downloaded but not looked at. A better stretch may be in them.

## B. Football contact

There is **no recorded tackle** in anything free that I found. The pick is a composite of separate clips, so the moment of contact has to be staged by us.

| Part | File (downloaded) | Frames (120 fps) | Source's words | What it does (stick figures) |
|---|---|---|---|---|
| Carrier runs in and lowers the shoulder | `cmu-asfamc/127_29.amc` (168 KB) + `127.asf` | **0-77** to the hit; 130-208 to drive out | "Run Duck Underneath" | Running, drops head and shoulders, then drives up. At frame 77 the pelvis is at 70 cm: a deeper crouch than a real shoulder charge, so stop the dip around frame 50-60 or tone it down |
| Defender set | `cmu-asfamc/77_03.amc` (789 KB) + `77.asf` | 200-983 | "ready stance" | Knees bent, leaning forward, hands in front, nearly still |
| Defender knocked back | `cmu-asfamc/90_17.amc` (483 KB) + `90.asf` | 330-480 | "BannanaPeelSlip" (source spelling) | Feet fly up, lands on the back. Bigger than a real hit; may need toning down |

For a longer run-in, `16_35` (one running stride, see `sport-motion.md`) is already on disk.

**Arm reference for the carry:** `accad/Male2_C22_RunWithBox.bvh` (18 KB, **30 fps**, frames 0-24, a different performer), name "RunWithBox": a forward-leaning run at about 4.7 m/s with both arms held in front.

- **Guessed:** that "box" means both arms are carrying something (the data has no box). The arm tuck for a football, and any stiff arm, would be our edit.
- **Links:** CMU clips at `https://web.archive.org/web/2024id_/http://mocap.cs.cmu.edu/subjects/<subject>/<subject>_<trial>.amc`. ACCAD: https://accad.osu.edu/sites/accad.osu.edu/files/Male2_bvh.zip (7.2 MB, downloaded).

Other clips downloaded and looked at:

| Clip | Frames | What it is |
|---|---|---|
| `22_12` + `23_12` (243 KB and 241 KB, plus `22.asf`, `23.asf`) | 0-100 | The only two-person contact worth using: "A stumbles into B". A gentle bump, not a hit |
| `127_05` | 0-200 | "Run to Quick Stop", a braced stop |
| `143_22` | 180-420 | "Catch And Throw Football": deep bends and a throw-like motion, one person, not a ball carry |
| `79_91` | all | "football": standing almost still, moving the arms |
| `81_05`, `82_06` | 300-1200, 240-960 | Pushing something heavy: a low driving posture for blocking |
| `90_18` | 60-180 | "RugPullFall", a sideways collapse |
| `accad/Male1_C22_RunWithBox` | all 36 (30 fps) | Faster carry, 5.5 m/s, more upright |

Looked at and not useful: `22_17`/`23_17` (arm wrestling), `22_20`/`23_20` (threatening with a stool), `18_05`/`19_05` (pull by the elbow), `33`/`34` (not downloaded: throw and catch only).

## What the CMU index says

I searched an Internet Archive copy of the full motion list (2,347 rows read; not reconciled with the site's own total) for: push, shove, pull, bump, stumble, knock, fall, charge, dodge, duck, block, fight, wrestle, football, climb, hang, scramble, tackle, collision, hit, avoid, trip, punch, lunge, crouch, rush, stance, catch, boulder, ladder.

- No tackle, shove or charge.
- Pushing is of objects and swings, plus two-person pulling (`18_03` to `18_06`).
- Falls are mostly subject 90's acrobatic ones.
- Football is throwing and catching.
- Climbing is playground equipment, ladders, steps and stepstools. Nothing is listed as a wall.

**All new downloads:** CMU `01_01` to `01_14` (`01_09` was already there), `18_03`, `18_05`, `19_03`, `19_05`, `22_12`, `22_17`, `22_20`, `23_12`, `23_17`, `23_20`, `77_03`, `79_91`, `81_05`, `82_06`, `90_16`, `90_17`, `90_18`, `102_11`, `102_22`, `127_05`, `127_29`, `143_22`, `143_37` with their `.asf` files; ACCAD `Male1_bvh.zip`, `Male2_bvh.zip`, `Female1_bvh.zip` and eight clips taken out of them.

## Licences

| Source | Its own words | Non-commercial use | Publish our edit on a public site |
|---|---|---|---|
| [CMU](http://mocap.cs.cmu.edu/) | "This dataset of motions is free for all uses." and "may be copied, modified, or redistributed without permission." Also: you "may not resell this data directly" (quotes taken from `sport-motion.md`) | Yes | Yes |
| [ACCAD, Ohio State](https://accad.osu.edu/research/motion-lab/mocap-system-and-data) | "Open Motion Project by ACCAD/The Ohio State University is licensed under a Creative Commons Attribution 3.0 Unported License" | Yes | Yes, with credit and a note that we changed it |

## Checked and rejected

| Source | Licence | Why not |
|---|---|---|
| [LaFAN1](https://github.com/ubisoft/ubisoft-laforge-animation-dataset) (BVH, 30 fps; has push, stumble and fall) | CC BY-NC-ND 4.0: "You do not have permission under this Public License to Share Adapted Material." | Non-commercial: yes. **Publishing our edit: no** |
| [Bandai Namco](https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset) (BVH, 30 fps) | CC BY-NC 4.0 (both yes) | No climbing, pushing or falling content listed |
| [100STYLE](https://www.ianxmason.com/100style/) (BVH, 60 fps) | CC BY 4.0 (both yes) | Walking and running styles; no contact or climbing seen in the part of the list read |
| [SFU](https://mocap.cs.sfu.ca/) | "free for research purposes"; no commercial use | A portfolio is not clearly research, and the page says nothing about editing or republishing. Its climb (`0017_JumpAndRoll001`) is onto a platform |
| [The Way Up](https://zenodo.org/records/15196867) | CC BY 4.0 | Annotated video, not 3D motion (20.9 GB) |

Zenodo searches for "bouldering" and "sport climbing", and web searches for climbing and tackle motion capture, found no usable 3D data. The searches were not exhaustive. HDM05 was not retried.

## Needs Fahran

Nothing here was opened beyond what is stated. These are the only routes found to real wall climbing.

| Source | What it has | What it needs | Licence |
|---|---|---|---|
| [AscendMotion / ClimbingCap](http://www.lidarhumanmotion.net/data-ascendmotion/) | 22 climbers on 12 real walls; suit motion capture at 60 fps (from the [paper](https://arxiv.org/html/2503.21268v1)) | An email to the first author, which accepts their licence (from a search summary) | **Not read**: the server timed out. CC BY-NC-ND on arXiv is the paper's licence, not necessarily the data's |
| [CIMI4D](http://www.lidarhumanmotion.net/cimi4d/) | Rock climbing, suit plus laser scanner | Probably a request form | **Not read**: same timeout. A [form found by search](https://docs.google.com/forms/d/e/1FAIpQLSfAkOfiPS3tGy2MFgQAPRMIjRu8L6eBmGiqS-lHqPWSHbJmjA/viewform) says academic research only, no redistribution or modification, but it may not be CIMI4D's |
| [Mixamo](https://www.mixamo.com/) | Possibly climbing and football clips (not checked) | Adobe account and terms | Not read (the FAQ refused automated access) |

If asking AscendMotion, ask in writing whether edited motion may be shown on a public portfolio.

## Credits to show on the site

- "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."
- "Motion from the ACCAD Open Motion Project, The Ohio State University, CC BY 3.0. Modified."
