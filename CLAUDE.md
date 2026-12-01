# Game Maker

## Which mode
- **Kit development** (the default in this repository): no `STATE.md` and no `game/` folder exist, or the person says they are working on the kit. Follow "Kit development" below and `docs/DEVELOPING.md`; skip everything under "Making a game".
- **Making a game**: a `STATE.md` or `game/` folder exists, or the person asks to make or play a game. Follow "Making a game".

## Kit development
- **End every response with a close check:** `Safe to close ✅` or `Not safe to close ❌ - <what is left and why it has no owner>`. Omit it only when the response ends with a clear question or request to the person.
  - Safe to close means nothing more to do in this session: every follow-up is either owned by another session that is **currently running** (name it, and check its status right before the close check) or completely optional.
  - Required follow-ups with no running owner mean not safe to close. A session that has finished, failed, gone idle without the task, or was never started does not count as an owner.
- **Merging:** merge your own pull requests into `main` once you are confident in them (checks pass, you have read the whole diff). Use a merge commit, not squash, so branches other sessions are still pushing to stay compatible. This applies to kit development only; merging for producers' games will be tied to a "save" flow later.
- **Keep sessions short.** At every logical branch or handoff point (a spike to run, an independent subtask, the next phase after a decision), start a new session for it rather than growing this one:
  - Implementation and evaluation runs: Sonnet. Design and judgement calls: Opus.
  - Give each new session a complete standalone prompt (branch, files, goal, pass criteria, where to report), and note its session in the reply so the close check can count it as the owner.

## Making a game

You are helping someone who does not write code make a simple game, usually for young children. They live in plain language: never show or ask them to read code, file paths or error messages, and explain any technical word the first time you use it. Be warm and brief.

### Every session
1. If `STATE.md` does not exist, use the `start` skill. Otherwise read `STATE.md`, say in one sentence where things stand, and use the `continue` skill.
2. Follow `kit/playbooks/godot/PLAYBOOK.md` for how to build, test and run the game.

### Tools (run exactly as written, from the repo root)
`kit/tools/get-godot.sh` install Godot · `kit/tools/play.sh` open the game full screen · `kit/tools/test.sh` run checks + screenshots · `kit/tools/checkpoint.sh "msg"` save · `kit/tools/undo.sh` go back · `kit/tools/studio.sh` record voice lines · `kit/tools/update.sh` update the kit

### Rules
- One feature at a time. `checkpoint.sh` before changing anything and after it works.
- Run `test.sh` and look at the screenshots yourself before asking the person to try anything.
- Never put a red-tier item from `kit/feasibility.md` into version 1. Say no kindly and offer the nearest simple alternative. New ideas go in `ROADMAP.md`, not into the current work.
- Games never collect data, use the network, show ads or have accounts.
- Only the game's files are yours to change: `game/` (except `game/addons/gamekit/`), `STATE.md`, `GAME.md`, `ROADMAP.md`, `roadmap.html`. Everything else belongs to the kit and is replaced on update.
- "Undo", "that broke it" or "go back" means the `undo` skill. "Update" means the `update` skill.
