# Laboratório de montagem de painéis industriais

Simulador 3D para montagem mecânica e conexão de um comando industrial de 24 Vcc, com suporte a computador, celular e modo VR via WebXR.

## Acesso online

A raiz do repositório tem um `index.html` que redireciona para `dist/`, então o endereço funciona mesmo se o Pages estiver configurado como "Deploy from a branch".

Publicado pelo GitHub Pages em https://luciano-cognisense.github.io/montagem_paineis/ (HTTPS, necessário para o modo VR). A publicação roda a cada push na `main` (`.github/workflows/pages.yml`) e executa os testes antes.

## Executar localmente

Na raiz do repositório:

```sh
python -m http.server 8000 --directory dist
```

Abra http://localhost:8000. Os arquivos do Three.js estão incluídos em `dist/vendor`; não é necessário instalar dependências.

## Realidade virtual

No navegador do headset, abra uma hospedagem HTTPS e selecione **Entrar em VR**. Esta versão utiliza controles rastreados: gatilho para operar; manter pressionado para mover peças, apertar parafusos e conduzir cabos. A bandeja, as instruções e o material técnico estão disponíveis no ambiente.

A sessão imersiva, o conforto e o desempenho ainda precisam de validação em um Meta Quest físico. Os testes automatizados verificam a lógica de interação.

## Verificações

Requer Node.js. Execute `node test-progress.cjs`, `node test-model.cjs`, `node test-physical.cjs`, `node test-industrial.cjs`, `node test-guidance.cjs`, `node test-cable-trace.cjs`, `node test-drag-model.cjs` e `node test-vr.cjs`.

O progresso é salvo no navegador e não acompanha o usuário entre dispositivos. O laboratório é um recorte didático: as geometrias e os movimentos simplificados não representam certificação ou dimensionamento de um painel físico.

## Origem da versão

Versão com VR publicada a partir do commit `6a4a890c86246da7fa2bfe575600c19dea7a1878` do projeto original. O simulador 2D permanece separado.

Three.js e seus componentes mantêm a licença em `dist/vendor/THREE-LICENSE.txt`.

## Versão 1.4.0 · botoeiras, sinaleiros, bornes e fonte com geometria real

- Geometria derivada dos arquivos STEP do AutomationDirect (`dist/ad-models.js`): botoeiras S0/S1 (base, bloco de contato e atuador do **GCX3101/GCX3102**), sinaleiros H1 a H3 (cabeça e suporte do **GCX3201-24**), bornes X1 a X4 (três blocos **DINnector DN-T12-A** cada) e fonte PS1 (**Rhino PSB24-060S**). No modo de compatibilidade (SVG) continuam os modelos procedurais.
- Os STEP do contator **CWC016-01-30V24** e do relé **RW17-1D3** têm a mesma geometria dos modelos WEG já usados; o código do relé passou a ser 1D3 (conforme o catálogo).
- **A confirmar:** o laboratório pode usar a linha WEG CSW (botoeiras e sinaleiros) e outra fonte; os modelos GCX/PSB são aproximações. X1–X4 usam três DN-T12-A por conjunto e uma ponte DN-3J2Y pré-instalada. Cada ponta exige aperto. O CWC016-01-30V24 tem bobina de 208-240 Vca e 1 NF interno; a variante funcional simulada é CWC016-10-30C03 (24 Vcc, 1 NA).
- O bloco auxiliar **BFC0-11** (STEP do AutomationDirect) agora é o modelo real, encaixado na face do contator; K23/K24 ficam na coluna da esquerda, mas a correspondência com a numeração do bloco (e se o lab usa BFC0-11 ou BFC0-20) continua **a confirmar**.
- Antes de publicar, confirme os termos de uso dos arquivos CAD (WEG e AutomationDirect).

## Versão 1.3.0 · modelos 3D reais da WEG

- O contator **CWC07...16** e o relé de sobrecarga **RW17-1D3** usam geometria derivada dos arquivos CAD oficiais da WEG (IGES), simplificada para a web em `dist/weg-models.js`. No modo de compatibilidade (SVG) continuam os modelos procedurais simples.
- O RW17 aparece encaixado direto nos bornes inferiores do contator, como no produto real.
- Bornes do contator conforme o folheto WEG 50098600: 1/L1, 3/L2, 5/L3, 13NO, A1+ em cima e 2/T1, 4/T2, 6/T3, 14NO, A2− embaixo. Os bornes 95-98 do relé e o bloco frontal BFC0 (2º contato NA) continuam **a confirmar** no produto físico.
- Antes de publicar, confirme os termos de uso dos arquivos CAD da WEG.

## Versão 1.2.0 · ângulos, cores, miniaturas e esquema

- **Alternar visão** abre a lista de ângulos (o atual fica destacado) e Abrir/Fechar porta; a barra de câmera foi removida.
- **Cores de fio** conforme a IEC 60204-1 (a confirmar na norma adotada): comando 24 Vcc = azul; vermelho, preto e laranja ficam disponíveis, mas uma cor fora do padrão gera aviso.
- **Miniaturas vetoriais** na bandeja (componentes, blocos, ferramentas e cabos) em `dist/icons.js`.
- **Modelos 3D**: contator com os seis bornes de potência numerados, fonte PS1 em trilho DIN com bornes e LED DC OK, marcações I/O nas botoeiras.
- **Esquema elétrico** em escada (`dist/schematic.js`) no Material técnico, com ligações feitas em verde, e tabela de ligações com cor e ✓.

## Versão 1.1.0 · interface e ambiente

- **Código legível:** `dist/*.js`, `dist/*.css` e `dist/index.html` formatados com Prettier (`.prettierrc.json`). A interface nova está em módulos próprios: `ui.js` (objetivo, tutorial, conclusão, avisos, FPS), `progress.js` (etapas, subetapas e contagens, com `test-progress.cjs`) e `environment.js` (oficina 3D).
- **Identidade visual:** `theme.css` aplica a identidade do laboratório de inversores (barra azul, menu lateral escuro com ícones, destaque ciano, modais cinza, rodapé com versão e FPS) por cima de `style.css`.
- **Interface:** menu lateral (Ementa, Material técnico, Verificar etapa, Alternar visão, Dica, Tutorial, Registro, Reiniciar), aba de objetivo recolhível com subetapas e contagem, tutorial em seis páginas (abre na primeira visita), tela de conclusão com resumo, avisos de erro sobre a cena.
- **Ambiente 3D:** sala com piso, paredes, teto com vigas e luminárias, janelas, quadro, armários, mesas com computadores e demarcação de segurança. Não é construído no modo de compatibilidade (SVG).
- **Pendências conhecidas:** o FPS e o desempenho em celular e Meta Quest ainda precisam de medição em aparelho real; `style.css` mantém regras antigas que o `theme.css` sobrepõe.

## v1.5.0 — escala 1:1

- Gabinete de 600 × 800 × 250 mm sobre a bancada (grupo `cab`, 1 unidade = 400 mm = 0,4 m no mundo).
- Contator, BFC0, relé, botoeiras, sinaleiros, blocos X e fonte em 0,0025 por mm nas três direções (1 mm = 1 mm).
- Trilho DIN 35 × 7,5 mm; layout refeito sobre o trilho. Cabos, rotas e câmeras em coordenadas do gabinete.
- A confirmar: bornes P/N da fonte (bloco superior do PSB24), porta (espessura ainda estilizada), canaletas (30 × 30 mm, não 1:1), VR não reverificado.

## v1.5.2 — dimensões reais e cenário enxuto

- Gabinete em chapa de 2 mm (600 × 800 × 250 mm), placa de montagem de 3 mm sobre espaçadores, porta com abas de retorno, maçaneta e dobradiças em escala.
- Canaletas 40 × 60 mm na placa e 25 × 25 mm no verso da porta; trilho DIN 35 × 7,5 mm; sinaleiros e botões montados sobre a porta de 2 mm, com a cota do CAD GCX.
- Bancada 1800 × 900 mm a 0,90 m. Cenário reduzido ao que faz sentido numa oficina: sala, janelas, luminárias, quadro com o esquema, avisos e extintor.
- Liberdade de realismo apenas no cenário e nas etiquetas de legibilidade.
