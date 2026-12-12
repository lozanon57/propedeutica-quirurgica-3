"""Comprueba los contenidos del feed (data/feed/<id>.json) contra el formato que espera la app.

Uso: python3 tools/validate_feed.py [id ...]   (sin argumentos, todos los que existan)
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEMAS = {t["id"]: t for t in json.loads((ROOT / "data" / "temas.json").read_text(encoding="utf-8"))["temas"]}
POST_TIPOS = {"concepto", "lista", "comparacion", "sabias", "error", "numero"}
REEL_TIPOS = {"caso", "trampa", "mito"}
MD = re.compile(r"\*\*|__|`|\[[^\]]+\]\(")


def need(errs, cond, msg):
    if not cond:
        errs.append(msg)


def text(errs, where, s, lo, hi):
    need(errs, isinstance(s, str) and lo <= len(s) <= hi, f"{where}: longitud {len(s) if isinstance(s, str) else '—'} fuera de {lo}-{hi}")
    if isinstance(s, str) and MD.search(s.replace("**", "", 0)):
        # se permite **negrita**; nada más de markdown
        if re.search(r"__|`|\[[^\]]+\]\(", s):
            errs.append(f"{where}: markdown no permitido")


def page(errs, where, f, maxp):
    p = f.get("pagina") if isinstance(f, dict) else None
    need(errs, isinstance(p, int) and 1 <= p <= maxp, f"{where}: fuente.pagina {p} no válida (1-{maxp})")


def check(cid):
    errs = []
    path = ROOT / "data" / "feed" / f"{cid}.json"
    t = TEMAS[cid]
    maxp = t.get("paginas", 200)
    d = json.loads(path.read_text(encoding="utf-8"))
    need(errs, d.get("id") == cid, "id distinto del nombre de archivo")
    text(errs, "bio", d.get("bio", ""), 40, 150)
    need(errs, isinstance(d.get("emoji"), str) and 1 <= len(d["emoji"]) <= 4, "emoji")
    hs = d.get("historias", [])
    need(errs, 5 <= len(hs) <= 7, f"historias: {len(hs)} (5-7)")
    for i, h in enumerate(hs):
        text(errs, f"historia {i} titulo", h.get("titulo", ""), 3, 48)
        text(errs, f"historia {i} texto", h.get("texto", ""), 30, 220)
        if "dato" in h:
            text(errs, f"historia {i} dato", h["dato"], 1, 14)
        page(errs, f"historia {i}", h.get("fuente"), maxp)
    ps = d.get("posts", [])
    need(errs, 6 <= len(ps) <= 9, f"posts: {len(ps)} (6-9)")
    for i, p in enumerate(ps):
        w = f"post {i}"
        need(errs, p.get("tipo") in POST_TIPOS, f"{w}: tipo {p.get('tipo')}")
        text(errs, f"{w} titulo", p.get("titulo", ""), 8, 80)
        text(errs, f"{w} pie", p.get("pie", ""), 40, 320)
        page(errs, w, p.get("fuente"), maxp)
        sl = p.get("slides", [])
        need(errs, 1 <= len(sl) <= 5, f"{w}: slides {len(sl)} (1-5)")
        for j, s in enumerate(sl):
            ws = f"{w} slide {j}"
            need(errs, any(k in s for k in ("texto", "items", "tabla")), f"{ws}: vacía")
            if "titulo" in s:
                text(errs, f"{ws} titulo", s["titulo"], 2, 60)
            if "texto" in s:
                text(errs, f"{ws} texto", s["texto"], 10, 280)
            if "items" in s:
                need(errs, 2 <= len(s["items"]) <= 5, f"{ws}: items {len(s['items'])} (2-5)")
                for k, it in enumerate(s["items"]):
                    text(errs, f"{ws} item {k}", it, 2, 90)
            if "tabla" in s:
                tb = s["tabla"]
                cols = tb.get("cols", [])
                need(errs, 2 <= len(cols) <= 3, f"{ws}: tabla de {len(cols)} columnas (2-3)")
                need(errs, 2 <= len(tb.get("filas", [])) <= 6, f"{ws}: tabla de {len(tb.get('filas', []))} filas (2-6)")
                for r in tb.get("filas", []):
                    need(errs, len(r) == len(cols), f"{ws}: fila con {len(r)} celdas")
                    for c in r:
                        text(errs, f"{ws} celda", c, 1, 60)
    rs = d.get("reels", [])
    need(errs, 3 <= len(rs) <= 5, f"reels: {len(rs)} (3-5)")
    for i, r in enumerate(rs):
        w = f"reel {i}"
        need(errs, r.get("tipo") in REEL_TIPOS, f"{w}: tipo {r.get('tipo')}")
        text(errs, f"{w} gancho", r.get("gancho", ""), 10, 80)
        es = r.get("escenas", [])
        need(errs, 2 <= len(es) <= 4, f"{w}: escenas {len(es)} (2-4)")
        for k, e in enumerate(es):
            text(errs, f"{w} escena {k}", e, 10, 150)
        text(errs, f"{w} pregunta", r.get("pregunta", ""), 10, 140)
        op = r.get("opciones", [])
        need(errs, 2 <= len(op) <= 4, f"{w}: opciones {len(op)} (2-4)")
        for k, o in enumerate(op):
            text(errs, f"{w} opcion {k}", o, 1, 70)
        need(errs, isinstance(r.get("c"), int) and 0 <= r.get("c", -1) < len(op), f"{w}: c fuera de rango")
        text(errs, f"{w} explicacion", r.get("explicacion", ""), 40, 300)
        page(errs, w, r.get("fuente"), maxp)
    print(cid, "OK" if not errs else "\n  " + "\n  ".join(errs))
    return not errs


ids = sys.argv[1:] or sorted(p.stem for p in (ROOT / "data" / "feed").glob("*.json"))
ok = all([check(i) for i in ids])
sys.exit(0 if ok else 1)
