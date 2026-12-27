# AgentModelKit

[English](README.md) · [Español](README.es.md) · [npm][npm] · [Versões][releases]

CLI que configura providers e modelos de IA no **OpenCode**, no **VS Code** e no
**GitHub Copilot CLI**, com prévia e backup, no Windows, macOS e Linux. Ela grava
arquivos de configuração e não instala editores, extensões, providers nem modelos.
A ajuda e as mensagens da CLI são em inglês.

## Pré-requisitos

- [Node.js 18 ou posterior](https://nodejs.org/pt/download), de preferência LTS. Ele já inclui o `npx`.
- O cliente que você vai configurar e a chave do provider escolhido. O FreeLLMAPI exige um servidor em execução.

## Início rápido

Na pasta do projeto, veja o que seria gravado. Com `--dry-run` nada é alterado.

```console
npx --yes @pathbit/agentmodelkit@latest init --providers opencode --tiers payg --targets opencode --yes --dry-run
```

A prévia mostra `[opencode] dry run · … selected model(s)` e o caminho
`.opencode/opencode.json`. Para aplicar, repita sem `--dry-run`. A CLI responde
`updated` ou `no changes`. Defina `OPENCODE_API_KEY` no ambiente que inicia o OpenCode
ou use uma [referência a um arquivo de chave](docs/CLIENTS.pt-BR.md#opencode-no-projeto).
Se o serviço do OpenCode já roda sem a variável, execute `opencode service restart` no terminal que a tem.

Para escolher no terminal, abra o menu. Ele pede os clientes, o plano ou a conexão
e, quando necessário, a chave.

```console
npx --yes @pathbit/agentmodelkit@latest opencode
```

**↑↓** navega, **Espaço** marca, **A** marca ou limpa todos e **Enter** confirma.

Sem Node.js na máquina, use o [instalador](docs/INSTALL.pt-BR.md#instalador-do-github).

## Tarefas comuns

Acrescente os argumentos abaixo a `npx --yes @pathbit/agentmodelkit@latest`.

| Quero… | Argumentos |
| --- | --- |
| Configurar vários clientes | `opencode vscode copilot` (o provider, depois os clientes) ou `--targets all` |
| Usar um servidor FreeLLMAPI | `freellmapi vscode --connection local --url http://127.0.0.1:3001/v1` |
| Acrescentar um modelo ou provider | `add --providers <id> --models <ids>` ou `add --provider-file ./meu-provider.json` |
| Carregar os modelos recomendados | `add --providers opencode --tiers all --powerful` |
| Remover modelos que o provider deixou de listar | `prune --providers <id>` mostra, `--apply` remove |
| Atualizar o catálogo | `catalog update` |
| Ver arquivos e clientes detectados | `doctor` |
| Voltar à configuração anterior | `restore` mostra o que muda e `restore --apply` aplica. [Restauração](docs/CLIENTS.pt-BR.md#backups-e-simulação) |

`--help` lista todos os comandos e opções. Acrescente `--dry-run` para simular.
Fora do menu, sem `--targets`, o destino é o OpenCode da pasta atual, e `--project-dir <pasta>` indica outra.
Em scripts, o `--yes` depois do nome do pacote desativa as perguntas da CLI.
O `--yes` antes do nome responde à confirmação do npm.

Cada gravação guarda o arquivo anterior em uma cópia `-pbai4devs.bak` na mesma pasta
e informa o caminho. Um JSON de configuração inválido interrompe a operação antes
de escrever.

## Documentação

- [Instalação e outras formas de executar](docs/INSTALL.pt-BR.md)
- [Clientes: arquivos, credenciais e restauração](docs/CLIENTS.pt-BR.md)
- [Providers, modelos e catálogos](docs/PROVIDERS.pt-BR.md)
- [Exemplos](examples/README.pt-BR.md)
- [Como contribuir](CONTRIBUTING.pt-BR.md) · [Changelog](CHANGELOG.pt-BR.md) · [Issues](https://github.com/pathbit/AgentModelKit/issues)

## Licença

[MIT](LICENSE). Desenvolvido pela [PathBit](https://www.pathbit.com.br/).

[npm]: https://www.npmjs.com/package/@pathbit/agentmodelkit
[releases]: https://github.com/pathbit/AgentModelKit/releases
