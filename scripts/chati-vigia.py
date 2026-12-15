#!/usr/bin/env python3
"""Vigia barato do #chati: sem modelo, só detecção. Imprime JSON de candidatos."""
import json, os, re, sys, urllib.request

BOT = "1543650200718155897"
CHANNEL = "1453890870288973825"
KEYWORDS = ["passaporte", "moedinha", "moedinhas", "natal", "cupom", "bilhete", "sorteio", "pyxie", "comando", "daily", "tarot", "evento"]

def token():
    for line in open("/home/pyxie/kuromi/.env", encoding="utf-8", errors="ignore"):
        if line.startswith("DISCORD_TOKEN="):
            return line.split("=", 1)[1].strip().strip('"').strip("'")
    raise SystemExit("sem token")

def main():
    after = sys.argv[1]
    channel = sys.argv[2] if len(sys.argv) > 2 else CHANNEL
    req = urllib.request.Request(
        f"https://discord.com/api/v10/channels/{channel}/messages?after={after}&limit=100",
        headers={"Authorization": f"Bot {token()}", "User-Agent": "PyxieVigia/1.0"},
    )
    msgs = json.load(urllib.request.urlopen(req, timeout=20))
    msgs.sort(key=lambda m: int(m["id"]))
    candidates = []
    for m in msgs:
        author = m.get("author", {})
        if author.get("bot"):
            continue
        content = (m.get("content") or "").lower()
        mentioned = any(u.get("id") == BOT for u in m.get("mentions", []))
        replied_bot = (m.get("referenced_message") or {}).get("author", {}).get("id") == BOT
        question = ("?" in content and any(k in content for k in KEYWORDS)) or "pyxie" in content
        crisis = any(k in content for k in ["suicid", "me matar", "quero morrer", "autoles"])
        if mentioned or replied_bot or question or crisis:
            candidates.append({"id": m["id"], "user": author.get("username"), "crisis": crisis, "channel": channel})
    print(json.dumps({"count": len(candidates), "candidates": candidates, "channel": channel,
                      "last_id": msgs[-1]["id"] if msgs else after}))

if __name__ == "__main__":
    main()
