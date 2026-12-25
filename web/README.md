# Formwork: the website

A 3D human figure in the browser. Point at a muscle to see its name, open it to read which sports and lifts use it,
and watch him do them.

It is a plain website: TypeScript (JavaScript with types), [three.js](https://threejs.org) for the 3D, and
[Vite](https://vite.dev), the tool that serves the page while you work on it and packs it for the web. There is no
framework and no server of its own.

## Running it

You need Node.js 22.18 or newer. All commands run in this folder.

| Command                | What it does                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------------ |
| `npm install`          | fetches the tools, once                                                                          |
| `npm run data`         | packs the figure, the movements, the sounds and the words into `public/`; only when those change |
| `npm run dev`          | serves the page on your own computer and reloads it when you save a file                         |
| `npm run build`        | makes the finished site in `dist/`                                                               |
| `npm run preview`      | serves `dist/`, to look at the finished site                                                     |
| `npm run typecheck`    | checks the types                                                                                 |
| `npm run lint`         | checks for usual mistakes and for the layout of the code (`npm run format` fixes the layout)     |
| `npm test`             | tests the sums: the camera, easing, the timing of a movement, addresses                          |
| `npm run test:browser` | uses the finished site in Chrome (build it first)                                                |

`dist/` can be put in any folder of any web server. Two things are optional:

- `SITE_URL=https://example.com/ npm run build` writes the full address of the preview picture into the page. Chats
  only show a picture next to a link when its address is complete.
- `<html data-site="/">` in `index.html` gives every muscle, lift and sport a path of its own (`/muscle/lats/`) instead
  of `#/muscle/lats`. The web server then has to answer those paths with `index.html`.

The build stops when a name is missing from the credits. The licences of the figure and the movements ask for them.

## Where everything is

The page starts in `src/main.ts`. Five files next to it hold the rest together:

| File             | What it is                                                                                           |
| ---------------- | ---------------------------------------------------------------------------------------------------- |
| `src/start.ts`   | brings the page up: loads the figure, warms up the graphics card, opens the way in or the front page |
| `src/app.ts`     | the list of all parts. Every part gets the `App` and can reach the others through it                 |
| `src/state.ts`   | everything that changes while somebody uses the page, in one object                                  |
| `src/loop.ts`    | asks the browser for the next picture                                                                |
| `src/picture.ts` | what happens in one picture, in order. **Start reading here**                                        |

And the folders:

| Folder            | What is in it                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------- |
| `src/scene/`      | the dark studio: renderer, lamps, floor and mirror, the film look at the end                      |
| `src/figure/`     | him: his plates, his poses, and which muscle is under the pointer                                 |
| `src/camera/`     | where the camera should be, and how it gets there smoothly                                        |
| `src/movement/`   | playing a lift or a sport: when he is where, what he holds, the light going down between takes    |
| `src/sports/`     | what he holds and hits in a sport: rackets, clubs, balls                                          |
| `src/places/`     | where a sport happens: courts, nets, the pool, the ring, the other fighter                        |
| `src/gym/`        | the gym equipment, all built out of code: `parts/` are the pieces, `machines/` the machines       |
| `src/hall/`       | the training hall round every lift                                                                |
| `src/light/`      | the glow of a muscle, dust, light that runs along the fibres, the lamps coming up                 |
| `src/way-in/`     | the opening: his plates fly together                                                              |
| `src/sound/`      | what is heard, when, and how it is mixed                                                          |
| `src/ui/`         | the words on the page: label, muscle page, lift page, the strip under a movement                  |
| `src/input/`      | mouse, finger and keyboard                                                                        |
| `src/navigation/` | the address in the browser, and the Back button                                                   |
| `src/data/`       | the lists of muscles, lifts and sports, reading the packed files, and `types.ts`: what is in them |
| `src/maths/`      | small sums: easing, curves, random numbers that repeat                                            |
| `src/styles/`     | how the words look, one file for each part of the page                                            |

Files ending in `.glsl` are shaders: small programs that run on the graphics card, for every corner or every pixel.
They stand in a `shaders/` folder beside the code that uses them. Most of them add a few lines to a material of
three.js; `src/scene/shader-patches.ts` explains how.

`src/debug.ts` puts `window.studio` on the page. The browser checks use it to look inside and to turn the clock by
hand. Nothing on the page itself needs it.

## What happens when somebody presses a muscle

1. **The pointer moves.** `input/hand.ts` writes its place into the state. At the next picture `Pointing.look()`
   (`input/pointing.ts`) asks `figure/picker.ts` what is under it. The picker has drawn him a second time, small and out
   of sight, with a number instead of a colour for every muscle. It reads the pixels round the pointer, and the numbers
   say which muscle it is.
2. **The muscle gets its name.** `Pointing.pointAt()` writes the muscle into `state.pointed` and `ui/label.ts` shows
   the name. In every picture `light/highlight.ts` looks at the state and lights the muscle up a little more. When the
   pointer rests, `camera/framing.ts` works out a view of the muscle and the camera goes there.
3. **The press.** `Hand.pick()` calls `MusclePage.open()` (`ui/muscle-page.ts`). That writes `state.open`, fills in the
   lists of sports and lifts, plays a sound, and has `navigation/browser-history.ts` change the address.
4. **The next picture.** `drawPicture()` (`picture.ts`) runs. `camera/camera-control.ts` sees that the state asks for
   another view and starts a slide (`camera/slide.ts`) from wherever the camera is, at whatever speed it has. The rest
   follows from the state in the same way.

So a press never moves anything itself. It changes the state, and every part of the page follows the state, picture by
picture. That is why he can be interrupted at any moment.

A lift goes the same way. `WorkoutPage.openLift()` writes `state.workout`, `movement/movement-library.ts` fetches the
movement, and `movement/player.ts` decides in every picture at which second of it he is.

## Where the data comes from

The figure and the movements are made by the Python code in `../body`. `npm run data` packs its results into `public/`.
They are kept in the repository, so a fresh copy runs without that step. A pack is many
small files in one, so that the browser asks for a few files instead of hundreds. `scripts/pack.ts` writes them,
`src/data/unpack.ts` takes them apart.

The sports are recordings of real people, fitted to his plates; the lifts were worked out for him. Both are saved as a
row of poses. The graphics card blends between four of them, so he moves smoothly at any speed
(`figure/shaders/`, `maths/keyframes.ts`).

## The browser checks

`npm test` only covers sums. `npm run test:browser` opens the finished site in Chrome with
[Playwright](https://playwright.dev) and does what a visitor does: come in, open a muscle, watch a lift, go back. It also
cuts the connection, takes the 3D away, and looks on seven screen sizes whether every button can be reached. Both run on
GitHub for every change.

How it looks, moves and sounds is measured by the scripts in `../prototypes/studio/check`. They need Windows, Chrome and
a graphics card, so they run on my computer. Build the site first, then tell a check where it is:

```powershell
$env:PAGE = 'web/dist'; node ../prototypes/studio/check/paths.mjs
```

Without `PAGE` they check the old page in `../prototypes/studio`.
