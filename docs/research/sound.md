# Sound for the site: research and source recordings

Nothing here has been listened to. Files were picked by name and by measurement only, so audition them before use.

Tags: **[read]** = I opened the page. **[summary]** = seen only in a search result summary; check before relying on it. **[mine]** = my own judgement, no source.

## 1. Findings

### What feels premium rather than annoying
- Frequent sounds should be "simple and understated" and tolerate repetition. Sound "isn't usually suitable" for actions performed frequently. Infrequent "hero" moments can carry the big sound; decorative sound should be rare. [read] [Material: applying sound](https://m2.material.io/design/sound/applying-sound-to-ui.html)
- Apple: interface sounds are "unobtrusive and repeatable", far quieter than notifications, and silence matters as much as sound. Test by living with a sound for about a week. Strip leading silence; fade the end. Vary by context (keyboard keys differ, and get slightly quieter when you type faster). A 10 ms shift against haptics can be felt. No length or level numbers. [read] [WWDC17 803](https://developer.apple.com/videos/play/wwdc2017/803)
- Shopify: short sounds up to 250 ms, long ones up to 1 s. [summary; the URL now redirects] [Polaris sounds](https://polaris-react.shopify.com/design/sounds)
- Variation: rotate several takes and never repeat the last one; randomise volume and pitch a little. Godot's docs define these controls (e.g. ±3 dB) but do not recommend values. [read] [Godot AudioStreamRandomizer](https://docs.godotengine.org/en/stable/classes/class_audiostreamrandomizer.html). Game hits that fire often should be trimmed to a few hundred ms. [read] [Violet Recording](https://violetrecording.com/how-to-make-impact-sounds/)
- Nielsen Norman: I found nothing on web interface sound, only [voice-interface earcons](https://www.nngroup.com/articles/audio-signifiers-voice-interaction/) [summary].

### What good WebGL sites do
- [igloo.inc](https://awwwards.com/igloo-inc-case-study.html) (Awwwards Site of the Year 2024): an outside studio supplied music and effects, synced to the particle movement; the intro is rendered live and flows into the site. The case study says nothing about a mute control or entry gate. [read]
- [DKTON](https://tympanus.net/codrops/2026/11/12/dkton/) (a sound designer's site): "Enter the experience", with or without sound; a riser on entry; handover under 2 s; Escape skips; choice saved; gate waits for the audio engine; one master output and one mute; audio stops in hidden tabs; voice limits stop stacking; small clicks synthesised live. [read]
- Active Theory, Resn: no source found on their site sound. Lusion: only a remark that sound helps smooth transitions [summary].

### Browser and accessibility rules
- Web Audio is blocked until the visitor interacts. Create or `resume()` the AudioContext inside the gesture; Chrome's post advises using `click`. [read] [Chrome autoplay](https://developer.chrome.com/blog/autoplay), [MDN autoplay](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay)
- So: make "Press Enter" a real button that also works by click and tap (phones have no Enter key). [mine]
- [WCAG 1.4.2](https://www.w3.org/WAI/WCAG22/Understanding/audio-control.html) (Level A): audio that starts automatically and lasts over 3 s needs pause/stop or its own volume control. Sound started by a clearly labelled button is exempt. [read] Show the sound toggle from the first screen anyway, and label the entry "with sound". [mine]

### Loudness
- No web-interface loudness standard found.
- Nearest reference: Sony's game targets, about -24 LUFS console and -18 LUFS portable (±2), true peak max -1 dBTP. [summary] Meta asks -16 to -18 LUFS for VR. [summary] [Meta meter docs](https://developers.meta.com/horizon/documentation/unity/audio-loudness-meter-overview/)
- Starting mix [mine]: master peaks at or below -1 dBFS; final lock is the loudest event (0 dB reference); muscle locks -6; confirm -12; zoom -18; hover -24; room bed about -30 below the final lock and barely noticeable.

### Layering an impact, and the physical sounds
- Three or four layers, hitting together: **transient** (short, bright, mostly above 1 kHz), **body** (mid weight, metal resonance), **sub** (30-60 Hz sine dropping in pitch over 200-400 ms), **tail** (short room). High-pass below about 25 Hz; keep layers out of each other's range. [read] [Violet Recording](https://violetrecording.com/how-to-make-impact-sounds/)
- No source found for how plates locking, a cable machine or a weight stack should sound. The mapping below is mine.
- Laptop and phone speakers play little of 30-60 Hz, so the weight must also be audible around 100-200 Hz. [mine]

## 2. Moments

Paths are under `prototypes/studio/sound/raw/`.

| Moment | Should sound like | Layers | Candidates |
|---|---|---|---|
| Plates hanging, before Enter | Near silence, faint air | room bed | see Room bed |
| 20 muscle locks, feet to head | Dry machined clunks, never identical | latch click + short metal body; lower and heavier at the feet, lighter at the head; 3-5 takes rotated; spacing slightly uneven | oga-rpg80/lock_01-03, oga-metal-impact-sounds/clink1_0, clink2, thud3, kenney-impact/impactMetal_medium_000-002 |
| Final lock + platform rings | One heavy, deep seating, short bloom | click + heavy plate + synth sub + soft resonance | oga-metal-wood/metal_slam_01, kenney-impact/impactPlate_heavy_001, impactSoft_heavy_000, impactBell_heavy_002 (quiet) |
| Headline appears | Nothing, or the bloom's tail | none | - |
| Hover | Barely-there tick, under 50 ms | one tick, 2-4 variants, rate-limit to about one per 80 ms, none on touch | kenney-interface/tick_001, tick_002, select_002 |
| Camera zoom | Soft air movement, 0.3-0.8 s | filtered air, volume follows camera speed | oga-air-whoosh/whoosh2_0, oga-swishes/swish-3 |
| Choose muscle | Short firm seat, not a chime | soft click + low body | kenney-interface/toggle_001, kenney-rpg/metalClick |
| Sound on/off | Small switch | one click | oga-sfx100v2/sfx100v2_switch_01 |
| Machine arrives | Slide and settle | filtered machine noise + clunk | oga-sfx100v2/sfx100v2_loop_machine_01, oga-mechanical-sounds/lightclunk1 |
| Hands grip bar | Soft muffled contact with a touch of metal | cloth + very quiet clink | kenney-rpg/cloth3, oga-metal-impact-sounds/clink3 |
| Cable and pulley | Smooth quiet running noise tied to bar speed, faint ratchet | looped winch slice, low-passed, rate follows speed | oga-winch/winch - Marker #6, Marker #7; oga-rpg80/chain_03 (only very low) |
| Weight stack lifts and lands | Plates separate, then a damped double clack | small clank on lift; heavy plate + thud on landing | oga-mechanical-sounds/clank1, kenney-impact/impactPlate_medium_002, oga-metal-impact-sounds/thud2 |
| Room bed | Quiet air, no events, no voices | filtered loop | aporee-room-tone excerpt (use about 100-150 s), oga-sfx100v2/sfx100v2_loop_ambient_03 |

**Gaps:** I found no CC0 recording of real weight plates, a cable/pulley run or a stack touchdown. These are stand-ins. If they sound wrong, record them at a gym or synthesise them.

## 3. Shortlist measurements

Peak is dBFS after decoding to mono 48 kHz; centroid is the energy-weighted centre frequency (rough brightness).

| File | Length s | Peak | Centroid Hz |
|---|---|---|---|
| oga-rpg80/lock_01.ogg | 0.41 | 2.4 | 6260 |
| oga-rpg80/lock_02.ogg | 0.40 | 3.1 | 4460 |
| oga-rpg80/lock_03.ogg | 0.34 | 0.2 | 4950 |
| oga-metal-impact-sounds/clink1_0.wav | 0.31 | -2.5 | 2380 |
| oga-metal-impact-sounds/thud3.wav | 0.42 | -2.4 | 1380 |
| kenney-impact/impactMetal_medium_000.ogg | 0.27 | 1.8 | 1240 |
| oga-metal-wood/metal_slam_01.ogg | 0.57 | 3.0 | 830 |
| kenney-impact/impactPlate_heavy_001.ogg | 0.35 | 2.1 | 80 |
| kenney-impact/impactSoft_heavy_000.ogg | 0.53 | 2.1 | 100 |
| kenney-impact/impactBell_heavy_002.ogg | 0.70 | 2.2 | 340 |
| kenney-interface/tick_001.ogg | 0.04 | 0.5 | 4730 |
| kenney-interface/tick_002.ogg | 0.04 | 1.1 | 3260 |
| kenney-interface/select_002.ogg | 0.04 | 2.1 | 1170 |
| kenney-interface/toggle_001.ogg | 0.14 | -0.9 | 2290 |
| kenney-rpg/metalClick.ogg | 0.45 | -5.1 | 4840 |
| oga-sfx100v2/sfx100v2_switch_01.ogg | 0.22 | 2.3 | 3570 |
| oga-air-whoosh/whoosh2_0.wav | 5.25 | -9.0 | 1910 |
| oga-swishes/swish-3.wav | 0.15 | 2.7 | 210 |
| kenney-rpg/cloth3.ogg | 0.48 | -8.7 | 320 |
| oga-mechanical-sounds/lightclunk1.wav | 0.37 | -4.8 | 2340 |
| oga-mechanical-sounds/clank1.wav | 0.67 | 0.0 | 3100 |
| oga-winch/winch - Marker #6.wav | 1.95 | -3.7 | 2730 |
| oga-winch/winch - Marker #7.wav | 1.83 | -2.5 | 1600 |
| oga-sfx100v2/sfx100v2_loop_machine_01.ogg | 7.56 | -10.9 | 180 |
| oga-sfx100v2/sfx100v2_loop_ambient_03.ogg | 3.51 | -11.2 | 290 |
| aporee-room-tone/aldeburgh_room_tone_excerpt.mp3 | 149.87 | -2.7 | 130 |

Handling notes:
- Many clips decode above 0 dBFS (up to about +5). Lower their gain before layering or exporting.
- The room recording is a hotel room "with outside noises". Its level swings about 10 dB between 10 s windows; the last 50 s is steadier (about -29 to -33 dB RMS). Listen for voices.
- Winch "Marker #2", "Marker #3" and "Region #1" measure identical. Rename winch files before web use: `#` breaks URLs.
- `wikimedia-stomping-machine/` is bright, loud and 49 s long. Not recommended.
- Cut to the few files used, and convert them, before shipping.

## 4. Sources

| Folder | Source page (licence shown there) | Licence |
|---|---|---|
| kenney-impact | https://kenney.nl/assets/impact-sounds | CC0 |
| kenney-interface | https://opengameart.org/content/interface-sounds | CC0 |
| kenney-rpg | https://opengameart.org/content/50-rpg-sound-effects | CC0 |
| oga-mechanical-sounds | https://opengameart.org/content/mechanical-sounds | CC0 |
| oga-metal-impact-sounds | https://opengameart.org/content/metal-impact-sounds | CC0 |
| oga-metal-wood | https://opengameart.org/content/100-cc0-metal-and-wood-sfx | CC0 |
| oga-sfx100v2 | https://opengameart.org/content/100-cc0-sfx-2 | CC0 |
| oga-rpg80 | https://opengameart.org/content/80-cc0-rpg-sfx | CC0 |
| oga-winch | https://opengameart.org/content/chain-winch-sounds | CC0 |
| oga-swishes | https://opengameart.org/content/swishes-sound-pack | CC0 |
| oga-air-whoosh | https://opengameart.org/content/air-whoosh | CC0 |
| wikimedia-stomping-machine | https://commons.wikimedia.org/wiki/File:Stomping_machine.ogg | Public domain |
| aporee-room-tone (first 6 MB of the original, David Pitt / radio aporee) | https://archive.org/details/aporee_73747_86193 | [Public Domain Mark 1.0](https://creativecommons.org/publicdomain/mark/1.0/) (not CC0) |
| usc-tapes | https://archive.org/details/SSE_Library_SPORTS , https://archive.org/details/Red_Library_Foley_Props_4 , https://archive.org/details/Red_Library_Fights , https://archive.org/details/SSE_Library_WATER (USC Cinema / Sunset Editorial tapes, provided by Craig Smith, put online by the Internet Archive) | CC0 |
| designers-choice | https://archive.org/details/Designers-Choice-Collection-Fight , https://archive.org/details/Designers-Choice-Collection-Footsteps , https://archive.org/details/Designers-Choice-Collection-Plastic (Nicholas A. Judy) | CC0 |
| fsd50k | https://huggingface.co/datasets/Fhrozen/FSD50k , a copy of https://zenodo.org/records/4060432 . Each clip carries its own licence in the dataset's `clips_info` files; the eight here are CC0. The dataset as a whole is CC BY 4.0: Fonseca et al., "FSD50K: an Open Dataset of Human-Labeled Sound Events" | CC0 (each clip) |
| aporee-tennis | https://archive.org/details/aporee_66424_76807 (Peter Stets / radio aporee) | [Public Domain Mark 1.0](https://creativecommons.org/publicdomain/mark/1.0/) (not CC0) |
| freesound | https://freesound.org/s/628352/ (Urkki69), /162886/ (martinimeniscus), /860786/ (bowlingballout), /813420/ and /816991/ (Luisa_Sanchez), /497968/ (16HPanskaResatko_Matej), /637932/ (kyles), /405114/ (monte32). The public MP3 previews (no account), so lossy copies of the originals | CC0 (each sound page) |
| freesound (second set, 2026-12-22) | https://freesound.org/s/ + /669719/ (vestibule-door); /268055/ (jobel0092); /565914/ (Fenodyrie); /171939/ (qubodup); /662266/ (jamesdrake89); /710041/ (kletton97); /418540/ (14FPanskaBubik_Lukas); /394355/ (Negraovictor); /418533/ (14FPanskaBubik_Lukas); /324244/ (PerMagnusLindborg); /622415/ (fluctuating_frequency); /881085/ (packman01); /707022/ (MioMeg); /515908/ (padpad); /859910/ (DigPro120); /811910/ (DigPro120); /518048/ (Hann90); /540131/ (aidansamuel); /827444/ (amandasal1478); /319225/ (worthahep88). Public MP3 previews (no account), lossy copies | CC0 (each sound page) |

The last six rows are for the sport settings, and the last one also for the plates and the click. Which second of which file became which sound is in `prototypes/studio/sound/raw/SOURCES.md`.

CC0 text: https://creativecommons.org/publicdomain/zero/1.0/
