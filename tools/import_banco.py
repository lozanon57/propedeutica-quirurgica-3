"""Convierte el banco de QUAERO 3.º (datos/banco/tema_NN.json) en clases ligeras data/qNN.json
con el mismo esquema de test/cortas/largas que usa la app. Los cuatro temas completos (t25, t27,
t32, t39) no se tocan.

Uso: python3 tools/import_banco.py
"""
import json, re, sys, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BANCO = Path.home() / "Library/Mobile Documents/com~apple~CloudDocs/Cuarto de Medicina/Tercero Medicina/20_plataforma/datos/banco"
LETTERS = "ABCD"
RUBRIC_TOTAL = 10


def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9%\s]", " ", s)).strip()


def stem(word):
    w = norm(word)
    return w[:-1] if len(w) > 5 and w[-1] in "aeos" else w


def hits(answer, kw):
    a, k = norm(answer), norm(kw)
    return f" {k} " in f" {a} " if len(k) <= 3 else k in a


def option_notes(expl, teaching):
    """Separa «Opción A: … Opción B: …» en una nota por opción."""
    parts = re.split(r"\bOpci[oó]n ([A-D])\s*:\s*", expl)
    notes = {}
    for letter, body in zip(parts[1::2], parts[2::2]):
        notes[letter] = re.split(r"\s*Punto de enseñanza:", body)[0].strip()
    intro = parts[0].strip()
    return intro, notes


def convert_test(q):
    c = LETTERS.index(q["correct_answer"])
    intro, notes = option_notes(q["explanation"], q["teaching_point"])
    e = []
    for i, opt in enumerate(q["options"]):
        note = notes.get(opt["id"]) or intro
        note = re.sub(r"^(es\s+)?(correcta|incorrecta|falsa)\s*[;:,.]\s*", "", note, flags=re.I)
        note = note[:1].upper() + note[1:]
        if i == c:
            note = f"{note} {q['teaching_point']}".strip()
        e.append(note)
    return {"q": q["stem"], "o": [o["text"] for o in q["options"]], "c": c, "e": e, "p": q["fuente_clase"].get("pagina")}


def convert_short(q):
    canon = q["respuesta_canonica"]
    groups = [[stem(k)] for k in q["conceptos_clave"] if hits(canon, stem(k))]
    if not groups:
        groups = [[stem(w)] for w in canon.split() if len(norm(w)) > 5][:2]
    maxw = max(q.get("max_palabras", 20), len(canon.split())) + 4
    return {"q": q["stem"], "r": canon, "k": groups, "e": q["explanation"], "max": maxw, "p": q["fuente_clase"].get("pagina")}


def convert_long(q):
    raw = q["rubrica"]
    total = sum(r["puntos"] for r in raw) or 1
    pts = [round(r["puntos"] * RUBRIC_TOTAL / total, 1) for r in raw]
    pts[-1] = round(pts[-1] + RUBRIC_TOTAL - sum(pts), 1)
    return {
        "q": q["stem"],
        "guia": "Escribe primero tu respuesta (máximo 350 palabras) y después compárala con la respuesta modelo y la rúbrica.",
        "modelo": q["respuesta_modelo"],
        "rubrica": [{"c": r["elemento"], "p": p} for r, p in zip(raw, pts)],
        "p": q["fuente_clase"].get("pagina"),
    }


def main():
    temas = json.loads((ROOT / "data/temas.json").read_text(encoding="utf-8"))["temas"]
    problems = []
    for t in temas:
        if t["completo"]:
            continue
        bank = json.loads((BANCO / f"tema_{t['n']:02d}.json").read_text(encoding="utf-8"))
        test = [convert_test(q) for q in bank if q["formato"] == "test"]
        cortas = [convert_short(q) for q in bank if q["formato"] == "corta"]
        largas = [convert_long(q) for q in bank if q["formato"] == "larga"]
        for i, s in enumerate(cortas):
            if not all(any(hits(s["r"], k) for k in g) for g in s["k"]):
                problems.append(f"{t['id']} corta {i}: la respuesta modelo no pasa su regla")
        for i, q in enumerate(test):
            if len(q["o"]) != 4 or len(q["e"]) != 4:
                problems.append(f"{t['id']} test {i} mal formado")
        cls = {
            "id": t["id"], "lite": True, "n": t["n"], "tema": f"Tema {t['n']}", "titulo": t["titulo"],
            "subtitulo": t["descripcion"], "bloque": t["bloque"], "bloquesTemario": [t["bloque_nombre"]],
            "fuente": t["fuentes"][0], "glosario": [], "test": test, "cortas": cortas, "largas": largas,
        }
        (ROOT / "data" / f"{t['id']}.json").write_text(json.dumps(cls, ensure_ascii=False, indent=2), encoding="utf-8")
        print(t["id"], len(test), len(cortas), len(largas))
    print("problemas:", problems or "ninguno")
    return 0 if not problems else 1


sys.exit(main())
