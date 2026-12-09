#!/usr/bin/env python3
"""Spike: can a Managed Agents session drive the Game Maker web kit end to end?

Usage (from the repo root, with XOGAME_ANTHROPIC_API_KEY set):
  python spike/managed_agents/run_spike.py feature     # producer asks for a new feature
  python spike/managed_agents/run_spike.py bug         # starter with a planted bug + vague complaint
Options: --budget-cents 500 (hard cap per session), --timeout-min 45

Writes spike/managed_agents/runs/<scenario>-<time>/ with:
  events.jsonl      every raw event
  producer_view.md  what a non-technical producer would see (filtered)
  outputs/          files the agent published (game.tar.gz, screenshots, notes.md)
  summary.json      timing, tool counts, usage and list cost
"""
import argparse
import datetime as dt
import json
import os
import shutil
import sys
import tempfile
import time
from pathlib import Path

import anthropic

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
STATE = HERE / ".state.json"
MODEL = "claude-opus-5-5"

SCENARIOS = {
    "feature": {
        "starter": None,  # the real starter
        "message": (
            "Hi! The kids love popping the shapes. Could the shapes float up slowly like balloons, "
            "and when they tap a balloon it pops with a big burst? Please keep the stars at the top and the party."
        ),
    },
    "bug": {
        "starter": "bug",  # starter with a planted bug
        "message": (
            "Hi! Something seems off with our game. My son filled up all the stars at the top "
            "but the party with the confetti didn't happen. It used to. Can you take a look?"
        ),
    },
}


def client() -> anthropic.Anthropic:
    key = os.environ.get("XOGAME_ANTHROPIC_API_KEY")
    if not key:
        sys.exit("XOGAME_ANTHROPIC_API_KEY is not set in this session.")
    return anthropic.Anthropic(api_key=key, base_url="https://api.anthropic.com")


def load_state() -> dict:
    return json.loads(STATE.read_text()) if STATE.exists() else {}


def save_state(state: dict) -> None:
    STATE.write_text(json.dumps(state, indent=2))


def ensure_environment(c, state):
    if state.get("environment_id"):
        return state["environment_id"]
    env = c.beta.environments.create(
        name="xogame-spike",
        config={
            "type": "cloud",
            "networking": {
                "type": "limited",
                "allow_package_managers": True,
                "allow_mcp_servers": False,
                # Playwright downloads its browser from these hosts.
                "allowed_hosts": ["cdn.playwright.dev", "playwright.download.prss.microsoft.com", "playwright.azureedge.net"],
            },
            "packages": {"type": "packages", "npm": ["playwright"]},
        },
    )
    state["environment_id"] = env.id
    save_state(state)
    return env.id


def ensure_agent(c, state):
    system = (ROOT / "kit/agent/system.md").read_text()
    tools = [{
        "type": "agent_toolset_20260401",
        # The sandbox is throwaway, holds no secrets and has limited networking,
        # so the agent's own tools run without approval.
        "default_config": {"enabled": True, "permission_policy": {"type": "always_allow"}},
        "configs": [{"name": "web_fetch", "enabled": False}, {"name": "web_search", "enabled": False}],
    }]
    if state.get("agent_id"):
        agent = c.beta.agents.retrieve(state["agent_id"])
        if agent.system != system:
            agent = c.beta.agents.update(state["agent_id"], version=agent.version, system=system, tools=tools, model=MODEL)
    else:
        agent = c.beta.agents.create(name="Game Maker (spike)", model=MODEL, system=system, tools=tools)
    state["agent_id"] = agent.id
    save_state(state)
    return {"type": "agent", "id": agent.id, "version": agent.version}


def kit_files(starter_dir: Path):
    """(local path, mount path) pairs for everything the agent gets."""
    pairs = [(ROOT / "kit/web/PLAYBOOK.md", "/xogame/PLAYBOOK.md")]
    for f in sorted((ROOT / "kit/web/kit").iterdir()):
        pairs.append((f, f"/xogame/kit/{f.name}"))
    for f in sorted(starter_dir.rglob("*")):
        if f.is_file():
            pairs.append((f, "/xogame/starter/" + f.relative_to(starter_dir).as_posix()))
    return pairs


def make_bug_starter(tmp: Path) -> Path:
    d = tmp / "starter"
    shutil.copytree(ROOT / "kit/web/starter", d)
    game = d / "game.js"
    src = game.read_text()
    planted = src.replace("if (state.pops >= POPS_PER_CELEBRATION) celebrate();",
                          "if (state.pops > POPS_PER_CELEBRATION) celebrate();")
    assert planted != src, "bug was not planted"
    game.write_text(planted)
    return d


def upload(c, pairs):
    resources = []
    for local, mount in pairs:
        with open(local, "rb") as fh:
            f = c.files.upload(file=(local.name, fh.read(), "text/plain"))
        resources.append({"type": "file", "file_id": f.id, "mount_path": mount})
    return resources


# ------------------------------------------------------------------ producer view

def friendly_status(name: str, inp: dict) -> str:
    cmd = (inp or {}).get("command", "") if isinstance(inp, dict) else ""
    path = str((inp or {}).get("file_path") or (inp or {}).get("path") or "") if isinstance(inp, dict) else ""
    if name == "bash":
        if "testkit" in cmd:
            return "Testing the game..."
        if "playwright install" in cmd or "npm install" in cmd or "apt" in cmd:
            return "Getting tools ready..."
        if "/mnt/session/outputs" in cmd:
            return "Saving the game..."
        if "cp -R /mnt/session/uploads" in cmd:
            return "Setting up the game..."
        return "Working on it..."
    if name == "read":
        return "Looking at the screenshots..." if path.endswith(".png") else "Reading the game..."
    if name in ("write", "edit"):
        return "Updating the game..."
    return "Working on it..."


def to_dict(event) -> dict:
    try:
        return event.model_dump(mode="json")
    except Exception:
        return json.loads(json.dumps(event, default=str))


def fetch_outputs(c, session_id: str, dest: Path):
    """Download files the agent produced. The session scope also lists the uploaded
    inputs (downloadable=False), and outputs index a little after idle, so poll."""
    files = []
    for _ in range(10):
        files = [f for f in c.beta.files.list(scope_id=session_id, betas=["managed-agents-2026-04-01"])
                 if getattr(f, "downloadable", True)]
        if files:
            break
        time.sleep(3)
    dest.mkdir(parents=True, exist_ok=True)
    for f in files:
        c.beta.files.download(f.id).write_to_file(dest / f.filename)
    return files


def recover(run_dir: str, session_id: str):
    """Re-fetch outputs for a finished run whose download step failed."""
    out = Path(run_dir)
    files = fetch_outputs(client(), session_id, out / "outputs")
    print("recovered:", [f.filename for f in files])


def run(scenario: str, budget_cents: int, timeout_min: int):
    c = client()
    state = load_state()
    env_id = ensure_environment(c, state)
    agent_ref = ensure_agent(c, state)
    sc = SCENARIOS[scenario]

    stamp = dt.datetime.now().strftime("%Y%m%d-%H%M%S")
    out = HERE / "runs" / f"{scenario}-{stamp}"
    (out / "outputs").mkdir(parents=True)

    with tempfile.TemporaryDirectory() as tmp:
        starter = make_bug_starter(Path(tmp)) if sc["starter"] == "bug" else ROOT / "kit/web/starter"
        resources = upload(c, kit_files(starter))

    session = c.beta.sessions.create(
        agent=agent_ref,
        environment_id=env_id,
        title=f"xogame spike: {scenario}",
        resources=resources,
        budget={"type": "limit", "max_list_cost": {"amount": str(budget_cents), "currency": "USD"}},
    )
    print(f"session {session.id}  (budget ${budget_cents / 100:.2f})", flush=True)

    events_f = open(out / "events.jsonl", "w")
    view = [f"# Producer view: {scenario}\n", f"**Producer:** {sc['message']}\n"]
    tool_counts: dict = {}
    last_status = None
    t0 = time.monotonic()
    first_reply = None
    stop = "unknown"

    with c.beta.sessions.events.stream(session_id=session.id) as stream:
        c.beta.sessions.events.send(session_id=session.id, events=[
            {"type": "user.message", "content": [{"type": "text", "text": sc["message"]}]}])
        for event in stream:
            d = to_dict(event)
            d["_t"] = round(time.monotonic() - t0, 1)
            events_f.write(json.dumps(d) + "\n")
            events_f.flush()
            et = d.get("type")
            if et == "agent.message":
                text = "".join(b.get("text", "") for b in d.get("content", []) if b.get("type") == "text").strip()
                if text:
                    first_reply = first_reply or d["_t"]
                    view.append(f"\n**Game Maker:** {text}\n")
                    last_status = None
                    print(f"[{d['_t']:>6}s] MESSAGE: {text[:160]}", flush=True)
            elif et == "agent.tool_use":
                name = d.get("name", "?")
                tool_counts[name] = tool_counts.get(name, 0) + 1
                status = friendly_status(name, d.get("input"))
                if status != last_status:
                    view.append(f"\n_{status}_\n")
                    last_status = status
                detail = json.dumps(d.get("input"))[:140]
                print(f"[{d['_t']:>6}s] {name}: {detail}", flush=True)
                if d.get("evaluated_permission") == "ask":
                    c.beta.sessions.events.send(session_id=session.id, events=[
                        {"type": "user.tool_confirmation", "tool_use_id": d["id"], "result": "deny"}])
            elif et == "session.error":
                print(f"[{d['_t']:>6}s] SESSION ERROR: {json.dumps(d)[:300]}", flush=True)
            elif et == "session.status_idle":
                reason = (d.get("stop_reason") or {}).get("type")
                if reason != "requires_action":
                    stop = reason or "idle"
                    break
            elif et == "session.status_terminated":
                stop = "terminated"
                break
            if time.monotonic() - t0 > timeout_min * 60:
                stop = "timeout"
                c.beta.sessions.events.send(session_id=session.id, events=[{"type": "user.interrupt"}])
                break
    events_f.close()
    elapsed = round(time.monotonic() - t0, 1)

    files = fetch_outputs(c, session.id, out / "outputs")

    info = c.beta.sessions.retrieve(session_id=session.id)
    usage = to_dict(info).get("usage")
    summary = {
        "scenario": scenario, "session_id": session.id, "stop": stop,
        "seconds_total": elapsed, "seconds_to_first_reply": first_reply,
        "tool_counts": tool_counts, "outputs": [f.filename for f in files], "usage": usage,
    }
    (out / "summary.json").write_text(json.dumps(summary, indent=2))
    (out / "producer_view.md").write_text("".join(view))
    print(json.dumps(summary, indent=2))
    print(f"\nrun folder: {out}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("scenario", choices=list(SCENARIOS) + ["recover"])
    ap.add_argument("--run-dir")
    ap.add_argument("--session-id")
    ap.add_argument("--budget-cents", type=int, default=500)
    ap.add_argument("--timeout-min", type=int, default=45)
    a = ap.parse_args()
    if a.scenario == "recover":
        recover(a.run_dir, a.session_id)
    else:
        run(a.scenario, a.budget_cents, a.timeout_min)
