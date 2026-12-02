# AgentModelKit

[English](README.en.md) · [Español](README.es.md) · [Documentação](docs/README.md) · [Exemplos](examples/README.md)
· [Pacote no npmjs][npm-package] · [Versões no GitHub][github-releases]

O AgentModelKit configura providers e modelos de IA no **OpenCode**, no **VS Code** e no **GitHub Copilot CLI**. A CLI roda no Windows, macOS e Linux, aceita parâmetros para automação e oferece um seletor no terminal. O projeto é mantido pela PathBit junto com o [AgentDevKit](https://github.com/pathbit/AgentDevKit).

O guia também cobre a configuração nativa dos modelos no **Codex CLI** e
no **Claude Code**. [Configuração dos cinco clientes](docs/CLIENTS.md).

A ajuda e as mensagens da CLI são exibidas em inglês.

## Pré-requisitos

O instalador abaixo prepara o Node.js e o npm quando necessário. Para
executar diretamente pelo npm, use [Node.js 18 ou posterior](https://nodejs.org/pt/download),
de preferência uma versão LTS com suporte. A distribuição oficial inclui npm e npx.
Se preferir `dlx`, use [pnpm][pnpm-install] ou [Yarn moderno][yarn-install].

Para usar os modelos, instale o cliente escolhido e configure a credencial
exigida pelo provider. Se escolher FreeLLMAPI, use uma instância em execução.
O [Git][git-download] é necessário para executar por uma URL Git ou
clonar o repositório.

## Início rápido

### Instalar a partir do GitHub

Na pasta do seu projeto, baixe e execute o script do seu sistema.
O instalador reaproveita um Node.js compatível com npm. Quando falta,
baixa uma distribuição oficial LTS para o cache do usuário e verifica
a integridade antes de usar. O menu abre no terminal interativo.

**macOS e Linux**

```sh
curl -fL -o install.sh https://raw.githubusercontent.com/pathbit/AgentModelKit/main/install.sh
bash install.sh
```

**Windows PowerShell**

```powershell
Invoke-WebRequest -UseBasicParsing -Uri https://raw.githubusercontent.com/pathbit/AgentModelKit/main/install.ps1 -OutFile install.ps1
Unblock-File -LiteralPath .\install.ps1
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1
```

O fluxo usa Bash e curl ou wget no macOS e Linux e PowerShell no
Windows. Em um clone, execute o script que já está na raiz.
Para voltar à configuração anterior mais tarde, use
`bash install.sh restore` ou `powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1 restore`.

### Usar o npm

Na pasta do projeto, execute pelo [npmjs][npm-package], sem login.
Confira a versão e visualize a configuração de OpenCode Console (PAYG)
com os modelos do catálogo local do AgentModelKit.

```console
npx --yes @pathbit/agentmodelkit@latest --version
npx --yes @pathbit/agentmodelkit@latest init --providers opencode --tiers payg --targets opencode --yes --dry-run
```

A prévia mostra uma linha como `[opencode] dry run · … selected model(s)`
com o caminho `.opencode/opencode.json`. Para aplicar, retire `--dry-run` e
execute o mesmo comando. A CLI informa `updated` ou `no changes`. Para
autenticar no Console, defina `OPENCODE_API_KEY` no ambiente que inicia o
OpenCode ou use uma [referência a um arquivo de chave](docs/CLIENTS.md#opencode-no-projeto).

Para usar o menu interativo, rode o comando abaixo.

```console
npx --yes @pathbit/agentmodelkit@latest opencode
```

Use **↑↓** para navegar, **Espaço** para marcar clientes, **A** para
marcar todos ou limpar a seleção e **Enter** para confirmar. O assistente
pede também o plano ou a conexão e, quando necessário, a chave.

Para usar outra pasta no OpenCode, passe `--project-dir <pasta>`. Confira
os caminhos e a quantidade de modelos em cada cliente com
`npx --yes @pathbit/agentmodelkit@latest doctor`. Para verificar a autenticação, selecione um modelo no cliente, envie
uma mensagem e confirme que recebeu uma resposta.

| Quero… | Opção rápida |
| --- | --- |
| Escolher os agentes do projeto | Marque vários no menu, passe `vscode copilot` após o provider ou use `--targets all`. |
| Acrescentar um modelo ou provider | Use `add --providers <id> --models <ids>` ou `add --provider-file ./meu-provider.json`. |
| Carregar modelos recomendados | Acrescente `--powerful`. |
| Atualizar o catálogo | Use `catalog update`. |
| Conferir e remover modelos ausentes | Execute `prune --providers <id>` e acrescente `--apply` para aplicar. |
| Voltar à configuração anterior | Execute `restore`. Passe o caminho de uma cópia apenas para escolher outra versão. [Restauração dos arquivos](docs/CLIENTS.md#backups-e-simulação). |
| Ver os arquivos e clientes detectados | Execute `doctor`. |

## Outras formas de executar

Use um dos gerenciadores abaixo para executar o pacote do npmjs.
`@latest` pede a versão marcada como mais recente no npmjs. Fixe o número
para repetir a mesma configuração em automações.

| Gerenciador | Última release estável | Versão fixa |
| --- | --- | --- |
| npm | `npx --yes @pathbit/agentmodelkit@latest --version` | `npx --yes @pathbit/agentmodelkit@0.0.3 --version` |
| pnpm | `pnpm dlx @pathbit/agentmodelkit@latest --version` | `pnpm dlx @pathbit/agentmodelkit@0.0.3 --version` |
| Yarn | `yarn dlx @pathbit/agentmodelkit@latest --version` | `yarn dlx @pathbit/agentmodelkit@0.0.3 --version` |

Depois de conferir a versão, troque `--version` por `init` e as opções do
início rápido.
Veja as referências do [pnpm][pnpm-dlx] e do [Yarn moderno][yarn-dlx].

Se pnpm ou Yarn aplicar um intervalo mínimo desde a publicação,
`@latest` pode resolver para uma versão anterior. Confira a saída de
`--version`. Para uma versão recém-publicada, aguarde até ela ficar disponível
ou use o fluxo com `npx`. Uma versão fixa também pode ser recusada
enquanto estiver sujeita ao intervalo mínimo.
[Política do pnpm][pnpm-age] · [Política do Yarn][yarn-age]

### Alternativas opcionais do GitHub

O tarball de um GitHub Release e a branch `main` também podem ser usados.
O npm 12 ou posterior exige liberação para essas origens. No npm 11 ou
anterior, omita `--allow-remote=root` ou `--allow-git=root`.
[Opções oficiais do npm][npm-source-options].

#### Pelo GitHub Release

Use o arquivo `.tgz` de uma versão publicada. Node.js e o `npx` que vem com ele bastam.

```console
npx --yes --allow-remote=root https://github.com/pathbit/AgentModelKit/releases/download/v0.0.3/agentmodelkit-0.0.3.tgz --version
```

#### Direto do código no GitHub

Com [Git instalado][git-download], execute a versão em desenvolvimento da branch `main`.

```console
npx --yes --allow-git=root "git+https://github.com/pathbit/AgentModelKit.git#main" --version
```

## Uso direto e automação

O `npx` baixa o pacote no cache do npm e executa a CLI. O comando configura os arquivos dos clientes e não instala editores, extensões, providers, runtimes ou modelos. Uma operação `--dry-run` não grava configuração, credenciais nem backups.

Para usar os exemplos pelo GitHub, troque o prefixo `npx --yes @pathbit/agentmodelkit` pelo comando da origem escolhida até a URL, nas [outras formas de executar](#outras-formas-de-executar). Preserve as opções do npm indicadas para sua versão e acrescente os argumentos do exemplo após a URL.

```bash
# Configura o OpenCode no VS Code e no Copilot CLI.
npx --yes @pathbit/agentmodelkit opencode vscode copilot

# Configura FreeLLMAPI local no VS Code (o assistente pede a chave unificada).
npx --yes @pathbit/agentmodelkit freellmapi vscode --connection local --url http://127.0.0.1:3001/v1

# Simula a configuração do FreeLLMAPI local nos três clientes.
npx --yes @pathbit/agentmodelkit freellmapi --targets all --url http://127.0.0.1:3001/v1 --dry-run

# Acrescenta os modelos da curadoria do Go e Console e simula a configuração.
npx --yes @pathbit/agentmodelkit add --providers opencode --tiers all --powerful --dry-run
```

O `--yes` **após o nome do pacote** desativa as perguntas do AgentModelKit. O `--yes` antes do nome responde à confirmação do npm para uso do cache.

Para configurar o OpenCode em outra pasta, use `--project-dir <pasta>`. Sem `--targets`, a CLI também usa o OpenCode como destino padrão em modo não interativo. Use `--targets all` para incluir os três clientes.

## Acrescentar, substituir e remover modelos

- `add` e `init` acrescentam modelos e atualizam as entradas selecionadas. Outros modelos e providers continuam disponíveis.
- `--replace` substitui a seleção gerenciada dos providers indicados, depois de criar backups. Veja o efeito primeiro com `--dry-run`.
- `--models` aceita IDs separados por vírgula. Use `<grupo>/<modelo>` para distinguir o mesmo ID em Go e PAYG.
- `--default-model` define o modelo padrão do Copilot CLI explicitamente. Passe o ID do modelo ou a seleção qualificada exibida pelo comando.
- `prune` consulta a lista completa da origem e mostra quais modelos gerenciados deixaram de constar ali. Adicione `--apply` para remover. Um modelo ainda anunciado pelo FreeLLMAPI, mesmo sem chave ou com quota temporariamente esgotada, permanece configurado.

```bash
npx --yes @pathbit/agentmodelkit prune --providers opencode
npx --yes @pathbit/agentmodelkit prune --providers opencode --apply
npx --yes @pathbit/agentmodelkit prune --url 'https://llm.example.com/v1/t/EXAMPLE_TOKEN'
```

Cada gravação que substitui um arquivo existente preserva os bytes anteriores em uma cópia com sufixo `-pbai4devs.bak`, na mesma pasta. O comando informa os caminhos dos backups. Se um JSON de configuração estiver inválido, a operação é interrompida antes de escrever qualquer cliente.

## Providers e catálogos

| Provider | Opções |
| --- | --- |
| OpenCode | `--tiers go` para assinatura e `--tiers payg` para Console. `all` inclui ambos. O OpenCode Free é restrito ao próprio OpenCode. As entradas Free aparecem em `catalog list` para consulta. |
| FreeLLMAPI | No modo local, informe a URL e a chave unificada. Uma URL de agente já inclui a credencial. O roteador padrão é `auto`. Veja [conexão remota e modos avançados](docs/PROVIDERS.md#freellmapi). |
| Provider manual | Passe um [manifesto JSON](examples/provider.local.example.json) com `--provider-file`. Pode repetir a opção para incluir mais de um provider. |

`--powerful` carrega a seleção editorial em [data/curation.json](data/curation.json). No FreeLLMAPI ela inclui estratégias do roteador. Em um provider manual, declare os modelos recomendados em `powerfulIds`. A curadoria usa dados versionados e pode ser revisada mensalmente. O AgentModelKit não chama um modelo de IA para fazer essa seleção.

```bash
# Lista os catálogos em uso.
npx --yes @pathbit/agentmodelkit catalog list

# Busca o catálogo oficial do OpenCode e a distribuição assinada do FreeLLMAPI.
npx --yes @pathbit/agentmodelkit catalog update

# Atualiza somente uma fonte sem gravar.
npx --yes @pathbit/agentmodelkit catalog update --source opencode --dry-run

# Carrega modelos de um endpoint que você já tem, usando um manifesto local.
npx --yes @pathbit/agentmodelkit add --provider-file ./meu-provider.json --dry-run
```

Os catálogos acompanham o pacote em `data/`. `catalog update` atualiza um cache separado dos arquivos do pacote. Para consultar o OpenCode ao vivo durante a configuração, use `--live`. A consulta ao vivo do FreeLLMAPI para configuração usa o servidor indicado, enquanto o catálogo público é uma referência das opções do produto. [Detalhes das origens, do cache e da rotina mensal](data/README.md).

## Credenciais e clientes

- **OpenCode 2** lê modelos em `.opencode/opencode.json`. A chave fica como referência a uma variável de ambiente do provider ou ao caminho informado com `--key-file`. Use `--no-save-key` para manter só o arquivo que você informou.
- Para o **Copilot CLI**, o formato de providers nomeados utiliza `apiKey` no próprio `providers.json`. Use `--key-file`, a variável `OPENCODE_API_KEY` ou `FREELLMAPI_API_KEY`, ou o prompt protegido do terminal. `--no-save-key` evita uma segunda cópia em `.key`. Em sistemas POSIX, os arquivos gerenciados e backups usam permissões restritas.
- No **VS Code**, os comandos guiados configuram a autenticação nos cabeçalhos do perfil de usuário. Mantenha o perfil e os backups privados. Para usar o armazenamento de segredos do editor, veja [Clientes](docs/CLIENTS.md#vs-code).
- `doctor` lista versões, caminhos e presença de arquivos de chave sem imprimir os valores. Para caminhos personalizados, backups e restauração, veja [Clientes](docs/CLIENTS.md).

## Desenvolvimento e publicação

```bash
npm run check
npm test
npm run test:package
```

Em macOS com os clientes instalados, rode `npm run test:gateways`
para incluir os testes de inferência com um gateway local sintético.
Eles cobrem o Custom Endpoint do VS Code Desktop, os motores do Codex
e do OpenCode, o protocolo do Claude Code e um provedor externo do
MiMo Code CLI. Os testes usam perfis descartáveis e chaves fictícias.

O [guia de contribuição](CONTRIBUTING.md) explica como testar o checkout
sem executar uma instalação de dependências. A `main` recebe as mudanças
revisadas. O mantenedor aprova a tag após os testes. O
[processo de publicação](docs/RELEASE.md) valida e reaproveita o mesmo
tarball no npmjs, GitHub Packages e GitHub Release.

---

## AgentDevKit

A [pasta compartilhada](https://github.com/pathbit/AgentModelKit/blob/main/.pbai4devs/README.md) reúne os recursos do AgentDevKit.

O arquivo [.pbai4devs/project.json](https://github.com/pathbit/AgentModelKit/blob/main/.pbai4devs/project.json) registra o idioma português e o cliente Codex. Com [Node.js 24 LTS ou posterior](https://nodejs.org/pt/download), execute na raiz do clone:

```console
node .pbai4devs/scripts/sincronizar-agentes/SCRIPT.mjs
node .pbai4devs/scripts/sincronizar-agentes/SCRIPT.mjs --check
```

A sincronização recria `AGENTS.md`, `.agents/` e `.codex/` no checkout. O Git ignora esses arquivos. As referências locais do Copilot em `.github` também ficam ignoradas, e a infraestrutura do GitHub fica versionada. Para mudar a seleção compartilhada, revise o manifesto e repita a sincronização.

---

<a id="contribuição-e-proteção-da-branch"></a>

## Contributing and Branch Protection

- Envie o pull request do seu fork para `main` e confira os testes da CI antes de pedir revisão.
- Consulte o [guia de contribuição](CONTRIBUTING.md). Para bugs ou pedidos de suporte a novos providers, abra uma [issue](https://github.com/pathbit/AgentModelKit/issues).

---

<a id="-licença"></a>

## 📄 License

O projeto usa a Licença MIT. Leia o texto completo em [LICENSE](LICENSE).

A licença permite usar, modificar e distribuir o software, inclusive para fins comerciais, desde que os avisos de direitos autorais e da licença acompanhem as cópias. O software é fornecido sem garantia.

[npm-source-options]: https://docs.npmjs.com/cli/v12/commands/npm-install/#allow-remote
[npm-package]: https://www.npmjs.com/package/@pathbit/agentmodelkit
[github-releases]: https://github.com/pathbit/AgentModelKit/releases
[git-download]: https://git-scm.com/install/
[pnpm-install]: https://pnpm.io/installation
[yarn-install]: https://yarnpkg.com/getting-started/install
[pnpm-age]: https://pnpm.io/settings/dependency-resolution#minimumreleaseage
[pnpm-dlx]: https://pnpm.io/cli/pnx
[yarn-dlx]: https://yarnpkg.com/cli/dlx
[yarn-age]: https://yarnpkg.com/configuration/yarnrc#npmMinimalAgeGate

---

Developed with ❤️ by [Pathbit](https://www.pathbit.com.br/)
