# Laboratório de montagem de painéis industriais

Simulador 3D para montagem mecânica e conexão de um comando industrial de 24 Vcc, com suporte a computador, celular e modo VR via WebXR.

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

Requer Node.js. Execute `node test-model.cjs`, `node test-physical.cjs`, `node test-industrial.cjs`, `node test-guidance.cjs`, `node test-cable-trace.cjs`, `node test-drag-model.cjs` e `node test-vr.cjs`.

O progresso é salvo no navegador e não acompanha o usuário entre dispositivos. O laboratório é um recorte didático: as geometrias e os movimentos simplificados não representam certificação ou dimensionamento de um painel físico.

## Origem da versão

Versão com VR publicada a partir do commit `6a4a890c86246da7fa2bfe575600c19dea7a1878` do projeto original. O simulador 2D permanece separado.

Three.js e seus componentes mantêm a licença em `dist/vendor/THREE-LICENSE.txt`.
