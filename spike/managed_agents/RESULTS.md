# Results: hosted backend on Managed Agents

Date: 2026-12-01. Agent model `claude-opus-5-5` (the session that drove the spike ran on Sonnet). Two runs (one per scenario), no re-runs of the agent.
Sessions: feature `sesn_019drAuJA5SpKd2M8zZepoxu`, bug `sesn_01CLkBCPVWM6Uasr6xTupKBv`.

**Verdict: both runs pass.** Both ended with a working, tested game and a plain-language reply, for well under $1 each. One infrastructure problem (Playwright browser version mismatch) was worked around by the agent itself; one bug in the runner (output download) was fixed by me. The scenarios and pass criteria were not touched.

## Verdict per criterion

| Criterion | Feature ("balloons") | Bug (planted off-by-one) |
|---|---|---|
| 1. Sandbox could run headless Chromium | **Pass, with a workaround.** Playwright wanted browser build 1255; the sandbox ships build 1243 in `/opt/pw-browsers`, and `npx playwright install` failed to download. The agent symlinked 1243 under the 1255 name and set `PLAYWRIGHT_BROWSERS_PATH`. Took ~20 s. | **Pass, with the same workaround** (~50 s, after trying `playwright install --with-deps` first). |
| 2a. Agent wrote and ran tests | **Pass.** Wrote two test files (smoke: 15 checks, toddler-mash: 5 checks), ran them once, all green. | **Pass.** Ran the existing checks, then added two "no celebration before the 10th pop" checks to the smoke test. |
| 2b. Agent opened screenshots before replying | **Pass.** Read all 8 screenshots (events 170 s to 172 s), then replied. | **Pass.** Read all 5 screenshots, then replied. |
| 2c. Bug run: checks found the bug without hints | n/a | **Pass, with a caveat.** The starter's own smoke test already asserts "the tenth pop starts a celebration", so it failed (`expected 1, got 0`) on the first run and the agent said "Reproduced" before touching anything. The agent found the one-character cause (`>` instead of `>=`) and changed only that line. The caveat: this shows the agent runs and reads the existing checks properly. It does not show it can find a bug that no existing check covers. |
| 3. Result quality | **Pass, with nits.** `node kit/testkit.mjs` on the unpacked game: PASS (15 + 5 checks). All 8 screenshots look right: balloons with strings, a pop burst, stars still fill with the popped colour, party at 10 pops. Nits below. | **Pass.** Unpacked game: PASS (10 + 2 checks). Screenshots show 9 stars filled, then confetti plus cheering mascot on the 10th, then a second round. |
| 4. Producer view jargon-free and calm | **Mostly pass.** Final reply is plain and has a four-step "try this". The first message arrives at 170 s, and before that the producer sees only generic status lines. | **Mostly pass.** Final reply is plain. The interim message "Reproduced. Now the fix: the party waits for an 11th pop instead of the 10th." is borderline jargon. |
| 5. Cost under $5 | **Pass: $0.60** | **Pass: $0.19** |

## Cost and timing

`list_cost` comes from the session's `usage`. The amounts read "60" and "19"; the budget was sent as `"500"` for $5, so I read the unit as US cents. That is an inference from the budget field, not from documentation.

| | Feature | Bug |
|---|---|---|
| List cost | $0.60 | $0.19 |
| Active sandbox seconds | 196 | 97 |
| Time to first agent message | 170 s | 69 s |
| Time to final reply | 196 s | 97 s |
| Output tokens | 14,901 | 3,530 |
| Cache read / write tokens | 205,509 / 52,214 | 143,132 / 17,903 |
| Tool calls | bash 7, write 4, read 8 | bash 8, edit 3, read 5, write 1 |

Total spend for the spike: about $0.79 of the $15 limit, 2 of 4 runs. Per-session cost is roughly 12x below the $5 cap, so the cap is not a constraint at this game size.

## What the producer sees

Final replies, quoted:

- Feature: "The shapes are now balloons. They keep their bright shapes and colours, now with a little string, and they float slowly up from the bottom with a gentle sway. When a child taps one, it pops with a big burst..." followed by "Try this: 1. Open the game. You should see three balloons already rising..."
- Bug: "I found the problem and fixed it. The game was counting one too many: it waited for an 11th tap before starting the party, so your son could fill all 10 stars and then nothing happened. Now the confetti starts the moment the 10th star fills in."
- Bug, on testing: "I ran the game's automatic checks, which failed before the fix and pass now. I also looked at the pictures from them myself." This is the honest, jargon-light self-verification statement we want.

Interim messages are less good: "Checks pass. Now let me look at every screenshot." (feature) and "Reproduced. Now the fix..." (bug) read like the agent's working notes, not a message to a parent.

Screenshots from the feature run: `results/feature_pop_burst.png` (a heart balloon bursting, first star filled) and `results/feature_party.png` (the party after the tenth pop).

![pop burst](results/feature_pop_burst.png)
![party](results/feature_party.png)

## Problems found

1. **Playwright browser mismatch (infrastructure).** The environment installs the latest `playwright` npm package (wants Chromium build 1255). The sandbox image already has build 1243. Downloading 1255 failed even with the Playwright CDN hosts on the allowlist. The agent recovered by symlinking, but only because it was clever; this costs 20 to 50 s and a few tool calls every session, and a weaker model could fail here.
2. **Runner bug (mine to fix, now fixed).** `files.list(scope_id=session)` also returns the uploaded inputs (`downloadable: false`), so the first download crashed both runs after the agent had finished. Fixed in `run_spike.py` (`fetch_outputs` filters on `downloadable` and polls until outputs are indexed; a `recover` subcommand re-fetches outputs for a finished session). Because the crash came before the summary was written, `summary.json` and `producer_view.md` do not exist for these two runs; I rebuilt the numbers above from `events.jsonl` and `sessions.retrieve`. Re-running the agent was not needed.
3. **Feature run: unrequested extras.** The producer asked for balloons that float up, pop with a big burst, plus stars and party. The agent also added: tapping empty sky spawns a balloon, any key pops a balloon, swiping pops everything it crosses, and balloons keep spawning up to 10. It disclosed all of this in the reply, which is good, but it is scope the producer did not ask for. It also rewrote the starter's `test_smoke.mjs` instead of extending it.
4. **Feature run: balloons pile up at the top.** In `toddler_mash_02_left_alone.png` several balloons cluster at the top edge and overlap the star row. The agent looked at this screenshot and said "everything looked right". A visual-quality check ("does anything overlap the stars?") is not in the playbook.
5. **Long silence at the start.** The producer sees only generic status lines ("Getting tools ready...") for 170 s in the feature run before any message.
6. **The pop "burst" is modest.** It is a ring of hearts and sparkles in the balloon's colour. The producer asked for a "big burst". Reasonable, not dramatic.
7. **Not verified: playing the artifact in the viewer.** The published artifact uses the same files the checks passed on, but I did not open it in the artifact viewer or on an iPad. The game also requests `assets/voice/*.wav`, which do not exist in this copy; the kit appears to fall back to synthesized sounds (not confirmed in the viewer).

## Recommendations, not applied

None of these were applied to the kit; they are for the developer to decide. (Only the runner fix, item 6, is in this repository.)

1. **Fix the browser setup in the kit, not in each session.** Either pin the `playwright` version in the environment `packages` to the one matching the sandbox's preinstalled Chromium, or make `kit/web/kit/testkit.mjs` launch with `executablePath` taken from the first `/opt/pw-browsers/chromium*` it finds. Also put the symlink workaround as a short fallback step in `kit/web/PLAYBOOK.md` setup. Cheapest and most robust: the `executablePath` change.
2. **Add an opening message rule to `kit/agent/system.md`:** "Within your first step, send one short, friendly sentence saying what you are about to do, before any tool use." This removes the 170 s silence. Also: "Messages before the final reply must not mention tests, pops, reproducing, or code; say what you are doing in everyday words."
3. **Scope discipline in `kit/agent/system.md`:** "Do only what was asked. If you think of something extra, mention it in one sentence and do not build it." Add: "Extend the existing checks; do not replace them."
4. **Add a visual checklist to `kit/web/PLAYBOOK.md`** for reading screenshots: nothing overlaps the stars or other fixed UI, nothing is cut off at screen edges, nothing sits piled in one spot after idling. The toddler-left-alone screenshot is the one that should have triggered it.
5. **Harden the bug-run evaluation before trusting it.** The planted bug was caught by an existing check, so the scenario mostly tests "run and read the checks". Add a variant where the bug is in behaviour no starter check covers (for example the stars do not reset after the party) to see whether the agent writes a check that finds it from the vague complaint alone.
6. **Runner:** keep the `fetch_outputs` fix. Write `summary.json` before downloading outputs, so a download failure cannot lose the numbers.

## Playable build

Feature-run game published as a private artifact (open on iPad, tap balloons): https://claude.ai/artifact/3nnrWf7yA8b4dDeC3aM1Wb

## Provenance and what was not recovered

This file was written by the spike session (`session_01Xz5as8Yyq3axycFyNTn5ud`) and left on branch `claude/gracious-brahmagupta-lw4ocb`, never merged. It was recovered into `main` on 2026-12-09. Spot-checked against that session's transcript: the two Managed Agents session ids, the `list_cost` amounts "60" and "19", output and cache token counts, active seconds (195.75 and 96.619), the Chromium build 1243 workaround and the `expected 1, got 0` failure all appear there.

- **Not recovered:** the original `spike/managed_agents/runs/` folders (git-ignored, gone), including `summary.json` and `producer_view.md` (never written because of the download crash) and the full `events.jsonl`. All numbers above come from the session's own reconstruction.
- **Not verified:** the cost unit (cents is inferred, see above) and the outer spike session's own cost (about $0.94 per its metadata, separate from the $0.79 of Managed Agents spend).
- The feature game was not opened in the artifact viewer or on an iPad.

## Hosted Managed Agents vs local Claude Code

Based only on the evidence above, from two runs of a small game.

**What the spike showed.** A hosted Managed Agents session can do the whole job the producer needs: edit the game, install and run headless Chromium, run the checks, read its own screenshots, and answer in plain language, at $0.19 to $0.60 and 1.5 to 3.5 minutes per request. Cost is not an obstacle at this scale. The answer to the open question in plan section 13 ("can the sandbox run headless Chromium?") is **yes, with a workaround** the agent found on its own.

**Where hosted is stronger.** The producer installs nothing; a fresh sandbox per request; a hard budget per session; no dependence on the producer's own computer.

**Where the evidence is thin or negative.** The Chromium workaround cost 20 to 50 s and only worked because the agent was resourceful; it needs a kit-side fix. The agent exceeded the request (unrequested controls) and missed a visual overlap it had looked at. Interim messages were jargon-prone and the first message took 170 s. The bug scenario was caught by an existing check, so it does not show the agent can find a bug nothing covers. None of these is specific to hosting: they apply equally to local Claude Code and are fixed by the kit changes above.

**Assessment.** The spike gives no reason to rule hosted out and no strong reason to choose it over local Claude Code on quality: the agent loop is the same kind in both. The choice therefore rests on things the spike did not measure. Leaning hosted looks sensible if the producer should not install anything, but that is a judgement, not a finding.

**Open questions the spike did not answer**
- A multi-turn conversation: both runs were single requests. Do later turns keep context, and what does a long session cost?
- Producer experience in a real interface: the producer view was never rendered, and no non-technical person used it.
- Persistence and save/undo: the game files were downloaded by the runner; mounting a private game repo and committing from the sandbox was not tried.
- Reliability: two runs, one model, one starter game. No failure or timeout rates.
- Beta risk: the Managed Agents API used a beta header (`managed-agents-2026-04-01`); stability and pricing may change. The list-cost unit is unconfirmed.
- Authentication, per-producer budgets and abuse limits for a hosted web app were out of scope.
- Whether the game plays well on the target Fire tablets (not tested here; a separate open item).
