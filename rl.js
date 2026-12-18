// Peixe vs. Tubarão: o MDP do notebook (projeto_rl_gymnasium_v4.ipynb) portado para JavaScript.
// Mesmas regras, mesma ordem de cálculo: o Policy Iteration daqui reproduz os números do notebook.
(function (root) {
  "use strict";

  const N = 5, GAMMA = 0.9, PROB_CORRENTE = 0.2;
  const R_PASSO = -1, R_COMIDA = 10, R_CAPTURA = -50, R_ULTIMA = 20;
  const MOVES = [[-1, 0], [1, 0], [0, -1], [0, 1]];          // Cima, Baixo, Esquerda, Direita
  const NOMES = ["Cima", "Baixo", "Esquerda", "Direita"];
  const PRIORIDADE_TUBARAO = [0, 3, 1, 2];                    // Cima › Direita › Baixo › Esquerda
  const COMIDAS = [4, 12, 20];                                // (0,4), (2,2), (4,0)
  const PATRULHA = 0, PERSEGUINDO = 1, DESCANSANDO = 2;
  // modo+contador em um índice: (P,0) (Ch,0) (Ch,1) (Ch,2) (D,0)
  const MC_MODO = [PATRULHA, PERSEGUINDO, PERSEGUINDO, PERSEGUINDO, DESCANSANDO];
  const MC_CONT = [0, 0, 1, 2, 0];
  const NS = 25 * 25 * 8 * 5;                                 // 25.000 estados

  const pos = (r, c) => r * N + c;
  const lin = (p) => (p / N) | 0;
  const col = (p) => p % N;
  const dist = (a, b) => Math.abs(lin(a) - lin(b)) + Math.abs(col(a) - col(b));
  const mcIdx = (modo, cont) => (modo === PATRULHA ? 0 : modo === DESCANSANDO ? 4 : 1 + cont);
  const idx = (f, t, m, mc) => ((f * 25 + t) * 8 + m) * 5 + mc;
  const decode = (s) => ({ mc: s % 5, m: ((s / 5) | 0) % 8, t: ((s / 40) | 0) % 25, f: (s / 1000) | 0 });

  function mover(p, d) {
    const r = lin(p) + MOVES[d][0], c = col(p) + MOVES[d][1];
    return r >= 0 && r < N && c >= 0 && c < N ? pos(r, c) : p;
  }

  function moverTubarao(t, f) {
    let melhor = t, melhorD = dist(t, f);
    for (const d of PRIORIDADE_TUBARAO) {
      const r = lin(t) + MOVES[d][0], c = col(t) + MOVES[d][1];
      if (r < 0 || r >= N || c < 0 || c >= N) continue;
      const nd = dist(pos(r, c), f);
      if (nd < melhorD) { melhorD = nd; melhor = pos(r, c); }
    }
    return melhor;
  }

  // devolve [tubarão, modo, contador]
  function atualizarTubarao(t, f, modo, cont) {
    const d = dist(t, f);
    if (modo === DESCANSANDO) return d <= 3 ? [t, PERSEGUINDO, 0] : [t, PATRULHA, 0];
    if (modo === PATRULHA) {
      if (d > 2) return [t, PATRULHA, 0];
      modo = PERSEGUINDO; cont = 0;
    }
    if (d > 3) return [t, PATRULHA, 0];
    const nt = moverTubarao(t, f);
    cont += 1;
    return cont === 3 ? [nt, DESCANSANDO, 0] : [nt, PERSEGUINDO, cont];
  }

  const terminal = (s) => { const x = decode(s); return x.f === x.t || x.m === 0; };

  // uma transição determinística com a direção d já executada: [próximo estado, recompensa, evento]
  function transicao(s, d) {
    const { f, t, m, mc } = decode(s);
    let r = R_PASSO;
    const nf = mover(f, d);
    if (nf === t) return [idx(nf, t, m, mc), r + R_CAPTURA, "captura"];
    const [nt, nm, nc] = atualizarTubarao(t, nf, MC_MODO[mc], MC_CONT[mc]);
    const nmc = mcIdx(nm, nc);
    if (nt === nf) return [idx(nf, nt, m, nmc), r + R_CAPTURA, "captura"];
    let mask = m, ev = null;
    const i = COMIDAS.indexOf(nf);
    if (i >= 0 && (m & (1 << i))) {
      mask = m & ~(1 << i);
      r += R_COMIDA; ev = "comida";
      if (mask === 0) { r += R_ULTIMA; ev = "vitoria"; }
    }
    return [idx(nf, nt, mask, nmc), r, ev];
  }

  // pré-cálculo: NEXT/REW[s*4+d] para cada estado não terminal e direção executada
  const TERM = new Uint8Array(NS), NEXT = new Int32Array(NS * 4), REW = new Float64Array(NS * 4), CAP = new Uint8Array(NS * 4);
  for (let s = 0; s < NS; s++) {
    if (terminal(s)) { TERM[s] = 1; continue; }
    for (let d = 0; d < 4; d++) {
      const [n, r, ev] = transicao(s, d), i = s * 4 + d;
      NEXT[i] = n; REW[i] = r; CAP[i] = ev === "captura" ? 1 : 0;
    }
  }

  const S0 = idx(pos(2, 1), pos(1, 1), 7, 0);                                  // ((2,1),(1,1),7,0,0)

  // as regras do trabalho por padrão; a página deixa mudar a multa da captura, o desconto e a corrente
  function regras({ captura = R_CAPTURA, gamma = GAMMA, corrente = PROB_CORRENTE } = {}) {
    const dc = captura - R_CAPTURA, rew = dc === 0 ? REW : REW.map((r, i) => r + CAP[i] * dc);
    return { captura, gamma, corrente, g: gamma, pI: 1 - corrente + corrente / 4, pO: corrente / 4, dc, rew };
  }
  const PADRAO = regras();                                                      // 0,85 e 0,05

  function q(s, a, V, o = PADRAO) {
    const rew = o.rew, g = o.g, pI = o.pI, pO = o.pO;
    let v = 0;
    for (let d = 0; d < 4; d++) { const i = s * 4 + d; v += (d === a ? pI : pO) * (rew[i] + g * V[NEXT[i]]); }
    return v;
  }

  // Policy Iteration exatamente como no notebook: π0 = Direita, V0 = 0, avaliação de Jacobi (tol 1e-8),
  // melhoria gulosa mantendo a ação atual em caso de empate.
  // gerador: cada next() roda uma rodada (avaliação + melhoria) e devolve o histórico dela
  function* piRodadas(o = PADRAO) {
    const pi = new Uint8Array(NS).fill(3);
    let V = new Float64Array(NS);
    const hist = [];
    for (let it = 1; it <= 1000; it++) {
      let evals = 0;
      for (;;) {
        const Vn = new Float64Array(NS);
        let maxd = 0;
        for (let s = 0; s < NS; s++) {
          if (TERM[s]) continue;
          const v = q(s, pi[s], V, o);
          Vn[s] = v;
          const dd = Math.abs(v - V[s]);
          if (dd > maxd) maxd = dd;
        }
        V = Vn; evals++;
        if (maxd < 1e-8) break;
      }
      let mudancas = 0;
      const novo = pi.slice();
      for (let s = 0; s < NS; s++) {
        if (TERM[s]) continue;
        const qs = [q(s, 0, V, o), q(s, 1, V, o), q(s, 2, V, o), q(s, 3, V, o)];
        const mx = Math.max(...qs);
        let best = -1;
        if (Math.abs(qs[pi[s]] - mx) < 1e-12) best = pi[s];
        else for (let a = 0; a < 4; a++) if (Math.abs(qs[a] - mx) < 1e-12) { best = a; break; }
        if (best !== pi[s]) { novo[s] = best; mudancas++; }
      }
      const h = { iteracao: it, avaliacoes: evals, mudancas, v0: V[S0] };
      hist.push(h);
      if (mudancas === 0) return { pi, V, hist };
      yield h;
      pi.set(novo);
    }
  }

  function policyIteration(o) {
    const g = piRodadas(o);
    for (;;) { const r = g.next(); if (r.done) return r.value; }
  }

  // gerador reprodutível (mulberry32)
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // o ambiente "Gymnasium": a corrente sorteia a direção executada
  function step(s, a, rand) {
    const d = rand() < 0.8 ? a : (rand() * 4) | 0;
    const [n, r, ev] = transicao(s, d);
    return { s: n, r, d, ev, fim: TERM[n] === 1 };
  }

  function argmaxAleatorio(Q, s, rand) {
    let mx = -Infinity, n = 0, best = 0;
    for (let a = 0; a < 4; a++) {
      const v = Q[s * 4 + a];
      if (v > mx) { mx = v; best = a; n = 1; }
      else if (v === mx && rand() * ++n < 1) best = a;
    }
    return best;
  }

  // retorno descontado médio de uma política (função estado -> ação) a partir de s0
  function avaliar(acao, episodios, seed, maxPassos = 100) {
    const rand = rng(seed);
    let soma = 0, vit = 0, cap = 0;
    for (let e = 0; e < episodios; e++) {
      let s = S0, g = 0, desc = 1;
      for (let k = 0; k < maxPassos; k++) {
        const o = step(s, acao(s, rand), rand);
        g += desc * o.r; desc *= GAMMA; s = o.s;
        if (o.fim) { if (o.ev === "captura") cap++; else vit++; break; }
      }
      soma += g;
    }
    return { retorno: soma / episodios, vitoria: vit / episodios, captura: cap / episodios };
  }

  // Q-Learning do notebook: ε 1 → 0,05 (decay 0,9998 por episódio), α = 1/N(s,a)^0,7, Q0 = 0.
  // treino em fatias (para animar): devolve um objeto com .passo(nEpisodios)
  function qLearning({ episodios = 15000, seed = 2026, w = 0.7, decay = 0.9998, epsMin = 0.05 } = {}) {
    const Q = new Float64Array(NS * 4), Nsa = new Uint32Array(NS * 4), rand = rng(seed);
    let eps = 1, feitos = 0;
    return {
      Q, get feitos() { return feitos; }, get eps() { return eps; }, total: episodios,
      passo(n) {
        const fim = Math.min(episodios, feitos + n);
        for (; feitos < fim; feitos++) {
          let s = S0;
          for (let k = 0; k < 500; k++) {
            const a = rand() < eps ? (rand() * 4) | 0 : argmaxAleatorio(Q, s, rand);
            const o = step(s, a, rand), i = s * 4 + a;
            Nsa[i]++;
            let alvo = o.r;
            if (!o.fim) { const j = o.s * 4; alvo += GAMMA * Math.max(Q[j], Q[j + 1], Q[j + 2], Q[j + 3]); }
            Q[i] += (alvo - Q[i]) / Math.pow(Nsa[i], w);
            s = o.s;
            if (o.fim) break;
          }
          eps = Math.max(epsMin, eps * decay);
        }
        return feitos >= episodios;
      },
    };
  }

  // valor exato de jogar a política pi explorando: com chance ε a ação é sorteada entre as quatro
  function valorExplorando(pi, eps, o = PADRAO) {
    let V = new Float64Array(NS);
    for (let it = 0; it < 10000; it++) {
      const Vn = new Float64Array(NS);
      let maxd = 0;
      for (let s = 0; s < NS; s++) {
        if (TERM[s]) continue;
        let v = 0;
        for (let d = 0; d < 4; d++) {
          const i = s * 4 + d, p = (1 - eps) * (d === pi[s] ? o.pI : o.pO) + eps / 4;
          v += p * (o.rew[i] + o.g * V[NEXT[i]]);
        }
        Vn[s] = v;
        const dd = Math.abs(v - V[s]);
        if (dd > maxd) maxd = dd;
      }
      V = Vn;
      if (maxd < 1e-8) break;
    }
    return V;
  }

  // Monte Carlo do notebook: ε-greedy (1 → 0,05, decay 0,9998), α = 1/N(s,a), episódios truncados em 500 passos descartados.
  // every = false: First-Visit (só a primeira vez de cada par no episódio); true: Every-Visit.
  function monteCarlo({ every = false, episodios = 15000, seed = 2026, decay = 0.9998, epsMin = 0.05, maxPassos = 500 } = {}) {
    const Q = new Float64Array(NS * 4), Nsa = new Uint32Array(NS * 4), marca = new Int32Array(NS * 4).fill(-1), rand = rng(seed);
    const SA = new Int32Array(maxPassos), RW = new Float64Array(maxPassos), PRIM = new Uint8Array(maxPassos);
    let eps = 1, feitos = 0;
    return {
      Q, get feitos() { return feitos; }, total: episodios,
      passo(n) {
        const fim = Math.min(episodios, feitos + n);
        for (; feitos < fim; feitos++) {
          let s = S0, len = 0, acabou = false;
          for (; len < maxPassos; len++) {
            const a = rand() < eps ? (rand() * 4) | 0 : argmaxAleatorio(Q, s, rand);
            const o = step(s, a, rand), i = s * 4 + a;
            SA[len] = i; RW[len] = o.r;
            PRIM[len] = marca[i] !== feitos ? 1 : 0; marca[i] = feitos;
            s = o.s;
            if (o.fim) { acabou = true; len++; break; }
          }
          if (acabou) {
            let G = 0;
            for (let k = len - 1; k >= 0; k--) {
              G = RW[k] + GAMMA * G;
              if (every || PRIM[k]) { const i = SA[k]; Nsa[i]++; Q[i] += (G - Q[i]) / Nsa[i]; }
            }
          }
          eps = Math.max(epsMin, eps * decay);
        }
        return feitos >= episodios;
      },
    };
  }

  const RL = {
    N, GAMMA, NS, S0, NOMES, MOVES, COMIDAS, PATRULHA, PERSEGUINDO, DESCANSANDO, MC_MODO, MC_CONT,
    pos, lin, col, dist, idx, decode, mcIdx, terminal, transicao, step, q, rng, policyIteration, piRodadas,
    qLearning, avaliar, argmaxAleatorio, regras, valorExplorando, monteCarlo,
  };
  if (typeof module === "object" && module.exports) module.exports = RL;
  else root.RL = RL;
})(this);
