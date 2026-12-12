// Progreso del alumno: solo en su navegador (localStorage), tolerante a modo privado.
const KEY = "pq3-progress-v1";

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

let state = load();

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* almacenamiento no disponible: el progreso dura lo que la pestaña */
  }
}

export function get(cid, area) {
  return state[cid]?.[area] ?? {};
}

export function set(cid, area, key, value) {
  const cls = state[cid] ?? {};
  const { [key]: _old, ...others } = cls[area] ?? {};
  const bucket = value === undefined ? others : { ...others, [key]: value };
  state = { ...state, [cid]: { ...cls, [area]: bucket } };
  persist();
}

export function resetClass(cid) {
  const { [cid]: _dropped, _srs = {}, ...rest } = state;
  const srs = Object.fromEntries(Object.entries(_srs).filter(([id]) => !id.startsWith(`${cid}:`)));
  state = { ...rest, _srs: srs };
  persist();
}

// Repaso espaciado: estado de cada tarjeta y datos del día (racha, nuevas introducidas).
export const getSrs = () => state._srs ?? {};
export const getSrsMeta = () => state._srsMeta ?? {};

export function setSrs(id, card, meta) {
  state = { ...state, _srs: { ...getSrs(), [id]: card }, _srsMeta: meta };
  persist();
}

export function resetAll() {
  state = state._prefs ? { _prefs: state._prefs } : {};
  persist();
}

export function getPref(name, fallback) {
  return state._prefs?.[name] ?? fallback;
}

export function setPref(name, value) {
  state = { ...state, _prefs: { ...(state._prefs ?? {}), [name]: value } };
  persist();
}

// Resumen numérico por clase para tarjetas y página de progreso.
export function summary(cls, audio) {
  const test = get(cls.id, "test");
  const cortas = get(cls.id, "cortas");
  const largas = get(cls.id, "largas");
  const heard = get(cls.id, "audio");
  const testDone = Object.keys(test).length;
  const testOk = Object.entries(test).filter(([i, v]) => cls.test[i] && v === cls.test[i].c).length;
  const cortasDone = Object.keys(cortas).length;
  const cortasOk = Object.values(cortas).filter((v) => v.ok).length;
  const largasDone = Object.values(largas).filter((v) => v.score != null).length;
  const audioDone = Object.keys(heard).length;
  const parts = [
    testOk / Math.max(1, cls.test.length),
    cortasOk / Math.max(1, cls.cortas.length),
    largasDone / Math.max(1, cls.largas.length),
    ...(audio?.length ? [audioDone / audio.length] : []),
  ];
  const pct = Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100);
  return { testDone, testOk, cortasDone, cortasOk, largasDone, audioDone, pct };
}

// Feed de 30 días: día de inicio (número de día local) y piezas vistas ("tipo:tema:índice" → fecha).
export const getSeen = () => state._seen ?? {};

export function markSeen(key) {
  if (getSeen()[key]) return false;
  state = { ...state, _seen: { ...getSeen(), [key]: Date.now() } };
  persist();
  return true;
}

export const getPlanStart = () => state._planStart ?? null;

export function ensurePlanStart(day) {
  if (state._planStart != null) return state._planStart;
  state = { ...state, _planStart: day };
  persist();
  return day;
}
