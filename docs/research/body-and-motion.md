# Body, muscles, motion, retargeting, delivery

Research date: 2026-12-21. Web research only; no model, dataset or binary was downloaded on purpose (one Adobe terms PDF was cached by the fetch tool), and no licence was accepted.
"(inferred)" marks my own reasoning. GitHub files were read through the GitHub API. Licence points are a reading, not legal advice.

## 0. Bottom line

- A GLB served by a website is a file visitors can download. Any licence that bans standalone redistribution or making the data available is a risk or a blocker. CC0 and Apache-2.0 are the clean choices.
- **Body:** Meta's MHR (Apache-2.0) is the recommended figure. MakeHuman/MPFB (CC0 assets) is the fallback.
- **Muscles:** do not ship anatomical meshes. Paint your own muscle-region IDs on the one skinned figure.
- **Motion:** no source found that is free, redistributable and covers gym lifts. Options: film yourself and recover the motion, or buy a pack. No source checked had a lat pulldown clip.
- **Deadline:** Z-Anatomy's licence document puts models and code **shared from 2027** under a **non-commercial** licence, eleven days from today.
- **Prior art:** [anatomy-explorer](https://github.com/ArianArsenal/anatomy-explorer) already does click-a-muscle and exercise highlighting in three.js on a static body. The animated figure and the user-motion correction are what would set this project apart.

## 1. Body and rig

| Model | Licence (exact name) | Ship mesh in a website? | Size | Rig | Verdict |
|---|---|---|---|---|---|
| [MHR](https://github.com/facebookresearch/MHR) | Apache License, Version 2.0 ([LICENSE](https://github.com/facebookresearch/MHR/blob/main/LICENSE)) | Yes, keep the licence notice (inferred from Apache §4) | Vertices per LOD 0–6: 73,639 / 18,439 / 10,661 / 4,899 / 2,461 / 971 / 595 ([paper](https://arxiv.org/html/2511.15586)) | 127 joints, 45 identity + 72 face blendshapes, [glTF export script](https://github.com/facebookresearch/MHR/blob/main/tools/mhr_export/README.md) | **Recommended** |
| [MakeHuman / MPFB](https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.md) | Code GPLv3; assets "CC0 1.0 Universal"; the team claims nothing over exports | Yes | MakeHuman-derived mesh: 13,718 vertices, 13,710 quads ([Anny paper](https://arxiv.org/html/2511.03589)) | Ships `default`, `game_engine`, `mixamo`, `mixamo_unity`, `cmu_mb` and Rigify rig files ([folder](https://github.com/makehumancommunity/mpfb2/tree/master/src/mpfb/data/rigs)) | **Fallback.** Blender add-on |
| [Anny](https://github.com/naver/anny) | Code "Apache License, Version 2.0"; MakeHuman data "CC0 1.0 Universal" | Yes for the default topology. **Its `smplx` topology is non-commercial** | 13,718 vertices, 13,710 quads, 163 bones ([paper](https://arxiv.org/html/2511.03589)); default rig 104 bones (README) | PyTorch model; no glTF exporter seen | Good, but more work than MHR for the web |
| [SOMA-X](https://github.com/NVlabs/SOMA-X) (not on your list) | Apache-2.0 code; [data-assets page](https://github.com/NVlabs/SOMA-X/blob/main/docs/data_assets.md) states no licence for the assets | Check the asset licence first | Mid LOD 18,056 vertices / 36,108 triangles; low 4,505 / 9,006 | 78 joints; can use MHR or Anny bodies | Watch, relevant for video motion |
| SMPL | "Software Copyright License for non-commercial scientific research purposes" ([text](https://smpl.is.tue.mpg.de/modellicense.html)) | **No** ("shall not be copied, shared, distributed") | – | – | Exclude |
| SMPL-X | Same family ([text](https://smpl-x.is.tue.mpg.de/modellicense.html)) | **No** | – | – | Exclude |
| SKEL | Same family ([text](https://skel.is.tue.mpg.de/license.html)) | **No** | – | – | Exclude |
| SMPL-Body (subset) | "SMPL-BODY Creative Commons License", CC BY 4.0 ([text](https://smpl.is.tue.mpg.de/bodylicense.html)) | Yes with attribution; excludes shape blendshapes; page mentions patents on the full model | – | – | Not worth the confusion |
| Mixamo characters | Adobe terms + [Mixamo Additional Terms](https://wwwimages2.adobe.com/content/dam/cc/en/legal/servicetou/Mixamo-Addl-Terms-en_US-20210623.pdf) | Unclear. See §3 | Not checked | Mixamo humanoid | Avoid for the shipped mesh |
| [Quaternius Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html) | CC0 per pack page. Other packs may use "[Quaternius Asset License (QAL) v1.0](https://quaternius.com/license.html)", which bans standalone redistribution | Yes (this pack) | About 13k triangles | Humanoid | Clean; stylised game look |
| Ready Player Me | – | – | – | – | **Dead.** Services wound down 31 Jan 2026 ([TechCrunch](https://techcrunch.com/2025/12/19/netflix-acquires-gaming-avatar-maker-ready-player-me/)) |
| Blender Studio Human Base Meshes | CC0 **per search snippets only**; official pages returned 403 | Probably | [80.lv](https://80.lv/articles/human-base-meshes-a-new-free-asset-pack-by-blender): 17 assets, realistic and stylised; no polycounts | No rig mentioned | Would need rigging |

MHR caveats:
- The glTF export **drops pose correctives**: 1–4 mm average error on random poses, up to 1–5 cm near strongly bent joints ([export README](https://github.com/facebookresearch/MHR/blob/main/tools/mhr_export/README.md)). Check elbows and knees at the bottom of a squat and the top of a curl.
- The export needs PyMomentum. Per the [README](https://github.com/facebookresearch/MHR), pip wheels cover Python 3.12/3.13, and CI includes Windows.
- The exporter writes 117 morph targets. Strip them after fixing one body shape (inferred).
- Release assets are large (LOD1 about 24 MB, all about 199 MB); the shipped GLB is what you build from them.
- UV layout was not checked. The vertex-ID method below does not need it.

## 2. Muscles

### 2.1 Anatomical sources

| Source | Licence | Content | Weight |
|---|---|---|---|
| [BodyParts3D](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html) | "Creative Commons Attribution 4.0 International" (page last updated 2025/02/27). **No share-alike** on the current official page | Separate named OBJ parts; muscle count not stated | [Downloads](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html): 136 MB (IS-A), 62 MB (PART-OF) |
| [Z-Anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy) | Repo README: CC BY-SA 4.0. [Licence document](https://docs.google.com/document/d/1peWW_7IiVgTTAwcI_auv38YSJ6qGWRuTMxzzhkRpXIk/edit) linked from License.txt: "CC-BY-SA 4.0 (Before 2027) or CC-BY-NC-SA 4.0 license (From 2027)" | Blender atlas derived from BodyParts3D; includes **NC** references (inner ear CC BY-NC-SA 4.0, kidney CC BY-NC 4.0) | Z-Anatomy.zip 87 MB |
| Open3D Model (AnatomyTOOL) | CC BY-SA per search snippet only; the site returned 503 | Not verified | Not verified |
| [MyoSim](https://github.com/MyoHub/myo_sim) | Apache-2.0 | 416 muscle actuators full body, but muscles are **line paths through sites** ([tendon XML](https://github.com/MyoHub/myo_sim/blob/main/myo_sim/models/arm/assets/myoarm_r_tendon.xml)), not surfaces | Not useful for clicking (inferred) |
| [OpenSim models](https://github.com/opensim-org/opensim-models) | No repo licence detected | Simulation models (.osim) | Not useful here (inferred) |

Measured web ports:
- [BodyExplorer](https://github.com/JohanBellander/BodyExplorer): 467 structures, about 4,000 faces each, `anatomy.glb` 25 MB.
- [anatomy-explorer](https://github.com/ArianArsenal/anatomy-explorer): Z-Anatomy cut from about 7M triangles / 128 MB to 1.8M / 15 MB with glTF-Transform and meshoptimizer; muscle layer 4 MB.

Both are static bodies. Skinning hundreds of anatomical meshes so they deform believably through a squat is a large rigging job (inferred). Too heavy for this product.

Share-alike reach (inferred): adapted meshes, and probably a region texture baked directly from CC BY-SA geometry, stay BY-SA. Your app code does not. Painting your own regions while looking at an atlas as reference copies no geometry. If you want real anatomy for a detail view, start from BodyParts3D directly (CC BY 4.0).

### 2.2 Clickable, highlightable muscles on an animated figure

| Method | How | For | Against |
|---|---|---|---|
| **Per-vertex muscle ID** (recommended) | Integer attribute such as `_FEATURE_ID_0`; shader compares it with `selected` / `error` uniforms | One mesh, one draw call, deforms for free, needs no UVs, same uniform drives the red highlight | Borders follow mesh edges; a low LOD gives jagged borders. IDs must not interpolate across a border: use `flat` interpolation, split border vertices or per-muscle weights (inferred) |
| UV ID-mask texture | ID texture sampled in the fragment shader | Crisp borders at any mesh density | Needs good UVs; must be lossless with nearest filtering, since lossy compression corrupts IDs (inferred) |
| Separate skinned mesh per muscle | Each muscle its own object | Trivial picking, can peel layers | Many draw calls, seams, weight painting per muscle |
| Decals | [three.js decals example](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_decals.html) | Quick markers | Projected onto a static surface; poor on a deforming skin (inferred) |

Implementation facts:
- three.js raycasts posed skinned meshes: positions go through skinning ([Mesh.js](https://github.com/mrdoob/three.js/blob/dev/src/objects/Mesh.js)). Recompute the bounding sphere after the pose changes, or hits can be missed ([SkinnedMesh docs](https://threejs.org/docs/pages/SkinnedMesh.html)). Read the hit face's vertex ID.
- Alternative: render IDs to a 1×1 target ([GPU picking example](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_interactive_cubes_gpu.html)).
- [GLTFLoader](https://github.com/mrdoob/three.js/blob/dev/examples/jsm/loaders/GLTFLoader.js) passes custom attributes through, lower-cased (`_feature_id_0`), Draco path included.
- `gltfpack` **discards** unknown attributes but keeps `_ID`, `_BATCHID`, `_FEATURE_ID_n` ([README](https://github.com/zeux/meshoptimizer/blob/master/gltf/README.md)).
- MHR has a [segmentation example](https://github.com/facebookresearch/MHR/blob/main/tools/mhr_create_segmentation/example.py) that groups by joint: useful as a starting mask, but it gives body parts, not muscles.
- MHR's topology is fixed per LOD, so paint once. Repaint or transfer if you change LOD (the repo ships LOD mappings).
- Deep muscles (rotator cuff, erector under lats) cannot be shown on a surface map. Show the nearest surface region, or add a static anatomy inset.
- Start with about 16–20 gym muscle groups per side (inferred).

## 3. Exercise motions

### 3.1 Coverage

Y = verified present, N = verified absent from the list seen, ? = could not verify.

| Exercise | [Fab Gym Animation Pack](https://www.fab.com/listings/39841328-c98e-4d8d-b7fd-951cc0f17c00?lang=en) ($19.99) | [CMU index](https://github.com/una-dinosauria/cmu-mocap/blob/master/cmu-mocap-index-text.txt) | Fit3D | Mixamo | Quaternius UAL |
|---|---|---|---|---|---|
| Lat pulldown | N | N | ? | ? | ? |
| Squat | Y (barbell) | Y, bodyweight (13_29, 22_14) | ? | ? | ? |
| Deadlift | Y (barbell) | N ("lifting up", "weight lifting" 79_93 unclear) | ? | ? | ? |
| Bench press | Y | N | ? | ? | ? |
| Overhead press | Y (barbell shoulder press) | N | ? | ? | ? |
| Biceps curl | Y | N | ? | ? | ? |
| Triceps extension | Y (plus pushdown) | N | ? | ? | ? |
| Row | Y (dumbbell) | "rowing" 79_95, probably not a gym row | ? | ? | ? |
| Lunge | Y | Y (144_11 to 144_18) | ? | ? | ? |
| Push-up | Y | N ("vertical pushups" 88_02 only) | ? | ? | ? |

CMU was checked by keyword search of the index. Quaternius' [animation library](https://quaternius.com/packs/universalanimationlibrary.html) (CC0, 120+) does not list its clips in full; no gym lift is named.

### 3.2 Licences

- **Fit3D** ([legal](https://fit3d.imar.ro/legal)): non-commercial research, education or artistic use; no redistribution, "may not be reproduced, modified and/or made available in any form to any third party". **Cannot ship.** It has 47 exercises ([page](https://fit3d.imar.ro/fit3d)).
- **AMASS** ([licence](https://amass.is.tue.mpg.de/license.html)): "Dataset Copyright License for non-commercial scientific research purposes"; same ban. **Cannot ship.**
- **FLAG3D**: signed research-only agreement per search snippet; not opened. Treat as unusable.
- **CMU**: the official site timed out. The [cgspeed BVH READMEFIRST](https://github.com/una-dinosauria/cmu-mocap/blob/master/READMEFIRST.txt) quotes it: "This data is free for use in research and commercial projects worldwide", and says CMU places no restrictions on the original dataset. Usable, but almost no gym coverage.
- **Mixamo**: helpx FAQ returned 403. A [community FAQ post](https://community.adobe.com/questions-696/mixamo-faq-licensing-royalties-ownership-eula-and-tos-589400) (2022; author not identified as Adobe staff) says royalty-free commercial use, and "the only thing you can't do is distribute the raw character and animation files". The [Additional Terms](https://wwwimages2.adobe.com/content/dam/cc/en/legal/servicetou/Mixamo-Addl-Terms-en_US-20210623.pdf) ban using anything derived from the service to train, test or improve ML systems. Adobe's [General Terms](https://www.adobe.com/legal/terms.html) say Content Files may not be distributed "on a stand-alone basis, outside of the End Use"; that Mixamo assets count as Content Files is my inference. A loose GLB on a public URL is close to a raw file (inferred). Also do not feed Mixamo clips into a form-scoring model.
- **Fab** ([EULA summary](https://www.fab.com/eula)): may distribute inside a Project; no standalone redistribution. A web app's fetchable GLB is a grey area (inferred): ship clips merged into your own figure GLB, do not commit source files to a public repo, and read the full EULA and the listing's licence tier (not shown on the page) before buying.
- **Other shops** (Anderson Rohr free fitness pack, AnimPacks, seen in search): terms not found.
- [desk-break](https://github.com/shlomorsh/desk-break): MIT, 435 clips on a mannequin, but its categories are stretches and desk moves, not barbell lifts. Its method (poses written as joint angles in JSON, built by script) is a good template for hand authoring.

### 3.3 Film it yourself

| Tool | Licence | Output | Notes |
|---|---|---|---|
| [SAM 3D Body](https://github.com/facebookresearch/sam-3d-body) | "SAM License" ([text](https://github.com/facebookresearch/sam-3d-body/blob/main/LICENSE)) | **MHR parameters**, per image | Checkpoints are gated (request access). Per image: expect jitter (inferred). Licence excludes military/weapons uses. The demo falls back to CPU without CUDA ([demo.py](https://github.com/facebookresearch/sam-3d-body/blob/main/demo.py)); memory and speed needs are not stated in the [install guide](https://github.com/facebookresearch/sam-3d-body/blob/main/INSTALL.md) |
| [GEM-X](https://github.com/NVlabs/GEM-X) | Code Apache-2.0 with exceptions; weights "NVIDIA Open Model License Agreement" ([card](https://huggingface.co/nvidia/GEM-X)) | SOMA motion from video, temporal | SOMA to MHR conversion needed; CUDA GPU |
| [MediaPipe Pose Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker) | Repo Apache-2.0 | 33 keypoints, world coordinates in metres, hip origin | Runs in the browser; keypoints only |
| [GVHMR](https://github.com/zju3dv/GVHMR/blob/main/LICENSE) | "GVHMR Project Registration License (PRL) v1.0" | SMPL-based | Needs SMPL files under their own licence. Avoid |
| [WHAM](https://github.com/yohanshin/WHAM) | MIT code | SMPL-based | Same SMPL problem. Avoid |

Monocular recovery of bench press and rows (occlusion, lying down, equipment) is likely to be the weakest (inferred). Test those first. Barbells, benches and cables are props you must model and attach to the hands yourself.

## 4. Retargeting

**Design: one skeleton as the canonical format.** Convert every source offline to per-joint rotations plus root translation on the shipped figure. The browser then only plays clips. "Your motion" and "corrected motion" are two clips on two instances of the same GLB.

| Input | Route |
|---|---|
| Body-model parameters (SAM 3D Body) | Already MHR, so no skeleton mapping. But each frame returns its own `scale_params`, `shape_params` and `mhr_model_params` ([estimator](https://github.com/facebookresearch/sam-3d-body/blob/main/sam_3d_body/sam_3d_body_estimator.py)), and the last is pose followed by bone scales ([head](https://github.com/facebookresearch/sam-3d-body/blob/main/sam_3d_body/models/heads/mhr_head.py)). Keep the pose part, substitute your figure's fixed scales and shape, then run the [glTF exporter](https://github.com/facebookresearch/MHR/blob/main/tools/mhr_export/README.md). Feet and hand-to-bar contact may then need IK (inferred) |
| Authored or bought clips | Blender retarget to the MHR skeleton, or three.js [`SkeletonUtils.retargetClip`](https://threejs.org/docs/pages/module-SkeletonUtils.html) (name map, hip, scale, per-bone offsets; [example](https://github.com/mrdoob/three.js/blob/dev/examples/webgpu_animation_retargeting.html)) |
| Live 3D keypoints in the browser | Your own swing/IK solver. [Kalidokit](https://github.com/yeemachine/kalidokit) is **deprecated** (MIT) but readable |

Libraries:
- [three-vrm](https://github.com/pixiv/three-vrm) (MIT, active) has a [Mixamo-to-VRM retarget example](https://github.com/pixiv/three-vrm/tree/dev/packages/three-vrm/examples/humanoidAnimation) showing the rest-pose correction maths. [VRM's humanoid](https://github.com/vrm-c/vrm-specification/blob/master/specification/VRMC_vrm-1.0/humanoid.md) bone map is a sensible naming standard if you go the MPFB route.
- [ossos](https://github.com/sketchpunklabs/ossos) (MIT, last push 2025-11) and [retargeting-threejs](https://github.com/upf-gti/retargeting-threejs) (Apache-2.0, last push 2026-04) exist; I did not evaluate quality.
- Forum reports of twisted or inverted results with `retargetClip` exist (seen in search, not checked against the current release).

Known problems and fixes:
- **Jitter:** [1€ filter](https://github.com/casiez/OneEuroFilter) for live data; offline, smooth in both directions to avoid lag (inferred).
- **Twist:** joint positions fix a bone's swing, not its roll. [HybrIK](https://arxiv.org/abs/2011.14672) solves swing from 3D joints and needs image cues for twist. Keypoint-only forearm pronation (curl grip) will be unreliable (inferred). Body-model regressors avoid most of this.
- **Limb length:** transfer rotations, never positions; scale root translation by hip height (the three-vrm example does this).
- **Foot sliding and floor penetration:** detect contacts and pin feet with IK; see [Rempe et al.](https://arxiv.org/pdf/2007.11678). For gym lifts, simply locking both feet often works (inferred).
- **Comparing to "correct":** align the two clips by rep phase, not time, and compare joint angles, not positions (inferred).

## 5. Delivery

- Use GLB. **Meshopt** over Draco: it compresses geometry, morph targets and keyframe animation ([glTF-Transform CLI](https://github.com/donmccurdy/glTF-Transform/blob/main/packages/cli/README.md), [extension](https://github.com/KhronosGroup/glTF/blob/main/extensions/2.0/Khronos/KHR_meshopt_compression/README.md), status Release Candidate; `EXT_meshopt_compression` also loads in three.js). Draco covers triangle primitive data only ([spec](https://github.com/KhronosGroup/glTF/blob/main/extensions/2.0/Khronos/KHR_draco_mesh_compression/README.md)), so clips stay uncompressed.
- **KTX2** ([Khronos artist guide](https://github.com/KhronosGroup/3D-Formats-Guidelines/blob/main/KTXArtistGuide.md)): ETC1S for flat or monochrome colour, UASTC for normal and packed maps. A flat-shaded mannequin may need no textures at all.
- **Budgets** ([Khronos 3D Commerce publishing targets](https://github.com/mlimper/3DC-Asset-Creation/blob/main/asset-creation-guidelines/full-version/sec99_PublishingTargets/PublishingTargets.md), e-commerce, not games): mobile AR / 3D web view 3 MB, 150,000 triangles, under 20 draw calls, 2K. Desktop web 3 MB, 250,000.
- Suggested (inferred): figure 20–40k triangles (MHR LOD1 is about 37k, LOD2 about 21k, assuming two triangles per vertex), under 10 draw calls, clips lazy-loaded per exercise, figure under 3 MB. Two figures on screen doubles skinning cost; test on a real phone.

## 6. Recommendation

### Recommended path: MHR

| Step | Work | Blender? |
|---|---|---|
| 1 | Pick one identity; export MHR LOD1 or LOD2 with the glTF script; drop morph targets | No |
| 2 | Paint muscle IDs into a vertex attribute; matte mannequin material | **Yes** (or write your own painter) |
| 3 | Picking and highlight shader in three.js | No |
| 4 | Film correct-form reps; SAM 3D Body to MHR params; smooth, pin feet, loop | Optional for cleanup (recommended) |
| 5 | User video: the same offline pipeline, precomputed clips | No |
| 6 | Meshopt compression with `gltfpack` (keeps `_FEATURE_ID_n`); glTF-Transform's handling of custom attributes was not verified | No |

Why: one topology and one skeleton serve picking, authored motion and video replay, and the reference and user motions come from the same pipeline, so they compare fairly.

**Where a visitor's video is processed.** This path precomputes every clip, so it covers only videos the developer processes (a demo of "your motion vs corrected"). If visitors must upload their own video, choose one: (a) a GPU backend running SAM 3D Body, with hosting cost and privacy duties; or (b) MediaPipe in the browser plus your own keypoint-to-MHR solver, which then sits on the critical path of this route too (inferred). Decide this first.

Test before committing (a one-day style spike, in this order): (a) export the MHR GLB and load it in three.js; (b) SAM 3D Body on one squat clip, including whether the machine or a cloud notebook can run it and whether access is granted; (c) elbow and knee deformation without correctives.

### Fallback: MPFB (CC0) figure + browser MediaPipe + authored clips

MPFB character with its `game_engine` or `mixamo` rig (Blender required at every asset step), same vertex-ID highlighting, clips hand-keyed or bought from Fab, user motion from MediaPipe with your own IK. All in-browser and no gated weights; lower motion quality and more retargeting work.

**Blender is needed for either path.** It is not installed now.

## Licence traps

1. **SMPL, SMPL-X, SKEL:** non-commercial research, no redistribution. They hide inside video-to-motion tools (GVHMR, WHAM) and as options in Anny and SOMA-X. MHR ships SMPL conversion tools: do not use them.
2. **Anny** `smplx` topology is non-commercial; its README warns the "free install may download non-commercial only assets when needed".
3. **Z-Anatomy** moves to CC BY-NC-SA from 2027 per its licence document, while its README still says BY-SA 4.0. It also bundles NC-licensed references. If you want the BY-SA version, record the exact commit before 1 January (CC licences already granted are irrevocable, inferred application to this case).
4. **BodyParts3D attribution conflicts:** the official page says CC BY 4.0; Z-Anatomy and BodyExplorer still cite CC BY-SA 2.1 Japan. Take files from the official archive and attribute as it asks.
5. **Share-alike** (Z-Anatomy, Open3D) sticks to adapted meshes.
6. **Fit3D, AMASS, FLAG3D:** no shipping clips, including retargeted ones. Fit3D and AMASS allow "artistic" or "education" use but still ban making data available.
7. **Mixamo:** no raw-file distribution; no ML use of anything derived.
8. **Fab / marketplace packs:** standalone redistribution banned; a public repo or bare GLB can breach it.
9. **Quaternius** is CC0 or QAL depending on the pack. Check each.
10. **GPLv3** covers MPFB code, not its exports.
11. **SAM License** and **NVIDIA Open Model License** are custom licences, not open source; read them before accepting. GEM-X weight terms were read from the model card only.
12. **Your own videos:** get consent from anyone else who appears, and do not commit raw footage (inferred).

## Could not reach or verify

- 403: Adobe Mixamo FAQ on helpx; blender.org demo files, developer.blender.org, Blender wiki, devtalk; CGChannel. So the Blender base-mesh licence is from snippets only.
- 503: anatomytool.org (Open3D model) pages.
- Timeout: mocap.cs.cmu.edu.
- 404: Fit3D `/license` (used `/legal`), AnimPacks pack and licence pages.
- Gated, not entered: Mixamo library (exercise coverage unknown), Fit3D files (exercise names unknown), SAM 3D Body checkpoints.
- Not measured: GPU memory and speed needs of SAM 3D Body and GEM-X, MHR triangle counts and UVs, motion quality on gym lifts, compressed size of an MHR GLB.
- WebFetch summarises pages through a small model. Re-read the primary text of any licence before relying on it.
