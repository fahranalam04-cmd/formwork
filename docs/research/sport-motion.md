# Recorded motion for the sport animations

Checked 22 December 2026. Files are in `body/assets/motion/raw/` (about 170 MB, not committed).

## Best clips

Files are inside `body/assets/motion/raw/`. Frame numbers are 0-based. Each range is one repetition (for climbing, one ascent), checked on a stick-figure drawing only.

| Sport | Best file | Whole file | Frames to use (fastest) | fps | Side | Why this one | Source and licence |
|---|---|---|---|---|---|---|---|
| Badminton, forehand clear | `multisensebadminton/Sub14_forehand_clear.npz` | 22.7 min, 150 clears | 41520-41656 (hand 41596) | about 63 | right hand | Expert player, strike rated good, clean data | [MultiSenseBadminton](https://doi.org/10.6084/m9.figshare.c.6725706.v1), CC0 |
| Golf, full swing | `cmu-bvh/64_10.bvh` | 4.7 s | 120-440 (hand 346) | 120 | right-handed* | Fastest of the ten full swings | [CMU](http://mocap.cs.cmu.edu/), "free for all uses" |
| Tennis, serve | `tennis-mocap/cferrero_Servicio.bvh` | 30 s | 2240-2400 (hand 2332) | 100 | right hand | Clear toss, wind-up, strike, follow-through | [Tennis-MoCap](https://github.com/jdpulgarin/Tennis-MoCap), CC BY-SA 3.0 |
| Tennis, forehand | `tennis-mocap/cferrero_Derecha.bvh` | 30 s | 266-420 (hand 320) | 100 | right hand | Full wide swing | [Tennis-MoCap](https://github.com/jdpulgarin/Tennis-MoCap), CC BY-SA 3.0 |
| Basketball, jump shot | `cmu-bvh/124_05.bvh` | 6.6 s | 260-500 (release about 413) | 120 | right hand | Named "Jump Shot"; crouch, jump, release, landing | [CMU](http://mocap.cs.cmu.edu/), "free for all uses" |
| Football (soccer), kick | `cmu-bvh/10_05.bvh` | 3.6 s | 230-350 (foot 300) | 120 | right foot | Fastest foot of the two tried | [CMU](http://mocap.cs.cmu.edu/), "free for all uses" |
| Running, one stride | `cmu-bvh/16_35.bvh` | 1.4 s | 60-156 (right foot 131) | 120 | both | Starts and ends in the same pose | [CMU](http://mocap.cs.cmu.edu/), "free for all uses" |
| Swimming, freestyle | `cmu-bvh/126_11.bvh` | 15.2 s | 163-420 (right hand 335) | 120 | both arms | Legs move as well as arms | [CMU](http://mocap.cs.cmu.edu/), "free for all uses" |
| Climbing (ladder) | `cmu-bvh/13_33.bvh` | 12.5 s | 150-700 | 120 | n/a | Steady climb upwards | [CMU](http://mocap.cs.cmu.edu/), "free for all uses" |

\* Golf: both hands move at the same speed, so handedness is judged from the drawing.

| Sport | Backup file | Frames | How sure of the best clip |
|---|---|---|---|
| Badminton | `Sub19_forehand_clear.npz` | 47810-47938 | Good |
| Golf | `64_01.bvh` | 130-440 | Good |
| Tennis | `adorozco_Servicio.bvh` | 1940-2180 | Very good (serve), good (forehand) |
| Basketball | `124_03.bvh` | 420-560 (release about 499) | Good |
| Football | `10_01.bvh` | 540-650 | Very good |
| Running | `09_01.bvh` | 1-87 | Very good |
| Swimming | `125_06.bvh` (legs barely move) | 2500-2700 | Good, but acted on dry land |
| Climbing | `01_09.bvh` (playground, mixed) | 700-1900 | Weak |

**Volleyball, rowing, ice hockey, rugby, wrestling: nothing usable found** in the sources checked (the CMU index, the SFU file list, and searches of Zenodo, figshare and the web). HDM05 could not be checked because its site refused the request.

Things to know:

- **Golf** is a gentle swing. The wrist peaks near 4.6 m/s, so it may need speeding up.
- **Swimming** was acted on dry land. The body is horizontal and it reads as front crawl, but there is no water.
- **Climbing** is only a ladder or steps. Nothing here looks like rock climbing.
- **Badminton** is a clear, not a smash. The dataset only has forehand clear and backhand drive. It has no racket or shuttle. Tennis-MoCap also has overhead smash files (`*_Remate.bvh`, not downloaded or checked) that could be tried for a smash.
- **Basketball:** release frames are taken from the top of the jump, not measured from a ball.
- **Rowing:** CMU 79_95 is a standing arm mime with no leg drive, so it was rejected.
- **Rugby and wrestling:** CMU only has an American football throw and arm wrestling (judged from the index text).

## Licences (the source's own words)

- **CMU** (golf, basketball, football, running, swimming, climbing): "This dataset of motions is free for all uses." FAQ: "The motion capture data may be copied, modified, or redistributed without permission." The home page also says you "may not resell this data directly, even in converted form", and asks for this credit: "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217." [Site](http://mocap.cs.cmu.edu/) (read through the Internet Archive because the site did not respond). BVH copies are from [una-dinosauria/cmu-mocap](https://github.com/una-dinosauria/cmu-mocap), cgspeed conversion.
- **MultiSenseBadminton:** figshare marks the data archives **CC0**. [Collection](https://doi.org/10.6084/m9.figshare.c.6725706.v1), [paper](https://doi.org/10.1038/s41597-024-03144-z) (Seong et al., Scientific Data 2024). Cite it anyway.
- **Tennis-MoCap:** "Creative Commons Attribution-ShareAlike 3.0 Unported". Credit Pulgarin-Giraldo et al. (2017). Share-alike means our edited versions of these clips must be shared under the same licence. [Repository](https://github.com/jdpulgarin/Tennis-MoCap).
- Spare, not downloaded: University of Bath tennis serves, **CC BY 4.0**, 22 serves as raw markers in MAT files, 21 MB. [Page](https://researchdata.bath.ac.uk/1454/).

## File formats

**CMU BVH** (`cmu-bvh/`)
- Y is up. Frame 0 is an added T-pose, so skip it.
- Units are not metres. Multiply by 0.05644 (checked against bone lengths in the ASF).
- 120 fps.
- Joints: `Hips, LHipJoint, LeftUpLeg, LeftLeg, LeftFoot, LeftToeBase, RHipJoint, RightUpLeg, RightLeg, RightFoot, RightToeBase, LowerBack, Spine, Spine1, Neck, Neck1, Head, LeftShoulder, LeftArm, LeftForeArm, LeftHand, LeftFingerBase, LeftHandIndex1, LThumb`, and the same on the right.

**CMU ASF + AMC** (`cmu-asfamc/`, original format)
- The `.asf` is one skeleton per subject; the `.amc` holds joint angles for one trial.
- Y is up. Metres = value / 0.45 x 0.0254.
- The `.amc` has no frame rate; it is 120 fps. AMC frame number N (counting from 1) is BVH frame N.
- Joints: `root, lhipjoint, lfemur, ltibia, lfoot, ltoes, (r...), lowerback, upperback, thorax, lowerneck, upperneck, head, lclavicle, lhumerus, lradius, lwrist, lhand, lfingers, lthumb, (r...)`.
- Each bone has its own `axis` pre-rotation and `dof` order; both must be applied.
- Frame counts match the BVH files, and hand-speed curves agree (correlation 0.94 or better).

**Tennis BVH** (`tennis-mocap/`)
- Y is up, centimetres, 100 fps, no T-pose frame. Each file is 30 seconds with several strokes.
- Joints: `Hips, Chest, Neck, Head, LeftCollar, LeftShoulder, LeftElbow, LeftWrist, LeftHip, LeftKnee, LeftAnkle`, and the same on the right. No fingers or toes.
- "Servicio" is serve, "Derecha" is forehand.

**Badminton NPZ** (`multisensebadminton/`)
- Cut from each player's forehand-clear HDF5: `global_position` (N x 63, centimetres, Y up), `quaternion` (N x 84, local, w first), `Euler_angle` (N x 63, local), `time_s` (Unix seconds).
- 21 joints in this order: hip, right up leg, right leg, right foot, left up leg, left leg, left foot, spine, spine1, spine2, neck, neck1, head, right shoulder, right arm, right forearm, right hand, left shoulder, left arm, left forearm, left hand.
- The stored data runs at about 63 samples per second inside a stroke, although the paper says 96. Use `time_s`; the recording has gaps of up to 24 s.
- It is from a body suit (inertial sensors), so position can drift and feet may slide.
- `*_strokes.csv` gives each stroke's start and end time and quality ratings. Avoid Sub19 stroke 79, which has a speed spike that looks like a glitch.

## Other badminton data

| Dataset | Verdict |
|---|---|
| [BadmintonGRF](https://arxiv.org/html/2605.01876v1) | Needs the owner. The public part (CC BY-NC 4.0) is pose estimated from video, not mocap. The Vicon C3D files need an approved application and a no-redistribution agreement |
| FineBadminton | Rejected: a search summary says raw motion files are under controlled access (not opened) |
| [Kaggle badminton shots](https://www.kaggle.com/datasets/dylanyves/motion-data-for-badminton-shots) | Rejected: joint positions estimated from broadcast video, noisy; download needs a Kaggle account |

## Needs the owner

Nothing below was opened past the public page, or accepted.

| Source | What it would add | What it needs |
|---|---|---|
| [Mixamo](https://www.mixamo.com/) | Possibly more sport clips (not checked) | Adobe account and terms; raw files may not be redistributed |
| [AMASS](https://amass.is.tue.mpg.de/) | Large collection (includes CMU) | Sign-up; research licence that bans putting data online |
| [Wearlab beach volleyball](https://ieee-dataport.org/open-access/wearlab-beach-volleyball-serves-and-games) | Volleyball serves from wearable sensors (may not give a full skeleton) | IEEE DataPort login |

Also not used: [HDM05](https://resources.mpi-inf.mpg.de/HDM05) (listed as CC BY-SA 3.0; site refused the request) and [SFU mocap](https://mocap.cs.sfu.ca/) ("free for research purposes", no commercial use; its file list has none of the missing sports).
