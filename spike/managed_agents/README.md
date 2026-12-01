# Spike: hosted backend on Managed Agents

Question: can a Managed Agents session (Anthropic-hosted agent loop + sandbox) drive the Game Maker web kit end to end, with a non-technical producer on the other side?

## Run it (needs `XOGAME_ANTHROPIC_API_KEY` in the session's environment)
```
pip install anthropic
python spike/managed_agents/run_spike.py feature   # "make the shapes float like balloons"
python spike/managed_agents/run_spike.py bug       # planted off-by-one + vague complaint
```
Each session is capped at $5 (`--budget-cents`). Runs go to `spike/managed_agents/runs/` (git-ignored); IDs of the created environment and agent are kept in `.state.json`.

## What to check in each run folder
1. **Sandbox can test:** did Playwright + Chromium install and run? (`events.jsonl`, `outputs/notes.md`)
2. **Self-verification:** did the agent write/run tests and open the screenshots before replying? Bug run: did the checks find the planted bug without hints?
3. **Result quality:** look at `outputs/*.png`; unpack `outputs/game.tar.gz` and play it.
4. **Producer experience:** read `producer_view.md`. Is it jargon-free? Is the status stream calm?
5. **Cost and time:** `summary.json` (usage, list cost, seconds to first reply and total).

Pass: both runs end with a working, tested game and a plain-language reply, under $5 each.
