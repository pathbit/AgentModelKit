# Contribuição

[English](CONTRIBUTING.en.md) · [Español](CONTRIBUTING.es.md)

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
na CLI, use `node src/agentmodelkit.mjs --help`.

`npm run check` confere a estrutura e os catálogos, `npm test` roda a suíte
unitária e de integração local e `npm run test:package` empacota a CLI e
executa os binários com npm exec em cache e perfis temporários. Os testes de
integração usam fixtures, sem exigir credenciais reais. Para consultar as
fontes externas de catálogo em modo de prévia, execute
`npm run catalog:update -- --dry-run`.

Use `COPILOT_HOME`, `VSCODE_USER_DIR` e `AGENTMODELKIT_CATALOG_DIR` para isolar
experiências dos seus perfis habituais.

Ao alterar um provider ou cliente, teste a configuração gerada, sua coexistência com entradas existentes e a falha de gravação ou de consulta à origem. Ao atualizar dados, regenere-os conforme [data/README.md](data/README.md) e confira os IDs em [data/curation.json](data/curation.json).

Use inglês para código-fonte, scripts, testes e mensagens do terminal. Atualize a documentação em português do Brasil, inglês e espanhol em conjunto. O Markdown sem sufixo é o padrão em português brasileiro. Mantenha as traduções na mesma pasta com `.en.md` e `.es.md` e aponte os links para o idioma correspondente.

O mantenedor autoriza a criação da tag e a publicação seguindo o [processo de release](docs/RELEASE.md).
