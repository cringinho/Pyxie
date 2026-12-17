#!/usr/bin/env python3
"""Segundo cérebro da Pyxie — índice local da comunidade (SQLite + FTS5).

Guarda, num único arquivo em data/segundo-cerebro.db (fora do git, dentro
do backup diário), quem já interagiu com a Pyxie na Cringelândia: frequência,
canais, horários, comandos/economia/eventos e palavras mais usadas, mais
notas livres pesquisáveis por índice de texto completo (FTS5/BM25).

Regras: a repartição pública guarda só dados públicos do servidor; nada de DM
nela; nada de inferir atributo sensível; qualquer pessoa pode ser apagada com
`forget <user_id>` (apaga também a repartição privada dela).
Repartição privada (ordem do Leandro, 17/12/2026): tabelas
`reparticao_privada`/`reparticao_privada_fts`, dentro do mesmo arquivo, separadas
da pública. Só entra o que o Leandro autorizar explicitamente (ex.: caderno de
DM da Yukii, repartição `yukii_dm`). Nenhum caminho público lê a repartição
privada: `search`, `export-index`, `user`, `top` e o plantão público só leem
`users`/`notes`/`notes_fts`. Acesso privado só pelos comandos `private-*`.
Uso: segundo-cerebro.py ingest|stats|top [n]|user <id|nome>|search <termo>|note <user_id> <texto>|forget <user_id>|export-index
     segundo-cerebro.py private-index <reparticao> <user_id>
     segundo-cerebro.py private-show <reparticao> <user_id>
     segundo-cerebro.py private-search <reparticao> <termo>
     segundo-cerebro.py private-note <reparticao> <user_id> <kind> <texto>
     segundo-cerebro.py private-forget <reparticao> <user_id>
"""
import json, os, re, sqlite3, sys, urllib.request
from collections import Counter
from datetime import datetime, timezone, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
DB = DATA / "segundo-cerebro.db"
GUILD = "1453890868980482090"
BOT_ID = "1543650200718155897"
BRT = timezone(timedelta(hours=-3))
STOP = set("""a o e de da do das dos em no na nos nas um uma uns umas que pra para por com sem
se eu voce vc ele ela eles elas meu minha seu sua isso esse essa este esta ja nao sim mas ou
como quando onde quem muito mais menos tambem so vai vou ta to ne ai la aqui agora hoje ontem
kkk kkkk rs haha mano gente tipo assim bem mal bom boa dia noite tarde oi ola tchau obrigado
obrigada porfavor favor pode posso quer quero tem tinha ser estar foi era sou sao estou""".split())

SCHEMA = """
CREATE TABLE IF NOT EXISTS users(
  user_id TEXT PRIMARY KEY, username TEXT, display_name TEXT,
  first_seen TEXT, last_seen TEXT, messages INTEGER DEFAULT 0,
  questions INTEGER DEFAULT 0, mentions_bot INTEGER DEFAULT 0,
  emoji_count INTEGER DEFAULT 0, avg_len REAL DEFAULT 0,
  channels TEXT DEFAULT '{}', hours TEXT DEFAULT '{}', top_words TEXT DEFAULT '[]',
  economy TEXT DEFAULT '{}', events TEXT DEFAULT '{}', summary TEXT DEFAULT '',
  updated_at TEXT);
CREATE TABLE IF NOT EXISTS notes(
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, kind TEXT,
  text TEXT, created_at TEXT);
CREATE VIRTUAL TABLE IF NOT EXISTS notes_fts USING fts5(text, user_id, kind);
CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS reparticao_privada(
  id INTEGER PRIMARY KEY AUTOINCREMENT, reparticao TEXT, user_id TEXT,
  kind TEXT, text TEXT, created_at TEXT, updated_at TEXT);
CREATE VIRTUAL TABLE IF NOT EXISTS reparticao_privada_fts
  USING fts5(text, reparticao, user_id, kind);
"""

def db():
    DATA.mkdir(exist_ok=True)
    c = sqlite3.connect(DB)
    c.row_factory = sqlite3.Row
    c.executescript(SCHEMA)
    return c

def now():
    return datetime.now(BRT).isoformat(timespec="seconds")

def api(path, token):
    req = urllib.request.Request("https://discord.com/api/v10" + path,
        headers={"Authorization": "Bot " + token, "User-Agent": "PyxieSegundoCerebro/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)

def load_env_token():
    if os.environ.get("DISCORD_TOKEN"):
        return os.environ["DISCORD_TOKEN"]
    for line in (ROOT / ".env").read_text(encoding="utf-8", errors="ignore").splitlines():
        if line.startswith("DISCORD_TOKEN="):
            return line.split("=", 1)[1].strip().strip('"').strip("'")
    raise SystemExit("DISCORD_TOKEN nao encontrado")

def words(text):
    return [w for w in re.findall(r"[a-zà-ÿ]{3,}", text.lower()) if w not in STOP]

def ingest(per_channel=200):
    token = load_env_token()
    c = db()
    agg = {}
    def slot(uid, username, display):
        return agg.setdefault(uid, dict(username=username, display=display, messages=0,
            questions=0, mentions=0, emojis=0, total_len=0, channels=Counter(),
            hours=Counter(), words=Counter(), first=None, last=None,
            interacts=Counter(), reactions=Counter(), replies=0,
            roles=Counter(), links=0, attachments=0, laughs=0, caps=0))
    channels = [ch for ch in api(f"/guilds/{GUILD}/channels", token) if ch.get("type") in (0, 5)]
    fetched = 0
    for ch in channels:
        before, got = None, 0
        while got < per_channel:
            q = f"/channels/{ch['id']}/messages?limit=100" + (f"&before={before}" if before else "")
            try:
                msgs = api(q, token)
            except Exception:
                break
            if not msgs:
                break
            for m in msgs:
                a = m["author"]
                if a.get("bot"):
                    continue
                s = slot(a["id"], a["username"], (m.get("member") or {}).get("nick") or a.get("global_name") or a["username"])
                ts = datetime.fromisoformat(m["timestamp"]).astimezone(BRT)
                s["messages"] += 1; fetched += 1
                s["channels"][ch["name"]] += 1
                s["hours"][str(ts.hour)] += 1
                content = m.get("content") or ""
                s["total_len"] += len(content)
                if "?" in content: s["questions"] += 1
                if BOT_ID in content or any(u["id"] == BOT_ID for u in m.get("mentions", [])): s["mentions"] += 1
                s["emojis"] += len(re.findall(r"<a?:\w+:\d+>", content))
                s["words"].update(words(content))
                ref = (m.get("referenced_message") or {}).get("author") or {}
                if ref.get("id") and ref["id"] != a["id"]:
                    s["replies"] += 1
                    s["interacts"][ref.get("username") or ref["id"]] += 1
                for u in m.get("mentions", []):
                    if u["id"] != a["id"] and not u.get("bot"):
                        s["interacts"][u.get("username") or u["id"]] += 1
                for r in m.get("reactions", []):
                    s["reactions"][(r.get("emoji") or {}).get("name") or "?"] += r.get("count", 1)
                for role in (m.get("member") or {}).get("roles", []):
                    s["roles"][role] += 1
                if "http://" in content or "https://" in content: s["links"] += 1
                s["attachments"] += len(m.get("attachments", []))
                if re.search(r"k{3,}|rs{2,}|haha", content.lower()): s["laughs"] += 1
                letters = [ch for ch in content if ch.isalpha()]
                if len(letters) >= 8 and sum(ch.isupper() for ch in letters) / len(letters) > 0.7:
                    s["caps"] += 1
                iso = ts.isoformat(timespec="seconds")
                s["first"] = min(s["first"] or iso, iso); s["last"] = max(s["last"] or iso, iso)
            before = msgs[-1]["id"]; got += len(msgs)
            if len(msgs) < 100:
                break
    # economia / conquistas / passe / evento: quem ja interagiu com comandos
    extra = {}
    def load(name):
        try: return json.loads((DATA / name).read_text(encoding="utf-8"))
        except Exception: return {}
    for uid, e in load("economy.json").items():
        if isinstance(e, dict):
            extra.setdefault(uid, {})["economy"] = {k: e.get(k) for k in
                ("coins", "magicBeans", "profession", "workCount", "lastWorkAt") if k in e}
    for uid in (load("achievements.json").get("users") or {}):
        extra.setdefault(uid, {})["achievements"] = True
    for uid in (load("battlePass.json").get("users") or {}):
        extra.setdefault(uid, {})["battle_pass"] = True
    hol = (load("holidayEventsState.json").get(GUILD) or {}).get("christmas") or {}
    for key in ("participants", "users", "players"):
        v = hol.get(key)
        if isinstance(v, dict):
            for uid in v: extra.setdefault(uid, {})["natal_2026"] = True
    for uid, e in extra.items():
        if uid not in agg:
            slot(uid, uid, uid)
    for uid, s in agg.items():
        top_words = [w for w, _ in s["words"].most_common(12)]
        top_channels = [k for k, _ in s["channels"].most_common(3)]
        top_hours = [k for k, _ in s["hours"].most_common(3)]
        top_inter = [k for k, _ in s["interacts"].most_common(4)]
        top_react = [k for k, _ in s["reactions"].most_common(4)]
        e = extra.get(uid, {})
        summary = (f"{s['display']} (@{s['username']}): {s['messages']} mensagens recentes"
                   f"{', canais ' + ', '.join(top_channels) if top_channels else ''}"
                   f"{', horarios ' + '/'.join(top_hours) + 'h' if top_hours else ''}"
                   f"{', palavras ' + ', '.join(top_words[:8]) if top_words else ''}"
                   f"{', profissao ' + str(e['economy'].get('profession')) if e.get('economy', {}).get('profession') else ''}"
                   f"{', interage com ' + ', '.join(top_inter) if top_inter else ''}"
                   f"{', respondeu ' + str(s['replies']) + ' vezes' if s['replies'] else ''}"
                   f"{', reacoes recebidas ' + ', '.join(top_react) if top_react else ''}"
                   f"{', ri nas mensagens ' + str(s['laughs']) + ' vezes' if s['laughs'] else ''}"
                   f"{', manda link ' + str(s['links']) + ' vezes' if s['links'] else ''}"
                   f"{', manda anexo ' + str(s['attachments']) + ' vezes' if s['attachments'] else ''}"
                   f"{', grita em caixa alta ' + str(s['caps']) + ' vezes' if s['caps'] else ''}"
                   f"{', cargos ' + str(len(s['roles'])) if s['roles'] else ''}"
                   f"{', participa do Natal 2026' if e.get('natal_2026') else ''}.")
        c.execute("""INSERT INTO users(user_id,username,display_name,first_seen,last_seen,messages,
          questions,mentions_bot,emoji_count,avg_len,channels,hours,top_words,economy,events,summary,updated_at)
          VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
          ON CONFLICT(user_id) DO UPDATE SET username=excluded.username,display_name=excluded.display_name,
          first_seen=excluded.first_seen,last_seen=excluded.last_seen,messages=excluded.messages,
          questions=excluded.questions,mentions_bot=excluded.mentions_bot,emoji_count=excluded.emoji_count,
          avg_len=excluded.avg_len,channels=excluded.channels,hours=excluded.hours,top_words=excluded.top_words,
          economy=excluded.economy,events=excluded.events,summary=excluded.summary,updated_at=excluded.updated_at""",
          (uid, s["username"], s["display"], s["first"], s["last"], s["messages"], s["questions"],
           s["mentions"], s["emojis"], round(s["total_len"] / s["messages"], 1) if s["messages"] else 0,
           json.dumps(dict(s["channels"])), json.dumps(dict(s["hours"])), json.dumps(top_words),
           json.dumps(e.get("economy", {})), json.dumps({k: v for k, v in e.items() if k != "economy"}),
           summary, now()))
        c.execute("DELETE FROM notes_fts WHERE user_id=? AND kind='auto'", (uid,))
        c.execute("INSERT INTO notes_fts(text,user_id,kind) VALUES(?,?,?)", (summary, uid, "auto"))
    c.execute("INSERT OR REPLACE INTO meta VALUES('last_ingest',?)", (now(),))
    c.execute("INSERT OR REPLACE INTO meta VALUES('last_fetched',?)", (str(fetched),))
    c.commit()
    # espaco minimo sem cortar frase nem palavra: otimiza indice de busca e compacta o arquivo
    try:
        c.execute("INSERT INTO notes_fts(notes_fts) VALUES('optimize')")
        c.commit(); c.execute("VACUUM"); c.commit()
    except Exception:
        pass
    print(json.dumps({"usuarios": len(agg), "mensagens_analisadas": fetched,
                      "canais": len(channels), "db": str(DB)}, ensure_ascii=False))

def rows(sql, args=()):
    return [dict(r) for r in db().execute(sql, args)]

def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "stats"
    if cmd == "ingest":
        ingest(int(sys.argv[2]) if len(sys.argv) > 2 else 200)
    elif cmd == "stats":
        c = db()
        print(json.dumps({
            "usuarios": c.execute("SELECT COUNT(*) FROM users").fetchone()[0],
            "com_mensagens": c.execute("SELECT COUNT(*) FROM users WHERE messages>0").fetchone()[0],
            "notas": c.execute("SELECT COUNT(*) FROM notes").fetchone()[0],
            "reparticoes_privadas": dict(c.execute(
                "SELECT reparticao, COUNT(*) FROM reparticao_privada GROUP BY reparticao")),
            "meta": dict(c.execute("SELECT key,value FROM meta")),
            "db_kb": round(DB.stat().st_size / 1024) if DB.exists() else 0}, ensure_ascii=False, indent=1))
    elif cmd == "top":
        n = int(sys.argv[2]) if len(sys.argv) > 2 else 15
        for r in rows("SELECT display_name,username,messages,questions,mentions_bot,last_seen,summary "
                      "FROM users ORDER BY messages DESC LIMIT ?", (n,)):
            print(f"{r['messages']:>5}  {r['display_name']} (@{r['username']})  perguntas={r['questions']} "
                  f"marcou_pyxie={r['mentions_bot']} ultimo={r['last_seen']}")
    elif cmd == "user":
        q = " ".join(sys.argv[2:])
        for r in rows("SELECT * FROM users WHERE user_id=? OR username LIKE ? OR display_name LIKE ?",
                      (q, f"%{q}%", f"%{q}%")):
            print(json.dumps(r, ensure_ascii=False, indent=1))
            for n in rows("SELECT text,created_at FROM notes WHERE user_id=? ORDER BY id", (r["user_id"],)):
                print(" nota:", n["created_at"], n["text"])
    elif cmd == "search":
        q = " ".join(sys.argv[2:])
        for r in rows("SELECT text,user_id,kind,bm25(notes_fts) AS score FROM notes_fts "
                      "WHERE notes_fts MATCH ? ORDER BY score LIMIT 20", (q,)):
            print(f"[{r['kind']}] {r['user_id']} {r['text']}")
    elif cmd == "note":
        uid, text = sys.argv[2], " ".join(sys.argv[3:])
        c = db()
        c.execute("INSERT INTO notes(user_id,kind,text,created_at) VALUES(?,?,?,?)", (uid, "manual", text, now()))
        c.execute("INSERT INTO notes_fts(text,user_id,kind) VALUES(?,?,?)", (text, uid, "manual"))
        c.commit(); print("nota guardada")
    elif cmd == "forget":
        uid = sys.argv[2]; c = db()
        for t in ("users", "notes", "notes_fts", "reparticao_privada", "reparticao_privada_fts"):
            c.execute(f"DELETE FROM {t} WHERE user_id=?", (uid,))
        c.commit(); print("apagado", uid)
    elif cmd == "private-index":
        rep, uid = sys.argv[2], sys.argv[3]
        for r in rows("SELECT kind,text,updated_at FROM reparticao_privada "
                      "WHERE reparticao=? AND user_id=? AND kind='indice' ORDER BY id", (rep, uid)):
            print(r["text"])
    elif cmd == "private-show":
        rep, uid = sys.argv[2], sys.argv[3]
        for r in rows("SELECT kind,text,created_at,updated_at FROM reparticao_privada "
                      "WHERE reparticao=? AND user_id=? ORDER BY id", (rep, uid)):
            print(f"[{r['kind']}] {r['text']}")
    elif cmd == "private-search":
        rep, q = sys.argv[2], " ".join(sys.argv[3:])
        for r in rows("SELECT text,user_id,kind,bm25(reparticao_privada_fts) AS score "
                      "FROM reparticao_privada_fts WHERE reparticao_privada_fts MATCH ? "
                      "AND reparticao=? ORDER BY score LIMIT 20", (q, rep)):
            print(f"[{r['kind']}] {r['user_id']} {r['text']}")
    elif cmd == "private-note":
        rep, uid, kind, text = sys.argv[2], sys.argv[3], sys.argv[4], " ".join(sys.argv[5:])
        c = db()
        if kind == "indice":  # indice e unico por reparticao+pessoa: substitui o anterior
            c.execute("DELETE FROM reparticao_privada WHERE reparticao=? AND user_id=? AND kind='indice'", (rep, uid))
            c.execute("DELETE FROM reparticao_privada_fts WHERE reparticao=? AND user_id=? AND kind='indice'", (rep, uid))
        c.execute("INSERT INTO reparticao_privada(reparticao,user_id,kind,text,created_at,updated_at) "
                  "VALUES(?,?,?,?,?,?)", (rep, uid, kind, text, now(), now()))
        c.execute("INSERT INTO reparticao_privada_fts(text,reparticao,user_id,kind) VALUES(?,?,?,?)",
                  (text, rep, uid, kind))
        c.commit(); print("nota privada guardada", rep, kind)
    elif cmd == "private-forget":
        rep, uid = sys.argv[2], sys.argv[3]; c = db()
        for t in ("reparticao_privada", "reparticao_privada_fts"):
            c.execute(f"DELETE FROM {t} WHERE reparticao=? AND user_id=?", (rep, uid))
        c.commit(); print("reparticao privada apagada", rep, uid)
    elif cmd == "export-index":
        out = ["# Segundo cérebro da Pyxie — índice da comunidade", "",
               f"Atualizado: {now()} · busca: `scripts/segundo-cerebro.py search <termo>`", ""]
        for r in rows("SELECT summary FROM users ORDER BY messages DESC"):
            out.append("- " + r["summary"])
        p = DATA / "segundo-cerebro-indice.md"
        p.write_text("\n".join(out) + "\n", encoding="utf-8")
        print(p)
    else:
        print(__doc__); return 2
    return 0

if __name__ == "__main__":
    sys.exit(main())
