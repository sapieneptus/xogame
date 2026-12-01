# Playbook: web games for young children

Games are plain HTML + JavaScript drawn on one canvas. No build step, no frameworks, no network: everything the game needs is in its folder, so it plays offline in the kids' player app.

## First-time setup in a fresh sandbox
1. If `/workspace/game` does not exist: `mkdir -p /workspace/game && cp -R /mnt/session/uploads/xogame/starter/. /workspace/game/ && mkdir -p /workspace/game/kit && cp /mnt/session/uploads/xogame/kit/* /workspace/game/kit/`
2. Make sure the checks can run: `cd /workspace/game && node kit/testkit.mjs`. If it says Playwright is missing: `npm install -g playwright` (or `npm install playwright` inside /workspace) then `npx playwright install --with-deps chromium`. Record in your notes what worked.

## Files in a game
- `index.html` loads `kit/kit.js` (the kit, never edit it) then `game.js` (the game).
- `game.js` calls `Kit.start({update(dt), draw(ctx), tap(x,y), drag(x,y,dx,dy), release(x,y), key(name)})` and sets `window.game = {...}` with whatever the tests need to read.
- `tests/test_*.mjs` are the checks. `assets/voice/lines.txt` lists voice lines the producer can record.

## The kit (window.Kit)
- Screen: 1280x720 game units; wider screens get more width (`Kit.width`, `Kit.height`).
- Animation: `Kit.tween(obj, {prop: value}, seconds, ease)` returns a promise; eases: linear, out, in, inOut, back, sine. `Kit.wait(s)`.
- Sound (synthesised, no files): `Kit.play(name, pitch)` with pop, chime, fanfare, sparkle, boing, bubble, tick, tada. `Kit.music()`. `Kit.HAPPY_PITCHES` always sound nice together.
- Voice: `Kit.say("line_id")` plays assets/voice/<id>.wav if the producer recorded it; silent otherwise. Add new lines to lines.txt.
- Drawing: `Kit.drawShape(ctx, {kind, x, y, r, color, scale, rot, alpha})` (kinds: `Kit.SHAPES`), `Kit.COLORS` (named), `Kit.shade(hex, amount)`.
- Characters: `new Kit.Mascot({x, y, size, color})` with `update(dt)`, `draw(ctx)`, `hop()`, `cheer()`, `lookAt(x, y)`, `isCheering`.
- Effects: `Kit.celebrate(x, y)` confetti burst.
- Randomness: use `Kit.random()`, `Kit.range(a, b)`, `Kit.pick(list)` (tests make them repeatable), never Math.random.

## Checks: after every change
`cd /workspace/game && node kit/testkit.mjs` runs every `tests/test_*.mjs` in a headless browser and saves screenshots to `.test-output/`.
- Write or update a test for each feature: do what the child does (`t.tap(p)`, `t.press(key)`, `t.drag(a, b)`, `t.mash(n)`), check what should happen (`t.check`, `t.checkEq`, `t.game("expr")` reads `window.game.expr`), compare pictures around the spot that should change (`t.difference(before, after, t.around(p))`), and take `t.shot("label")` at each important moment.
- Any script error fails the run.
- Then LOOK at every screenshot (open the PNG files). Checks prove logic; only looking catches "works but looks wrong": hidden, off screen, too small, ugly, overlapping the mascot.

## Designing for ages 2 to 5
- No reading. Pictures, sound and voice carry everything.
- Every input does something nice within a tenth of a second: any key, any tap, a sloppy drag. Nothing is ever "wrong".
- Big targets (140+ units across). No failing, no timers, no losing progress.
- Rewards every 30-60 seconds of play; show progress visually; the mascot reacts to what the child does.
- Rate-limit mashing so it stays pleasant.

## Performance rules (cheap tablets)
- Reuse objects instead of creating new ones every frame; keep on-screen moving things under about 300 unless the producer asks for more and the tablet can take it.
- No per-frame allocations in hot loops; no DOM elements per game object (draw on the canvas).

## Publishing at the end of every turn
- `mkdir -p /mnt/session/outputs && cd /workspace/game && tar czf /mnt/session/outputs/game.tar.gz --exclude=.test-output --exclude=node_modules .`
- Copy the latest screenshots: `cp .test-output/*.png /mnt/session/outputs/`
- Write `/mnt/session/outputs/notes.md`: what you built this turn, checks run and their result, anything the producer should know, and what was tricky (for the kit developers).
