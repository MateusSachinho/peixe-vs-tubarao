# Peixe vs. Tubarão

Um guia interativo de aprendizado por reforço, feito a partir do projeto da disciplina
Aprendizado por Reforço (IBMEC, 2026): um peixe num mar de 5 × 5 casas aprende a comer
sem virar comida de um tubarão.

No navegador, a página:

- deixa você escolher o "cérebro" do peixe (aleatório, Policy Iteration ou Q-Learning) e vê-lo jogar;
- refaz o Policy Iteration inteiro (25.000 estados) no próprio navegador, com o mesmo resultado do notebook;
- treina um Q-Learning ao vivo e desenha a curva de aprendizado;
- deixa você jogar contra a política ótima, com o modo do tubarão aceso num diagrama;
- refaz o mapa do valor com outras regras (multa, γ, corrente, exploração) e mostra a conta de Bellman de cada casa;
- treina Q-Learning e Monte Carlo (First e Every-Visit) e põe os quatro métodos jogando lado a lado, com mapa de calor.

## Equipe

- Mateus Sachinho: [LinkedIn](https://www.linkedin.com/in/mateus-sachinho/) · [GitHub](https://github.com/MateusSachinho)
- Eduardo Peruzzo: [LinkedIn](https://www.linkedin.com/in/eduardo-peruzzo/) · [GitHub](https://github.com/Eduardo-Peruzzo)
- Estevão Moraes: [LinkedIn](https://www.linkedin.com/in/estevao-moraes/) · [GitHub](https://github.com/EstevaoMO)

## Arquivos

- `rl.js`: o ambiente (MDP) e os algoritmos, traduzidos do notebook para JavaScript.
- `app.js`: tabuleiros, gráfico e interações da página.
- `test-rl.js`: confere que o Policy Iteration em JS reproduz os números do notebook (`node test-rl.js`).

## Rodar localmente

```
python -m http.server 8000
```

e abrir `http://localhost:8000`.

## Segurança e privacidade

- Página estática: sem formulários, cookies, armazenamento local, analytics ou chamadas de rede feitas pelo script.
- Content-Security-Policy no `<meta>` do `index.html`: só scripts do próprio site, nada de script inline, `eval`, iframes, plugins ou envio de formulários.
- O GitHub Pages não permite cabeçalhos HTTP próprios; ao publicar, deixe ligado **Enforce HTTPS** em Settings → Pages.

## Imagens

Desenho e fotos de domínio público ou com licença Creative Commons; os créditos completos estão no rodapé da página.
