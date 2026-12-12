// Carga de contenidos. El temario (37 temas) está en data/temas.json; cada tema en data/<id>.json
// (los cuatro completos con caso, clase y audioguía; el resto, ligeros: test, cortas y desarrollo).
// El feed social de cada tema vive en data/feed/<id>.json y puede faltar.
export const FULL_IDS = ["t25", "t27", "t32", "t39"];

const OWN_COLOR = { t25: "#FF5C7A", t27: "#2E9BFF", t32: "#8B5CF6", t39: "#10B39A" };
const BLOCK_COLOR = {
  fundamentos: "#F59E0B",
  heridas: "#EC4899",
  agresion: "#E5484D",
  infeccion: "#65A30D",
  agentes_fisicos: "#F97316",
  trauma: "#3E4BFF",
  vascular: "#0EA5E9",
  oncologia: "#8B5CF6",
  trasplante: "#10B39A",
  proceso: "#0F766E",
};

let cache = null;
let colorById = { ...OWN_COLOR };

async function fetchJson(url) {
  const res = await fetch(url, { cache: "no-cache" });
  if (!res.ok) throw new Error(`No se pudo cargar ${url} (${res.status})`);
  return res.json();
}

const optional = (url) => fetchJson(url).catch(() => null);

/**
 * @returns {Promise<{temas: object[], bloques: Record<string,string>, classes: object[], full: object[],
 *   byId: Record<string, object>, feed: Record<string, object>, audio: Record<string, object[]>}>}
 */
export async function loadAll() {
  if (cache) return cache;
  const [{ temas, bloques }, audio] = await Promise.all([fetchJson("data/temas.json"), fetchJson("data/audioguia.json")]);
  const [classes, feeds] = await Promise.all([
    Promise.all(temas.map((t) => fetchJson(`data/${t.id}.json`))),
    Promise.all(temas.map((t) => optional(`data/feed/${t.id}.json`))),
  ]);
  const byTema = Object.fromEntries(temas.map((t) => [t.id, t]));
  const enriched = classes.map((c) => ({ ...c, n: byTema[c.id].n, bloque: byTema[c.id].bloque, handle: byTema[c.id].handle }));
  colorById = Object.fromEntries(temas.map((t) => [t.id, OWN_COLOR[t.id] ?? BLOCK_COLOR[t.bloque] ?? "#3E4BFF"]));
  const byId = Object.fromEntries(enriched.map((c) => [c.id, c]));
  const feed = Object.fromEntries(temas.map((t, i) => [t.id, feeds[i]]).filter(([, f]) => f));
  cache = { temas, bloques, classes: enriched, full: enriched.filter((c) => !c.lite), byId, feed, audio };
  return cache;
}

export const colorOf = (id) => colorById[id] ?? "#3E4BFF";
export const colorVars = (id) => `--c: ${colorOf(id)}; --soft: color-mix(in srgb, ${colorOf(id)} 12%, #fff);`;
