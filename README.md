# Laboratório Digital — Partida do motor trifásico com inversor de frequência

Recriação web (sem Unity) da prática do SENAI: ligação elétrica, parâmetros de fábrica, dados de placa do motor e teste de acionamento com o inversor WEG CFW500.

## Rodar
    python3 -m http.server --directory dist 8000   # abra http://localhost:8000
Sem etapa de build; serve direto no GitHub Pages (pasta `dist`).

## Testes
    node tests/model.test.mjs

## Estrutura
- `dist/layout.js` geometria e bornes · `dist/model.js` regras, IHM do CFW500 e etapas (sem DOM)
- `dist/scene.js` cena Three.js · `dist/textures.js` placas, LCD e etiqueta em canvas
- `dist/app.js` interface (menu, objetivo, dica, cabos, documentos, olhos)

## Limites
- Modo VR do original não foi implementado (há tela cheia).
- O portal do repositório de painéis não foi reproduzido.
