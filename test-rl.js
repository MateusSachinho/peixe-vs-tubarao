// Confere que o rl.js reproduz o Policy Iteration do notebook. Rode: node test-rl.js
const assert = require("assert");
const RL = require("./rl.js");

let t = Date.now();
const { pi, V, hist } = RL.policyIteration();
const ms = Date.now() - t;

// números do notebook (Entrega 3 / apresentação final)
assert.deepStrictEqual(hist.map((h) => h.avaliacoes), [176, 184, 151, 121, 102, 75, 50, 13]);
assert.deepStrictEqual(hist.map((h) => h.mudancas), [16320, 8193, 4491, 1581, 298, 39, 5, 0]);
assert.deepStrictEqual(hist.map((h) => h.v0.toFixed(2)), ["-30.19", "-11.27", "-5.92", "-5.38", "-5.29", "-5.29", "-5.29", "-5.29"]);
assert.strictEqual(V[RL.S0].toFixed(6), "-5.293846");
assert.deepStrictEqual([0, 1, 2, 3].map((a) => RL.q(RL.S0, a, V).toFixed(2)), ["-44.99", "-14.18", "-19.26", "-5.29"]);
const cont = [0, 0, 0, 0];
for (let s = 0; s < RL.NS; s++) if (!RL.terminal(s)) cont[pi[s]]++;
assert.deepStrictEqual(cont, [5097, 5460, 4647, 5796]); // Cima, Baixo, Esquerda, Direita

const piEval = RL.avaliar((s) => pi[s], 20000, 7);
assert(Math.abs(piEval.retorno - V[RL.S0]) < 0.3, "PI simulado longe do notebook: " + piEval.retorno);

t = Date.now();
const ql = RL.qLearning();
while (!ql.passo(1000));
const qlEval = RL.avaliar((s, r) => RL.argmaxAleatorio(ql.Q, s, r), 1000, 7);
assert(qlEval.retorno > -10, "Q-Learning não aprendeu: " + qlEval.retorno);

// explorar: ε = 0 é a própria política; explorar custa
const v0 = RL.valorExplorando(pi, 0)[RL.S0], v5 = RL.valorExplorando(pi, 0.05)[RL.S0], v20 = RL.valorExplorando(pi, 0.2)[RL.S0];
assert(Math.abs(v0 - V[RL.S0]) < 1e-6 && v5 < v0 && v20 < v5, `explorar: ${v0} ${v5} ${v20}`);

// regras mudadas: multa pequena deixa o início melhor; regras padrão explícitas dão o mesmo número
assert.strictEqual(RL.policyIteration(RL.regras({ captura: -50 })).V[RL.S0].toFixed(6), "-5.293846");
const vLeve = RL.policyIteration(RL.regras({ captura: -5 })).V[RL.S0];
assert(vLeve > V[RL.S0], "multa -5 deveria ajudar: " + vLeve);

// Monte Carlo First e Every aprendem algo melhor que andar a esmo
const mc = {};
for (const every of [false, true]) {
  const m = RL.monteCarlo({ every });
  while (!m.passo(1000));
  mc[every] = RL.avaliar((s, r) => RL.argmaxAleatorio(m.Q, s, r), 1000, 7).retorno;
  assert(mc[every] > -25, "MC não aprendeu: " + mc[every]);
}

console.log(`ok · PI ${ms} ms, simulado ${piEval.retorno.toFixed(2)} (${(piEval.vitoria * 100).toFixed(1)}% vitórias)` +
  ` · QL ${Date.now() - t} ms, ${qlEval.retorno.toFixed(2)} (${(qlEval.vitoria * 100).toFixed(1)}% vitórias)` +
  ` · ε 5% ${v5.toFixed(2)}, 20% ${v20.toFixed(2)} · multa −5 ${vLeve.toFixed(2)} · MC first ${mc[false].toFixed(2)}, every ${mc[true].toFixed(2)}`);
