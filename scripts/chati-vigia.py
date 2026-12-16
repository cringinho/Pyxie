#!/usr/bin/env python3
"""Vigia barato: deteccao sem modelo, varios canais numa chamada so.
Mensagem vaga (so nome/oi/emoji) recebe reacao de olhinho direto aqui,
sem acordar agente. So candidato concreto ou crise sobe pro plantao."""
import json, re, sys, urllib.parse, urllib.request

BOT = "1543650200718155897"
KEYWORDS = ["passaporte", "moedinha", "moedinhas", "natal", "cupom", "bilhete",
            "sorteio", "pyxie", "comando", "daily", "tarot", "evento"]
VAGUE = re.compile(r"^[\s@<>\d!pyxieoiolae.,!?👀💜👾✨🥺😭💀🙃]*$", re.I)

def token():
    for line in open("/home/pyxie/kuromi/.env", encoding="utf-8", errors="ignore"):
        if line.startswith("DISCORD_TOKEN="):
            return line.split("=", 1)[1].strip().strip('"').strip("'")
    raise SystemExit("sem token")

def api(path, tok, method="GET"):
    req = urllib.request.Request("https://discord.com/api/v10" + path, method=method,
        headers={"Authorization": f"Bot {tok}", "User-Agent": "PyxieVigia/2.0"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.load(r) if method == "GET" else r.status

def check(after, channel, tok):
    msgs = api(f"/channels/{channel}/messages?after={after}&limit=100", tok)
    msgs.sort(key=lambda m: int(m["id"]))
    candidates, reacted = [], []
    for m in msgs:
        author = m.get("author", {})
        if author.get("bot"):
            continue
        content = (m.get("content") or "").lower()
        mentioned = any(u.get("id") == BOT for u in m.get("mentions", []))
        replied_bot = (m.get("referenced_message") or {}).get("author", {}).get("id") == BOT
        question = ("?" in content and any(k in content for k in KEYWORDS)) or "pyxie" in content
        crisis = any(k in content for k in ["suicid", "me matar", "quero morrer", "autoles"])
        if not (mentioned or replied_bot or question or crisis):
            continue
        clean = re.sub(r"<@!?\d+>", "", content).strip()
        if not crisis and len(clean) <= 12 and VAGUE.match(clean or "pyxie"):
            try:
                api(f"/channels/{channel}/messages/{m['id']}/reactions/"
                    + urllib.parse.quote("👀") + "/@me", tok, method="PUT")
                reacted.append(m["id"])
                continue
            except Exception:
                pass
        candidates.append({"id": m["id"], "user": author.get("username"),
                           "crisis": crisis, "channel": channel})
    return {"count": len(candidates), "candidates": candidates, "channel": channel,
            "reacted": reacted, "last_id": msgs[-1]["id"] if msgs else after}

def main():
    tok = token()
    out = []
    for pair in sys.argv[1:]:
        after, channel = pair.split(":", 1)
        out.append(check(after, channel, tok))
    print(json.dumps(out))

if __name__ == "__main__":
    main()
