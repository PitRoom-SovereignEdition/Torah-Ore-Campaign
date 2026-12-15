# Escape the Mashgiach

A first-person horror game in **one self-contained HTML file**: `escape-the-mashgiach.html`.
Open it in a browser (desktop or a modern Android phone in landscape). Everything is generated in code:
geometry, textures and sound. Nothing is downloaded.

Jerusalem, winter, 1:07 AM. The power is out, the mashgiach went home at eleven, and someone with a ring
of keys is walking the dorm hallway. Get out before Shacharis.

## Chapters

1. **The Dorm**: find your shoes and the stairwell key during bed check without waking anyone. One of the sleepers is not a bochur.
2. **The Beis Medrash**: three fuses, a hall full of hats and coats (one of them is him), learning murmured in an empty room.
3. **Kitchen & Basement**: pots that clatter, a walk-in freezer, a flooded floor and a generator loud enough to bring him straight to you.
4. **The Otzar**: a maze of shelves that rearranges when you are not looking. Find the attendance page with your name on it.
5. **His Office and the Gate**: a hallway that does not end, a key on his desk, and a run to the front gate.

Three endings: Escape, Caught, and a secret one. To reach the secret ending, collect all 10 torn attendance pages.

## Controls

Desktop: WASD move, mouse look, Shift sprint, Ctrl/C crouch, Q/R lean, E interact (hold for some actions),
F phone light (also silences a buzzing phone), Space hold breath, Tab/T raise the phone, click/G throw, Esc pause.

Touch: left side moves, right side looks, and on-screen buttons handle use, run, crouch, light, breath, phone and throw.

## Building and testing

```
npm install
npm run build        # bundles src/ into escape-the-mashgiach.html
npm test             # build + automated playthrough (needs Playwright with Chromium)
npm run test:quick   # same with shorter soak runs
```

`tests/playthrough.mjs` drives the real game in headless Chromium. It checks that:

- a bot can play every chapter start to finish with the game's own controls;
- all three endings and the capture sequence work;
- every torn page can be collected;
- the enemy never gets stuck during long soak runs;
- the player can never leave the map or walk into a wall.
