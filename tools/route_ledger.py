#!/usr/bin/env python3
"""route_ledger.py : credit-aware dual routing for image generation (stdlib only; one ledger, kept on the PC).

Channels
  A  codex-image   Codex CLI image generation on the PC (ChatGPT plan; no per-image charge; plan usage limits)
  B  image-api     cloud image API (pay per image; balance can be queried for free)

    uv run --project tools python tools/route_ledger.py pick [--count N]             -> prints the channel to try now (JSON)
    uv run --project tools python tools/route_ledger.py balance <credits>            record channel B's balance (query it first, free)
    uv run --project tools python tools/route_ledger.py report <A|B> <ok|no_credit|rate_limited|failed> [--note "..."] [--asset id]
    uv run --project tools python tools/route_ledger.py status
    uv run --project tools python tools/route_ledger.py reset [A|B]

IRON LAW: use whichever channel has credit and answers. A failure on one channel is a routing event,
never the end of the job: report it, pick again, continue on the other channel. Only when BOTH are
down does the job stop, and then the stop message lists what each channel answered.

Rules encoded here
  - no_credit    channel is out until its balance is recorded > cost again (B) or for 6 h (A plan limit)
  - rate_limited channel rests 15 min
  - failed       two failures in a row rest the channel 10 min (one failure: retry once elsewhere first)
  - preference   A first (no per-image cost) while healthy; B when A is resting or when the request
                 exceeds A's per-request cap (4 images) - the overflow goes to B if B has credit
  - never loop on a limit error, never rotate accounts: a limit is honoured, the other channel takes over
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

for _s in (sys.stdout, sys.stderr):  # same output in every Windows shell, with or without PYTHONUTF8
    _s.reconfigure(encoding="utf-8", errors="replace")

STATE = Path(__file__).with_name(".route_state.json")
COST_B = 20.0  # credits per image on channel B (check `balance`; update if pricing changes)
CAP_A = 4  # images per user request on channel A
NAMES = {"A": "codex-image", "B": "image-api"}


def load() -> dict:
    if STATE.exists():
        return json.loads(STATE.read_text(encoding="utf-8"))
    return {"A": {"down_until": 0, "fails": 0, "used_this_request": 0, "last": None},
            "B": {"down_until": 0, "fails": 0, "balance": None, "last": None}, "log": []}


def save(s: dict) -> None:
    s["log"] = s["log"][-200:]
    STATE.write_text(json.dumps(s, indent=1, ensure_ascii=False), encoding="utf-8")


def healthy(s: dict, ch: str, now: float) -> tuple[bool, str]:
    c = s[ch]
    if c["down_until"] > now:
        return False, f"resting {int(c['down_until'] - now)} s more ({c['last']})"
    if ch == "B" and c.get("balance") is not None and c["balance"] < COST_B:
        return False, f"balance {c['balance']} < {COST_B} per image"
    return True, "ok"


def pick(s: dict, count: int) -> dict:
    now = time.time()
    a_ok, a_why = healthy(s, "A", now)
    b_ok, b_why = healthy(s, "B", now)
    b_unknown = s["B"].get("balance") is None
    room_a = max(0, CAP_A - s["A"].get("used_this_request", 0))
    plan = []
    if a_ok and room_a > 0:
        plan.append({"channel": "A", "name": NAMES["A"], "images": min(count, room_a)})
    rest = count - sum(p["images"] for p in plan)
    if rest > 0 and b_ok:
        afford = rest if b_unknown else min(rest, int(s["B"]["balance"] // COST_B))
        if afford > 0:
            plan.append({"channel": "B", "name": NAMES["B"], "images": afford, "check_balance_first": b_unknown})
    rest = count - sum(p["images"] for p in plan)
    out = {"plan": plan, "unrouted": rest, "A": a_why + (f", {room_a} of {CAP_A} left this request" if a_ok else ""), "B": b_why + (" (balance unknown: query it)" if b_unknown and b_ok else "")}
    if not plan:
        out["blocked"] = "both channels are down: stop and tell the director what each one answered"
    elif rest > 0:
        out["note"] = f"{rest} image(s) cannot be routed now: cut the order to the essentials (heroes first) or wait"
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("pick"); p.add_argument("--count", type=int, default=1)
    p = sp.add_parser("balance"); p.add_argument("credits", type=float)
    p = sp.add_parser("report"); p.add_argument("channel", choices=("A", "B")); p.add_argument("result", choices=("ok", "no_credit", "rate_limited", "failed"))
    p.add_argument("--note", default=""); p.add_argument("--asset", default="")
    sp.add_parser("status")
    p = sp.add_parser("reset"); p.add_argument("channel", nargs="?", choices=("A", "B"))
    a = ap.parse_args()
    s = load()
    now = time.time()
    if a.cmd == "pick":
        print(json.dumps(pick(s, a.count), ensure_ascii=False))
    elif a.cmd == "balance":
        s["B"]["balance"] = a.credits
        s["log"].append({"t": int(now), "event": "balance", "B": a.credits})
        save(s)
        print(json.dumps({"B_balance": a.credits, "images_affordable": int(a.credits // COST_B)}))
    elif a.cmd == "report":
        c = s[a.channel]
        c["last"] = a.result
        if a.result == "ok":
            c["fails"] = 0
            if a.channel == "A":
                c["used_this_request"] = c.get("used_this_request", 0) + 1
            elif c.get("balance") is not None:
                c["balance"] = max(0.0, c["balance"] - COST_B)
        elif a.result == "no_credit":
            c["down_until"] = now + (6 * 3600 if a.channel == "A" else 0)
            if a.channel == "B":
                c["balance"] = 0.0
        elif a.result == "rate_limited":
            c["down_until"] = now + 900
        else:
            c["fails"] = c.get("fails", 0) + 1
            if c["fails"] >= 2:
                c["down_until"] = now + 600
        s["log"].append({"t": int(now), "event": "report", "channel": a.channel, "result": a.result, "asset": a.asset, "note": a.note})
        save(s)
        other = "B" if a.channel == "A" else "A"
        ok, why = healthy(s, other, now)
        print(json.dumps({"recorded": f"{NAMES[a.channel]} {a.result}", "next": NAMES[other] if a.result != "ok" and ok else NAMES[a.channel] if a.result == "ok" else None, "other_channel": why}))
    elif a.cmd == "status":
        print(json.dumps({"A": {**s["A"], "healthy": healthy(s, "A", now)}, "B": {**s["B"], "healthy": healthy(s, "B", now)}, "recent": s["log"][-8:]}, ensure_ascii=False, indent=1))
    elif a.cmd == "reset":
        for ch in ([a.channel] if a.channel else ["A", "B"]):
            s[ch]["down_until"], s[ch]["fails"] = 0, 0
            if ch == "A":
                s[ch]["used_this_request"] = 0
        save(s)
        print("reset")


if __name__ == "__main__":
    main()
