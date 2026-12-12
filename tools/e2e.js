// Recorrido completo de la app en el navegador (pegar en la consola o ejecutar con una herramienta de automatización).
// Ejecutar con el progreso vacío (localStorage borrado y página recargada).
// Devuelve un informe con los fallos encontrados; un array vacío en `errors` significa que todo funciona.
(async () => {
  const errors = [];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const go = async (hash) => { location.hash = hash; await wait(350); };
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const ok = (cond, msg) => { if (!cond) errors.push(msg); };
  const head = async (url) => (await fetch(url, { method: "HEAD", cache: "no-store" })).ok;

  if (localStorage.length) return { errors: ["borra localStorage y recarga antes de ejecutar"] };
  const ids = ["t25", "t27", "t32", "t39"];
  const audio = await (await fetch("data/audioguia.json", { cache: "no-store" })).json();

  for (const id of ids) {
    const cls = await (await fetch(`data/${id}.json`, { cache: "no-store" })).json();

    await go(`#/clase/${id}/caso`);
    ok($$(".objectives li").length === cls.objetivos.length, `${id}: objetivos`);
    const ta = $("[data-decision]");
    ta.value = "mi decisión"; ta.dispatchEvent(new Event("input"));

    await go(`#/clase/${id}/clase`);
    ok($$(".block").length >= cls.bloques.length + 2, `${id}: bloques`);
    const imgs = $$("figure img");
    for (const img of imgs) if (!(await head(img.getAttribute("src")))) errors.push(`${id}: figura ${img.src}`);
    $("figure button")?.click(); await wait(100);
    ok($("#lightbox").open, `${id}: lightbox no abre`); $("#lightbox .lb-close").click();
    $("[data-reveal]").click(); await wait(50);
    ok($("[data-resol]").textContent.includes("mi decisión"), `${id}: resolución sin decisión`);

    await go(`#/clase/${id}/audio`);
    const tracks = audio[id];
    ok($$(".track-list button").length === tracks.length, `${id}: pistas`);
    for (const t of tracks) {
      if (!(await head(t.audio))) errors.push(`${id}: audio ${t.audio}`);
      const slide = `slides/${id}-${String(t.n).padStart(2, "0")}.jpg`;
      if (!(await head(slide))) errors.push(`${id}: diapositiva ${slide}`);
    }

    await go(`#/clase/${id}/test`);
    for (let i = 0; i < cls.test.length; i++) {
      const k = i % 2 ? cls.test[i].c : (cls.test[i].c + 1) % 4;   // mitad aciertos, mitad fallos
      $(`.opt[data-k="${k}"]`).click(); await wait(20);
      ok($$(".opt .why").length === 4, `${id}: test ${i} sin 4 explicaciones`);
      $("[data-next]").click(); await wait(20);
    }
    const n = cls.test.length;
    ok($(".result h2")?.textContent.startsWith(`${Math.floor(n / 2)} de ${n}`), `${id}: resultado test (${$(".result h2")?.textContent})`);
    $("[data-wrong]").click(); await wait(20);
    ok(!$(".verdict"), `${id}: repaso de falladas no limpia la pregunta`);

    await go(`#/clase/${id}/cortas`);
    $$(".short-item").forEach((card, i) => {
      const f = card.querySelector("form"); f.a.value = cls.cortas[i].r; f.requestSubmit();
    });
    await wait(50);
    ok($$(".feedback.ok").length === cls.cortas.length, `${id}: cortas modelo rechazadas (${$$(".feedback.ok").length})`);
    const f0 = $(".short-item form"); f0.a.value = "no lo sé"; f0.requestSubmit(); await wait(20);
    ok($(".short-item .feedback.bad"), `${id}: corta incorrecta aceptada`);
    $(".short-item [data-accept]").click(); await wait(20);
    ok($(".short-item .feedback.ok"), `${id}: override no funciona`);

    await go(`#/clase/${id}/desarrollo`);
    const t0 = $("[data-txt]"); t0.value = "palabra ".repeat(300); t0.dispatchEvent(new Event("input"));
    $("[data-open]").click(); await wait(30);
    $$("[data-rub]").forEach((c) => c.click()); await wait(30);
    ok($("[data-score]").textContent === "10", `${id}: rúbrica no suma 10`);
  }

  // Repaso espaciado: tras el test hay fallos, que deben salir como tarjetas y reprogramarse.
  await go("#/repaso");
  ok($(".rv-card .q-text"), "repaso: no hay tarjeta");
  // El test de cada clase acaba con "repetir falladas", que borra los fallos: se comprueba con uno sintético.
  const { cardsFor } = await import(new URL("js/srs.js", location.href).href);
  const t25 = await (await fetch("data/t25.json", { cache: "no-store" })).json();
  const fails = cardsFor(t25, { 0: (t25.test[0].c + 1) % 4, 1: t25.test[1].c }).filter((c) => c.kind === "Fallo del test");
  ok(fails.length === 1 && fails[0].back === t25.test[0].o[t25.test[0].c], "repaso: los fallos del test no se convierten en tarjetas");
  const histFails = JSON.parse(localStorage.getItem("pq3-progress-v1"))?.t25?.fallos ?? {};
  ok(Object.keys(histFails).length > 0, "repaso: los fallos del test no quedan anotados tras repetir");
  $('[data-conf="blank"]').click(); await wait(30);
  ok($(".rv-answer") && $(".verdict.bad"), "repaso: 'No la sé' no muestra respuesta");
  $("[data-next]").click(); await wait(30);
  $('[data-conf="sure"]').click(); await wait(30);
  $('[data-grade="1"]').click(); await wait(30);
  ok($(".verdict.ok")?.textContent.includes("mañana"), "repaso: acierto seguro no se programa a mañana");
  const st = JSON.parse(localStorage.getItem("pq3-progress-v1"));
  ok(Object.keys(st._srs ?? {}).length === 2 && st._srsMeta?.streak === 1, "repaso: estado no guardado");

  await go("#/progreso");
  ok($$(".prog-grid .card").length === 4, "progreso: tarjetas");
  await go("#/simulacro");
  ok($$(".opt").length === 4 && $(".chip").textContent.includes("/ 20"), "simulacro");
  await go("#/audio");
  ok($$(".class-card").length === 4, "índice de audio");
  await go("#/");
  ok($$(".class-card").length === 4, "inicio");

  // Feed social: 37 cuentas, historias, posts, reels y temas ligeros.
  const temas = (await (await fetch("data/temas.json", { cache: "no-store" })).json()).temas;
  ok(temas.length === 37, `temario: ${temas.length} temas`);
  for (const t of temas) {
    ok(await head(`data/${t.id}.json`), `falta data/${t.id}.json`);
    ok(await head(`data/feed/${t.id}.json`), `falta data/feed/${t.id}.json`);
  }
  // Feed de 30 días: día 1 abierto, el resto cerrado, y lo visto se recuerda.
  await go("#/feed");
  await wait(300);
  ok($$(".cal-day").length === 30, "calendario de 30 días");
  ok($$(".cal-day.locked").length === 29, "solo el día 1 abierto el primer día");
  ok(/0\/\d+ vistos/.test($("[data-day-count]").textContent), "contador del día");
  ok($$(".badge.new").length > 3, "piezas nuevas marcadas");
  $(".story").click();
  await wait(200);
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  await wait(200);
  ok(Object.keys(JSON.parse(localStorage.getItem("pq3-progress-v1"))._seen ?? {}).some((k) => k.startsWith("story:")), "la historia vista no se recuerda");
  await go("#/feed/dia/5");
  ok(/Se abre dentro/.test(document.body.textContent), "día futuro no bloqueado");
  await go("#/explorar/all");
  await wait(400);
  ok($$(".story").length === 37, `historias en explorar: ${$$(".story").length}`);
  ok($$(".post").length >= 5, "el feed no muestra posts");
  $(".story").click();
  await wait(300);
  ok($(".story-view .sv-body h2"), "no se abre la historia");
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  await wait(150);
  ok(!$(".story-view"), "la historia no se cierra");
  await go("#/perfil/q15/reels");
  $("[data-reel]").click();
  await wait(300);
  const reel = $(".reel");
  const correct = (await (await fetch("data/feed/q15.json")).json()).reels[0].c;
  reel.querySelector(`.reel-opt[data-k="${(correct + 1) % 3}"]`).click();
  ok(!reel.querySelector(".reel-why").hidden, "el reel no explica la respuesta");
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  const rv = await import("./js/views/review.js");
  const dm = await import("./js/data.js");
  ok(rv.allCards(await dm.loadAll()).some((c) => c.id === "q15:r:0"), "el reel fallado no entra en el repaso");
  await go("#/clase/q15/test");
  ok($$(".seg a").length === 3, "tema ligero: pestañas test/cortas/desarrollo");
  ok($(".opt"), "tema ligero sin test");
  await go("#/clase/q15/cortas");
  const sf = $("[data-form]");
  sf.a.value = "Escaras secas de color blanco céreo";
  sf.requestSubmit();
  await wait(100);
  ok(/Correcto/.test($("[data-fb]").textContent), "corta del banco no se corrige bien");
  return { errors, checked: ids.length + temas.length };
})();
