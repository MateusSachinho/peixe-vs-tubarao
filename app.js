(() => {
  "use strict";
  const R = window.RL;
  const $ = (s, el = document) => el.querySelector(s);
  const reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const num = (v, d = 2) => v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }).replace("-", "−");
  const int = (v) => v.toLocaleString("pt-BR");
  const DIR = ["para cima", "para baixo", "para a esquerda", "para a direita"];
  const MODO = ["em patrulha", "perseguindo", "descansando"];

  document.documentElement.classList.add("js");

  // entradas: cada parte sobe quando encosta na tela (sem esconder nada antes)
  if (!reduz) {
    const entra = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("sobe"); entra.unobserve(e.target); }
    }), { threshold: 0 });
    document.querySelectorAll('[data-entra] [style*="--i"]').forEach((el) => {
      if (el.getBoundingClientRect().top > innerHeight) entra.observe(el);
    });
  }

  // observa se um elemento está na tela (para pausar animações fora dela)
  function naTela(el, cb) {
    new IntersectionObserver((es) => cb(es[0].isIntersecting), { threshold: 0.2 }).observe(el);
  }

  // ---------- o tubarão do topo, escrito com a política ótima ----------
  const escreverTubarao = (() => {
    const cv = $("#glifos"), G = window.TUBARAO;
    if (!cv || !G || !cv.getContext) return null;
    const ctx = cv.getContext("2d"), SETAS = "↑↓←→";
    const cells = [];
    for (let y = 0; y < G.r; y++) for (let x = 0; x < G.c; x++) {
      const ch = G.d[y * G.c + x];
      if (ch !== " ") cells.push({ x, y, lv: +ch, g: "·" });
    }
    let cel = 0, px = -1e4, py = -1e4, revela = 0, pedido = 0, vivo = false, pol = null, estados = null;
    function pintar() {
      pedido = 0;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.font = `500 ${cel * 0.98}px "General Sans", system-ui, sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (const c of cells) {
        const cx = (c.x + 0.5) * cel, cy = (c.y + 0.5) * cel;
        const d = Math.hypot(cx - px, cy - py), perto = d < 160 ? 1 - d / 160 : 0;
        const on = c.x < revela * G.c;
        const a = Math.min(1, (on ? 0.16 + c.lv * 0.085 : 0.05 + c.lv * 0.03) + perto * 0.55);
        ctx.fillStyle = `rgba(216,228,235,${a.toFixed(3)})`;
        ctx.fillText(on ? c.g : "·", cx, cy);
      }
    }
    const pede = () => { if (!pedido) pedido = requestAnimationFrame(pintar); };
    function medir() {
      const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      cel = r.width / G.c;
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pintar();
    }
    medir();
    addEventListener("resize", medir);
    if (document.fonts) document.fonts.ready.then(medir);
    if (!reduz) {
      const hero = $(".hero");
      hero.addEventListener("pointermove", (e) => { const r = cv.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; pede(); });
      hero.addEventListener("pointerleave", () => { px = py = -1e4; pede(); });
    }
    naTela(cv, (v) => { vivo = v; });
    // de vez em quando, algumas casas mostram a jogada de outro estado: a política inteira passa pelo desenho
    function respira() {
      if (vivo) {
        for (let i = 0; i < 14; i++) {
          const c = cells[(Math.random() * cells.length) | 0];
          c.g = SETAS[pol[estados[(Math.random() * estados.length) | 0]]];
        }
        pede();
      }
      setTimeout(respira, 700);
    }
    return (politica) => {
      if (pol) return;
      pol = politica; estados = [];
      for (let k = 0; k < R.NS; k++) { const s = (R.S0 + k) % R.NS; if (!R.terminal(s)) estados.push(s); }
      cells.forEach((c, i) => { c.g = SETAS[pol[estados[i]]]; });
      if (reduz) { revela = 1; return pintar(); }
      const t0 = performance.now();
      (function anda(t) {
        const p = Math.min(1, (t - t0) / 1600);
        revela = 1 - Math.pow(1 - p, 3); pintar();
        if (p < 1) requestAnimationFrame(anda); else setTimeout(respira, 1200);
      })(t0);
    };
  })();

  // ---------- tabuleiro ----------
  const mistura = (a, b, k) => a.map((x, i) => Math.round(x + (b[i] - x) * k));
  // luminância relativa (WCAG) de uma cor [r, g, b]
  const luminancia = (c) => c.reduce((L, v, i) => { v /= 255; return L + [0.2126, 0.7152, 0.0722][i] * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); }, 0);
  function tabuleiro(el, { rastro = 0, zonas = true } = {}) {
    const sprite = (cls, vb, id, p) =>
      `<div class="sprite ${cls}"${p == null ? "" : ` style="--r:${R.lin(p)};--c:${R.col(p)}"`}><svg viewBox="${vb}" aria-hidden="true"><use href="#${id}"/></svg></div>`;
    let casas = "";
    for (let p = 0; p < 25; p++) casas += `<rect class="cell" x="${6 + R.col(p) * 100}" y="${6 + R.lin(p) * 100}" width="94" height="94" rx="8"/>`;
    el.innerHTML = `<svg class="cells" viewBox="0 0 506 506" aria-hidden="true"><rect width="506" height="506" fill="#0a1218"/>${casas}</svg>` +
      '<div class="sprite rastro" hidden></div>'.repeat(rastro) +
      R.COMIDAS.map((p) => sprite("comida", "0 0 40 40", "i-comida", p)).join("") +
      sprite("tubarao", "0 0 120 60", "i-tubarao") + sprite("peixe", "0 0 100 64", "i-peixe");
    const cells = [...el.querySelectorAll(".cell")], comidas = [...el.querySelectorAll(".comida")];
    const tub = $(".tubarao", el), pei = $(".peixe", el);
    const pos = (s, p) => { s.style.setProperty("--r", R.lin(p)); s.style.setProperty("--c", R.col(p)); };
    const marcas = [...el.querySelectorAll(".rastro")], trilha = [];
    let colAnt = null, fAnt = null;
    const desenhar = (s, novo) => {
      const { f, t, m, mc } = R.decode(s), modo = R.MC_MODO[mc];
      const raio = modo === R.PATRULHA ? 2 : 3, zona = ["patrulha", "perseguindo", "descanso"][modo];
      if (zonas) cells.forEach((c, p) => { c.dataset.zona = R.dist(p, t) <= raio ? zona : ""; });
      // o rastro: as últimas casas por onde o peixe passou, sumindo
      if (novo) trilha.length = 0;
      else if (fAnt !== null && fAnt !== f) { trilha.unshift(fAnt); trilha.length = Math.min(trilha.length, marcas.length); }
      fAnt = f;
      marcas.forEach((mk, i) => {
        const p = trilha[i];
        mk.hidden = p == null;
        if (p != null) { pos(mk, p); mk.style.opacity = (0.85 - 0.11 * i).toFixed(2); }
      });
      comidas.forEach((c, i) => { c.hidden = !(m & (1 << i)); });
      pos(tub, t);
      tub.classList.toggle("esq", R.col(f) < R.col(t));
      if (colAnt !== null && R.col(f) !== colAnt) pei.classList.toggle("esq", R.col(f) < colAnt);
      colAnt = R.col(f);
      pos(pei, f);
    };
    // mapa de calor: casas mais visitadas clareiam (o laranja fica só para o peixe)
    desenhar.calor = (cont, mx = Math.max(1, ...cont)) => {
      cells.forEach((c, p) => { c.style.fill = `rgb(${mistura([19, 30, 39], [87, 135, 148], Math.sqrt(cont[p] / mx) * 0.8)})`; });
    };
    return desenhar;
  }

  // ---------- Policy Iteration no navegador ----------
  let pi = null, V = null;
  function calcularPI(porRodada, fim) {
    const g = R.piRodadas(), t0 = performance.now();
    (function rodada() {
      const r = g.next();
      if (r.done) fim(r.value, performance.now() - t0);
      else { porRodada(r.value); setTimeout(rodada, 0); }
    })();
  }

  const linhas = $("#conv-linhas"), tempo = $("#conv-tempo"), refazer = $("#refazer");
  const linha = (h) => {
    const tr = document.createElement("tr");
    tr.className = "nova";
    tr.innerHTML = `<td>${h.iteracao}</td><td>${h.avaliacoes}</td><td>${int(h.mudancas)}</td><td>${num(h.v0)}</td>`;
    linhas.append(tr);
  };
  function aoTerminarPI(res, ms) {
    pi = res.pi; V = res.V;
    if (escreverTubarao) escreverTubarao(pi);
    regrasVivas.iniciar();
    tempo.textContent = `Seu navegador acabou de refazer a conta em ${num(ms / 1000, 2)} segundo${ms >= 1995 ? "s" : ""}, com o mesmo resultado do notebook original.`;
  }
  refazer.addEventListener("click", () => {
    refazer.disabled = true; linhas.textContent = ""; tempo.textContent = "Calculando…";
    calcularPI(linha, (res, ms) => { linha(res.hist[res.hist.length - 1]); aoTerminarPI(res, ms); refazer.disabled = false; });
  });
  setTimeout(() => calcularPI(() => {}, aoTerminarPI), 300);

  // ---------- Q-Learning ----------
  let ql = null, treinando = false;
  const svg = $("#grafico"), NS = "http://www.w3.org/2000/svg";
  const X0 = 56, X1 = 624, Y0 = 16, Y1 = 300, YMIN = -35;
  const gx = (e) => X0 + (e / 15000) * (X1 - X0), gy = (v) => Y0 + (Math.max(YMIN, Math.min(0, v)) / YMIN) * (Y1 - Y0);
  function el(tag, attrs, txt) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (txt != null) n.textContent = txt;
    svg.append(n);
    return n;
  }
  for (const v of [0, -10, -20, -30]) {
    el("line", { x1: X0, x2: X1, y1: gy(v), y2: gy(v), stroke: "#1c2832", "stroke-width": 1 });
    el("text", { x: X0 - 10, y: gy(v) + 4, "text-anchor": "end" }, num(v, 0));
  }
  [0, 5000, 10000, 15000].forEach((e) => el("text", { x: gx(e), y: Y1 + 26, "text-anchor": e === 15000 ? "end" : "middle" }, e ? `${e / 1000} mil` : "0"));
  el("line", { x1: X0, x2: X1, y1: gy(-5.29), y2: gy(-5.29), stroke: "#7d8d99", "stroke-width": 1.5, "stroke-dasharray": "6 6" });
  el("text", { x: X0 + 8, y: gy(-5.29) - 10 }, "Ótimo do Policy Iteration: −5,29");
  const curva = el("polyline", { fill: "none", stroke: "#ff6a13", "stroke-width": 3.5, "stroke-linejoin": "round", "stroke-linecap": "round", points: "" });
  const ponto = el("circle", { r: 6, fill: "#ff6a13", cx: -20, cy: -20 });

  const lEp = $("#l-ep"), lEps = $("#l-eps"), lRet = $("#l-ret"), lQ = $("#l-q");
  const botaoTreino = $("#treinar"), fimTreino = $("#treino-fim");
  const gulosa = (st, r) => R.argmaxAleatorio(ql.Q, st, r);

  function treinarQL(animar, depois) {
    if (treinando) return;
    treinando = true; botaoTreino.disabled = true; fimTreino.hidden = true;
    ql = R.qLearning({ seed: 2026 });
    const pts = [];
    const ponto0 = (e, v) => { pts.push(`${gx(e).toFixed(1)},${gy(v).toFixed(1)}`); curva.setAttribute("points", pts.join(" ")); ponto.setAttribute("cx", gx(e)); ponto.setAttribute("cy", gy(v)); };
    ponto0(0, R.avaliar(gulosa, 200, 99).retorno);
    (function fatia() {
      const acabou = ql.passo(250);
      const ret = R.avaliar(gulosa, 200, 99).retorno;
      ponto0(ql.feitos, ret);
      lEp.textContent = int(ql.feitos); lEps.textContent = num(ql.eps);
      lRet.textContent = num(ret); lQ.textContent = num(ql.Q[R.S0 * 4 + 3]);
      if (!acabou) return animar ? setTimeout(fatia, 45) : fatia();
      const final = R.avaliar(gulosa, 1000, 7);
      lRet.textContent = num(final.retorno);
      fimTreino.firstChild.textContent = `Treinado: no teste com 1.000 episódios, ${num(final.vitoria * 100, 1)}% de vitórias. `;
      fimTreino.hidden = false;
      treinando = false; botaoTreino.disabled = false; botaoTreino.textContent = "Treinar de novo";
      if (depois) depois();
    })();
  }
  botaoTreino.addEventListener("click", () => treinarQL(!reduz));
  $("#ver-ql").addEventListener("click", () => { $('input[value="ql"]').checked = true; trocarCerebro("ql"); });

  // ---------- o peixe jogando (o laboratório) ----------
  const lab = $("#lab"), tab = $("#tab"), setas = $("#setas");
  const desenhar = tabuleiro(tab, { rastro: 6 });
  const sorte = R.rng((Math.random() * 2 ** 32) >>> 0);
  const statusEl = $("#status"), pontosEl = $("#pontos"), placarEl = $("#placar"), anuncio = $("#anuncio");
  const botaoPausa = $("#pausar"), nos = [...document.querySelectorAll("#diagrama .no")], diagrama = $("#diagrama"), DIAGRAMA = diagrama.getAttribute("aria-label"), passosEl = $("#d-passos");
  const cerebros = {
    aleatorio: () => (sorte() * 4) | 0,
    pi: (s) => pi[s],
    ql: (s) => R.argmaxAleatorio(ql.Q, s, sorte),
  };
  let cerebro = "pi", s = R.S0, turno = 0, pontos = 0, ret = 0, desc = 1, pausado = false, visivel = false, timer = 0;
  const placar = { v: 0, c: 0 };
  const voce = () => cerebro === "voce";
  const acabou = () => R.terminal(s) || turno >= 60;

  function mostrar(st, novo) {
    desenhar(st, novo);
    const mc = R.decode(st).mc, modo = R.MC_MODO[mc];
    nos.forEach((n) => n.toggleAttribute("data-ativo", +n.dataset.modo === modo));
    diagrama.setAttribute("aria-label", `${DIAGRAMA} Agora: ${["em patrulha", "perseguindo", "descansando"][modo]}.`);
    passosEl.textContent = modo === R.PERSEGUINDO ? `${R.MC_CONT[mc]} de 3 passos` : "até 3 passos";
  }
  const agenda = (ms) => { clearTimeout(timer); if (!pausado && visivel && !voce()) timer = setTimeout(jogar, ms); };
  function mostrarPontos() {
    pontosEl.textContent = `Pontos: ${pontos > 0 ? "+" : ""}${int(pontos).replace("-", "−")}`;
    placarEl.textContent = `Nesta visita: ${placar.v} vitória${placar.v === 1 ? "" : "s"}, ${placar.c} captura${placar.c === 1 ? "" : "s"}`;
  }
  function novoEpisodio() {
    s = R.S0; turno = 0; pontos = 0; ret = 0; desc = 1; mostrar(s, true); mostrarPontos();
    statusEl.textContent = voce()
      ? "Sua vez: use as setas do teclado, os botões ou deslize no tabuleiro. O tubarão está logo acima, em patrulha."
      : "Novo episódio. O peixe começa colado no tubarão, que ainda está em patrulha.";
  }
  function aplicar(a) {
    const o = R.step(s, a, sorte);
    turno++; pontos += o.r; ret += desc * o.r; desc *= R.GAMMA; s = o.s; mostrar(s);
    let txt = `Turno ${turno}: ${voce() ? "você quis ir" : "o peixe quis ir"} ${DIR[a]}` + (o.d !== a ? `, mas a corrente o levou ${DIR[o.d]}.` : ".");
    if (o.ev === "comida") txt += " Comeu: +10.";
    if (o.fim) {
      if (o.ev === "captura") { placar.c++; txt += " Foi pego pelo tubarão: −50."; tab.classList.remove("pego"); void tab.offsetWidth; tab.classList.add("pego"); }
      else { placar.v++; txt += " Comeu a última comida e venceu: +10 e bônus de +20."; }
    } else {
      txt += ` Tubarão ${MODO[R.MC_MODO[R.decode(s).mc]]}.`;
      if (turno >= 60) txt += " Tempo esgotado.";
    }
    if (voce() && acabou()) txt += ` Seu retorno descontado: ${num(ret)}. Saindo do mesmo lugar, a política ótima faz ${num(V ? V[R.S0] : -5.29)} em média. Aperte uma seta para jogar de novo.`;
    statusEl.textContent = txt; mostrarPontos();
    if (voce()) anuncio.textContent = txt;
    return o.fim;
  }
  function jogar() {
    if (acabou()) { novoEpisodio(); return agenda(900); }
    if ((cerebro === "pi" && !pi) || (cerebro === "ql" && !ql)) { statusEl.textContent = "Preparando o cérebro do peixe…"; return agenda(250); }
    agenda(aplicar(cerebros[cerebro](s)) ? 1800 : reduz ? 900 : 620);
  }
  function jogada(a) {
    if (!voce()) return;
    if (acabou()) novoEpisodio(); else aplicar(a);
  }
  function trocarCerebro(c) {
    cerebro = c;
    lab.classList.toggle("voce", voce());
    setas.hidden = !voce(); botaoPausa.hidden = voce();
    tab.tabIndex = voce() ? 0 : -1;
    tab.setAttribute("aria-label", voce() ? "Tabuleiro: use as setas do teclado para nadar" : "Tabuleiro de 5 por 5 casas com o peixe, o tubarão e três comidas");
    if (c === "ql" && !ql) treinarQL(false);
    novoEpisodio();
    if (voce()) clearTimeout(timer); else agenda(700);
  }
  lab.querySelectorAll('input[name="cerebro"]').forEach((r) => r.addEventListener("change", () => trocarCerebro(r.value)));
  botaoPausa.addEventListener("click", () => {
    pausado = !pausado;
    botaoPausa.textContent = pausado ? "Continuar" : "Pausar";
    if (pausado) clearTimeout(timer); else agenda(200);
  });
  $("#recomecar").addEventListener("click", () => { novoEpisodio(); agenda(700); });

  // jogar você mesmo: teclado, botões, deslizar ou tocar numa casa vizinha
  const TECLAS = { ArrowUp: 0, ArrowDown: 1, ArrowLeft: 2, ArrowRight: 3 };
  tab.addEventListener("keydown", (e) => { if (voce() && e.key in TECLAS) { e.preventDefault(); jogada(TECLAS[e.key]); } });
  setas.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) jogada(+b.dataset.a); });
  let toque = null;
  tab.addEventListener("pointerdown", (e) => { toque = voce() ? { x: e.clientX, y: e.clientY } : null; });
  tab.addEventListener("pointerup", (e) => {
    if (!voce() || !toque) return;
    let dx = e.clientX - toque.x, dy = e.clientY - toque.y;
    toque = null;
    if (Math.hypot(dx, dy) < 24) {
      const r = tab.getBoundingClientRect(), f = R.decode(s).f, cel = r.width / 5;
      dx = e.clientX - r.left - (R.col(f) + 0.5) * cel; dy = e.clientY - r.top - (R.lin(f) + 0.5) * cel;
      if (Math.hypot(dx, dy) < cel / 2 && !acabou()) return;
    }
    jogada(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : (dy > 0 ? 1 : 0));
  });
  novoEpisodio();
  const rolo = $(".regras-rolo");
  new ResizeObserver(() => {
    const rola = rolo.scrollHeight > rolo.clientHeight + 1;
    rolo.tabIndex = rola ? 0 : -1;
    if (rola) rolo.setAttribute("role", "region"); else rolo.removeAttribute("role");
  }).observe(rolo);
  naTela(lab, (v) => { visivel = v; if (v) agenda(500); else clearTimeout(timer); });

  // ---------- e se as regras mudassem? ----------
  const regrasVivas = (() => {
    const svgM = $("#rv-svg"), leituraR = $("#rv-leitura"), conta = $("#rv-conta");
    const ent = { cap: $("#r-cap"), gam: $("#r-gam"), cor: $("#r-cor"), eps: $("#r-eps") };
    const sai = { cap: $("#o-cap"), gam: $("#o-gam"), cor: $("#o-cor"), eps: $("#o-eps") };
    const T = R.pos(1, 1), INICIO = R.pos(2, 1), SETA = "↑↓←→", NOME = ["cima", "baixo", "esquerda", "direita"];
    // a mesma escala do mapa do valor: vermelho (perigo) → azul-escuro (zero) → claro (bom)
    const PARADAS = [[-27, [188, 65, 46]], [-13, [98, 62, 60]], [0, [15, 59, 73]], [6, [87, 135, 148]], [12, [159, 211, 223]]];
    const cor = (v) => {
      if (v <= PARADAS[0][0]) return PARADAS[0][1];
      for (let i = 1; i < PARADAS.length; i++) {
        const [b, cb] = PARADAS[i], [a, ca] = PARADAS[i - 1];
        if (v <= b) return mistura(ca, cb, (v - a) / (b - a));
      }
      return PARADAS[PARADAS.length - 1][1];
    };
    const pct = (p) => `${(Math.round(p * 1000) / 10).toLocaleString("pt-BR")}%`;
    const estado = (p) => R.idx(p, T, 7, 0);
    let regras = R.regras(), piR = null, VR = null, sel = INICIO, geracao = 0;

    function rotulos() {
      sai.cap.textContent = num(+ent.cap.value, 0);
      sai.gam.textContent = num(+ent.gam.value);
      sai.cor.textContent = `${Math.round(ent.cor.value * 100)}% dos turnos`;
      sai.eps.textContent = `${Math.round(ent.eps.value * 100)}%`;
      for (const k in sai) ent[k].setAttribute("aria-valuetext", sai[k].textContent);
    }
    function desenharMapa() {
      let h = "";
      for (let p = 0; p < 25; p++) {
        const x = R.col(p) * 100, y = R.lin(p) * 100;
        if (p === T) {
          h += `<rect x="${x + 3}" y="${y + 3}" width="94" height="94" rx="8" fill="#1a1012"/><use href="#i-tubarao" x="${x + 14}" y="${y + 32}" width="72" height="36" color="#d9e3e9"/>`;
          continue;
        }
        const st = estado(p), v = VR[st], c = cor(v), tinta = luminancia(c) > 0.18 ? "#00080b" : "#ffffff";
        h += `<g class="casa" tabindex="0" role="button" data-p="${p}" aria-pressed="${p === sel}" aria-label="Casa (${R.lin(p)}, ${R.col(p)}): valor ${num(v)}, melhor ação ${NOME[piR[st]]}">` +
          `<rect x="${x + 3}" y="${y + 3}" width="94" height="94" rx="8" fill="rgb(${c})"/>` +
          `<text x="${x + 50}" y="${y + 54}" fill="${tinta}" font-size="22" text-anchor="middle">${num(v)}</text>` +
          `<text x="${x + 50}" y="${y + 82}" fill="${tinta}" font-size="20" text-anchor="middle">${SETA[piR[st]]}</text>` +
          (R.COMIDAS.includes(p) ? `<use href="#i-comida" x="${x + 72}" y="${y + 10}" width="16" height="16" color="${tinta}"/>` : "") +
          (p === INICIO ? `<use href="#i-peixe" x="${x + 10}" y="${y + 12}" width="22" height="14" color="#ff6a13"/>` : "") + "</g>";
      }
      svgM.innerHTML = h;
    }
    function mostrarConta() {
      const st = estado(sel), a = piR[st], o = regras;
      const linhas = [a, ...[0, 1, 2, 3].filter((d) => d !== a)].map((d) => {
        const p = d === a ? o.pI : o.pO, [n, r0, ev] = R.transicao(st, d), r = r0 + (ev === "captura" ? o.dc : 0), gv = o.g * VR[n];
        return { d, p, r, gv, parc: p * (r + gv), ev };
      }).filter((l) => l.p > 0);
      const soma = linhas.reduce((t, l) => t + l.parc, 0);
      conta.innerHTML = `<p class="rv-conta-titulo">Casa (${R.lin(sel)}, ${R.col(sel)}): o peixe quer ir ${DIR[a]}. O valor dela é a média do que pode acontecer, pesada pela chance: chance × (r + γ · V do estado seguinte).</p>` +
        `<table><thead><tr><th scope="col">Vai para</th><th scope="col">Chance</th><th scope="col">r</th><th scope="col">γ · V(s′)</th><th scope="col">Parcela</th></tr></thead><tbody>` +
        linhas.map((l) => `<tr${l.d === a ? ' class="destaque"' : ""}><th scope="row">${NOME[l.d]}${l.ev === "captura" ? ", pego" : l.ev ? ", come" : ""}</th><td>${pct(l.p)}</td><td>${num(l.r, 0)}</td><td>${num(l.gv)}</td><td>${num(l.parc)}</td></tr>`).join("") +
        `</tbody><tfoot><tr><th scope="row">Soma: V*(s)</th><td colspan="4">${num(soma)}</td></tr></tfoot></table>`;
    }
    function ler() {
      const e = +ent.eps.value;
      let t = `Do ponto de partida, o peixe vai ${DIR[piR[R.S0]]} e espera ${num(VR[R.S0])}.`;
      if (e > 0) t += ` Explorando ${Math.round(e * 100)}% das vezes, espera ${num(R.valorExplorando(piR, e, regras)[R.S0])}.`;
      leituraR.textContent = t;
    }
    function pronto() { svgM.removeAttribute("aria-busy"); desenharMapa(); mostrarConta(); ler(); }
    function calcular() {
      const g0 = ++geracao;
      regras = R.regras({ captura: +ent.cap.value, gamma: +ent.gam.value, corrente: +ent.cor.value });
      if (regras.dc === 0 && Math.abs(regras.gamma - R.GAMMA) < 1e-9 && Math.abs(regras.corrente - 0.2) < 1e-9 && pi) { piR = pi; VR = V; return pronto(); }
      leituraR.textContent = "Refazendo o Policy Iteration…"; svgM.setAttribute("aria-busy", "true");
      const it = R.piRodadas(regras);
      (function rodada() {
        if (g0 !== geracao) return;                 // o visitante mexeu de novo: esta conta ficou velha
        const r = it.next();
        if (!r.done) return setTimeout(rodada, 0);
        piR = r.value.pi; VR = r.value.V; pronto();
      })();
    }
    const escolher = (c) => {
      sel = +c.dataset.p; desenharMapa(); mostrarConta();
      return svgM.querySelector(`[data-p="${sel}"]`);
    };
    for (const k in ent) {
      ent[k].addEventListener("input", rotulos);
      ent[k].addEventListener("change", k === "eps" ? () => { if (VR) ler(); } : calcular);
    }
    $("#r-volta").addEventListener("click", () => {
      ent.cap.value = -50; ent.gam.value = 0.9; ent.cor.value = 0.2; ent.eps.value = 0; rotulos(); calcular();
    });
    svgM.addEventListener("click", (e) => { const c = e.target.closest(".casa"); if (c && VR) escolher(c).focus(); });
    svgM.addEventListener("keydown", (e) => {
      const c = e.target.closest(".casa");
      if (c && VR && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); escolher(c).focus(); }
    });
    rotulos();
    return { iniciar: () => { if (!VR) calcular(); } };
  })();

  // ---------- os quatro jogando lado a lado ----------
  (() => {
    const caixa = $(".duelo"), botao = $("#duelo-go"), rodadaEl = $("#duelo-rodada"), nota = $("#duelo-nota");
    const quadros = ["pi", "ql", "mcf", "mce"].map((k) => ({
      desenhar: tabuleiro($(`#d-${k}`), { zonas: false }), placar: $(`#d-${k}-placar`), calor: new Array(25).fill(0), v: 0, c: 0, t: 0, fora: false,
    }));
    quadros.forEach((q) => q.desenhar(R.S0, true));
    let pol = null, rodada = 0, turno = 0, estados = [], sortes = [], visivel = false, timer = 0, pausado = false;
    const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
    const placarTxt = (q) => `${plural(q.v, "vitória", "vitórias")} · ${plural(q.c, "captura", "capturas")}` + (q.t ? ` · ${q.t} no limite de tempo` : "");

    function novaRodada() {
      rodada++; turno = 0;
      estados = quadros.map(() => R.S0);
      sortes = quadros.map(() => R.rng(1000 + rodada));     // mesma semente: a corrente age igual nos quatro
      quadros.forEach((q) => { q.fora = false; q.desenhar(R.S0, true); });
      rodadaEl.textContent = `Episódio ${rodada}`;
    }
    function passo() {
      timer = 0;
      if (!visivel || pausado) return;
      turno++;
      let vivos = 0;
      quadros.forEach((q, i) => {
        if (q.fora || R.terminal(estados[i])) return;
        const o = R.step(estados[i], pol[i](estados[i]), sortes[i]);
        estados[i] = o.s; q.desenhar(o.s); q.calor[R.decode(o.s).f]++;
        if (o.fim) { if (o.ev === "captura") q.c++; else q.v++; }
        else if (turno >= 60) { q.t++; q.fora = true; }
        else vivos++;
      });
      const mx = Math.max(1, ...quadros.flatMap((q) => q.calor));   // mesma escala nos quatro
      quadros.forEach((q) => { q.desenhar.calor(q.calor, mx); q.placar.textContent = placarTxt(q); });
      timer = vivos ? setTimeout(passo, reduz ? 700 : 420) : setTimeout(() => { novaRodada(); passo(); }, 1400);
    }
    function treinar() {
      if (!pi) return setTimeout(treinar, 250);
      botao.disabled = true;
      const qlD = ql && ql.feitos >= ql.total ? ql : R.qLearning({ seed: 2026 });
      const mcf = R.monteCarlo({ seed: 2026 }), mce = R.monteCarlo({ every: true, seed: 2026 });
      const etapas = [["Q-Learning", qlD, 1], ["Monte Carlo First-Visit", mcf, 2], ["Monte Carlo Every-Visit", mce, 3]];
      let e = 0;
      (function fatia() {
        const [nome, m, i] = etapas[e];
        const fim = m.passo(500);
        botao.textContent = `Treinando ${nome}: ${Math.round((m.feitos / m.total) * 100)}%`;
        if (fim) { quadros[i].placar.textContent = "Treinado"; e++; }
        if (e < etapas.length) return setTimeout(fatia, 0);
        const sorteA = R.rng(5), gulosa = (Q) => (st) => R.argmaxAleatorio(Q, st, sorteA);
        pol = [(st) => pi[st], gulosa(qlD.Q), gulosa(mcf.Q), gulosa(mce.Q)];
        botao.disabled = false; botao.textContent = "Pausar"; rodadaEl.hidden = false;
        nota.textContent = "Treinados agora, no seu navegador, com 15 mil episódios cada. Os sorteios não são os do notebook, então o placar pode sair diferente da tabela abaixo.";
        novaRodada();
        if (visivel) timer = setTimeout(passo, 400);
      })();
    }
    botao.addEventListener("click", () => {
      if (!pol) return treinar();
      pausado = !pausado; botao.textContent = pausado ? "Continuar" : "Pausar";
      clearTimeout(timer); timer = 0;
      if (!pausado && visivel) timer = setTimeout(passo, 200);
    });
    naTela(caixa, (v) => {
      visivel = v;
      if (v && pol && !timer) timer = setTimeout(passo, 400);
      if (!v) { clearTimeout(timer); timer = 0; }
    });
  })();

  // ---------- o mapa do valor: três distâncias ----------
  const valor = $("#valor");
  valor.dataset.stage = "1";
  const marcas = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) valor.dataset.stage = e.target.dataset.marca;
  }), { threshold: 0.5 });
  valor.querySelectorAll(".marca-palco").forEach((m) => marcas.observe(m));

  // ---------- a enrolação ----------
  const desenharMini = tabuleiro($("#mini")), leitura = $("#mini-leitura"), sorteMini = R.rng(11);
  let sm, k, custo, tMini = 0, miniVisivel = false;
  // vai para o canto (4,4) e empurra a parede da direita
  const enrolar = (st) => { const { f } = R.decode(st); return R.col(f) < 4 ? 3 : R.lin(f) < 4 ? 1 : 3; };
  function reiniciaMini() { sm = R.idx(R.pos(4, 4), R.pos(0, 0), 7, 0); k = 0; custo = 0; desenharMini(sm); }
  function passoMini() {
    if (!miniVisivel) return;
    if (k >= 40) { reiniciaMini(); tMini = setTimeout(passoMini, 900); return; }
    const o = R.step(sm, enrolar(sm), sorteMini);
    custo -= Math.pow(R.GAMMA, k); k++; sm = o.s; desenharMini(sm);
    leitura.innerHTML = `Turnos sem sair do lugar: <b>${k}</b>. Custo somado com desconto: <b>${num(custo)}</b>, que nunca passa de −10.`;
    tMini = setTimeout(passoMini, reduz ? 900 : 480);
  }
  reiniciaMini();
  naTela($("#mini"), (v) => { miniVisivel = v; clearTimeout(tMini); if (v) tMini = setTimeout(passoMini, 400); });
})();
