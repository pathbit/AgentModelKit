# Contribuição

[English](CONTRIBUTING.md) · [Español](CONTRIBUTING.es.md)

O AgentModelKit é um projeto da PathBit. Mudanças entram na `main` depois de verificadas.

## Ambiente

Use [Node.js 18 ou posterior](https://nodejs.org/pt/download) com npm.
Clone o projeto com Git e entre no checkout para testar.

```console
git clone https://github.com/pathbit/AgentModelKit.git
cd AgentModelKit
npm run check
npm test
npm run test:package
```

O checkout usa módulos nativos do Node.js e vem sem lockfile. Execute
as verificações diretamente após clonar. Para conferir apenas uma mudança
na CLI, use `node src/agentmodelkit.mjs --help` ou `npm run cli -- --help`.

`npm run check` confere a estrutura e os catálogos, `npm test` roda a suíte
unitária e de integração local e `npm run test:package` empacota a CLI e
executa os binários com npm exec em cache e perfis temporários. Os testes de
integração usam servidores HTTP de fixture e perfis e chaves fictícios temporários, sem exigir
credenciais reais. A CI roda as verificações em Windows, macOS e Linux. Para consultar as
fontes externas de catálogo em modo de prévia, execute
`npm run catalog:update -- --dry-run`.

Em macOS com os clientes instalados, `npm run test:gateways` inclui os testes de
inferência com um gateway local sintético. Eles cobrem o Custom Endpoint do VS Code
Desktop, os motores do Codex e do OpenCode, o protocolo do Claude Code e um provedor
externo do MiMo Code CLI, com perfis descartáveis e chaves fictícias.

Use `COPILOT_HOME`, `VSCODE_USER_DIR` e `AGENTMODELKIT_CATALOG_DIR` para isolar
experiências dos seus perfis habituais.

Ao alterar um provider ou cliente, teste a configuração gerada, sua coexistência com entradas existentes e a falha de gravação ou de consulta à origem. Ao atualizar dados, regenere-os conforme [data/README.pt-BR.md](data/README.pt-BR.md) e confira os IDs em [data/curation.json](data/curation.json).

Use inglês para código-fonte, scripts, testes e mensagens do terminal. Todo documento existe em inglês (sem sufixo), português do Brasil (`.pt-BR.md`) e espanhol (`.es.md`), na mesma pasta, com o seletor de idioma na primeira linha abaixo do título. Atualize os três juntos e aponte os links para o mesmo idioma. `npm run check` recusa português fora das traduções e um documento sem elas.

Envie o pull request do seu fork para `main` e confira os testes da CI antes de pedir revisão. O mantenedor autoriza a criação da tag e a publicação seguindo o [processo de release](docs/RELEASE.pt-BR.md).

## AgentDevKit

O projeto é mantido pela PathBit junto com o [AgentDevKit](https://github.com/pathbit/AgentDevKit). A [pasta compartilhada](https://github.com/pathbit/AgentModelKit/blob/main/.pbai4devs/README.md) reúne os recursos dele.

O arquivo [.pbai4devs/project.json](https://github.com/pathbit/AgentModelKit/blob/main/.pbai4devs/project.json) registra o idioma português e o cliente Codex. Com [Node.js 24 LTS ou posterior](https://nodejs.org/pt/download), execute na raiz do clone:

```console
node .pbai4devs/scripts/sincronizar-agentes/SCRIPT.mjs
node .pbai4devs/scripts/sincronizar-agentes/SCRIPT.mjs --check
```

A sincronização recria `AGENTS.md`, `.agents/` e `.codex/` no checkout. O Git ignora esses arquivos. As referências locais do Copilot em `.github` também ficam ignoradas, e a infraestrutura do GitHub fica versionada. Para mudar a seleção compartilhada, revise o manifesto e repita a sincronização.
