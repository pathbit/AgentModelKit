# Changelog

[English](CHANGELOG.md) · [Español](CHANGELOG.es.md)

## 0.0.5

- A automação de tags repete consultas ao GitHub quando há falhas na leitura dos jobs de CI e exige uma única decisão de build antes de criar a tag da versão.
- A verificação de idioma agora acompanha comentários HTML em várias linhas e indica a linha de cada ocorrência.
- Os guias de contribuição agora usam o comando de sincronização do AgentDevKit 0.1.0. A CLI e os catálogos de modelos incluídos no pacote continuam iguais.

## 0.0.4

- Comandos novos: `restore [cliente | cópia]` volta à configuração anterior do projeto e dos perfis, `backup <arquivo> --apply` guarda uma cópia avulsa e `rollback vscode --apply` desfaz a última gravação no perfil do VS Code. A `0.0.3` não os tinha.
- `restore` só mostra o que mudaria. Com `--apply`, grava e guarda cada arquivo que substitui. Sem caminho, só escolhe cópias que o kit registrou ou nomeou, e a configuração registrada vem antes de qualquer cópia de `backup`. Pelo caminho, aceita também as cópias de `backup`, de `rollback` e da chave salva.
- As cópias automáticas passam a usar o sufixo `-pbai4devs.bak`, e cada gravação registra o histórico em `<arquivo>.agentmodelkit.restore.local.json`, sem o caminho da pasta.
- Em um repositório Git, cópias e registros entram no `.gitignore` da própria pasta. Antes a cópia de um `opencode.json` com a chave aparecia em `git status`.
- `install.sh` e `install.ps1` são publicados na release. Instalam o pacote dessa versão depois de conferir o SHA-256 e exigem só o Node.js 18+, que baixam quando falta.
- `--vscode-path <arquivo>` indica o `chatLanguageModels.json` de um perfil específico do VS Code.
- Reaplicar `init` ou `add` no OpenCode preserva a referência à chave existente. Antes a referência `{env:…}` ou `{file:…}` podia ser trocada.
- `doctor` só executa `copilot`, `code` e `opencode` encontrados em pastas absolutas do `PATH`. Antes um programa com esse nome na pasta atual podia ser executado.
- `doctor` diz quando encontrou o programa mas não conseguiu ler a versão. Antes informava `not found on PATH` se ele demorasse mais de 4 s ou terminasse com erro.
- A CLI avisa quando a chave segue por HTTP sem TLS para outra máquina.
- `--port` indica o servidor FreeLLMAPI mesmo quando `FREELLMAPI_URL` está definida no ambiente. Antes a variável prevalecia e a opção era ignorada.
- Quando a consulta de modelos ou do catálogo não alcança o servidor, o erro informa o servidor e o motivo. Antes a mensagem era só `fetch failed`.
- `catalog --source` com um valor desconhecido informa as origens aceitas.
- O README ficou com o início rápido e as tarefas comuns. O instalador, a versão fixa, pnpm, Yarn e as origens do GitHub estão em `docs/INSTALL.md`.
- `docs/CLIENTS.md` trata dos três clientes que a CLI configura. Codex CLI, Claude Code e os clientes do roadmap estão em `docs/CLIENTS-MANUAL.md`.
- O inglês passa a ser o idioma principal da documentação, nos arquivos sem sufixo, com cópias em português (`.pt-BR.md`) e espanhol (`.es.md`).
- A CI valida a documentação sem montar o pacote e só monta a distribuição quando as entradas dela mudam.
- Ctrl+C no meio de uma gravação deixa de interromper o conjunto de arquivos pela metade. A gravação termina, as travas `.agentmodelkit.lock` são removidas e só então o comando encerra. Antes as travas ficavam no disco e toda execução seguinte parava em `File busy`.
- A mensagem `File busy` informa o caminho da trava `.agentmodelkit.lock`, que pode ser apagada quando nenhum outro comando do AgentModelKit está em execução. Uma trava deixada por uma execução encerrada à força bloqueava o arquivo sem dizer o que remover.
- Uma opção escrita como `--key=valor` ou `-kvalor` é recusada sem repetir o valor na mensagem de erro, e a mensagem pede o valor depois de um espaço. Antes a chave aparecia inteira em `Unknown option`.
- A lista de modelos e o catálogo lidos da rede passam a ter limite de 16 MiB. Uma resposta maior, cortada ou que não é JSON gera um erro com o nome do servidor. Antes o corpo era lido inteiro para a memória e o erro era `Unexpected token` ou só o aviso de tempo esgotado.
- Uma lista de modelos com caracteres de controle em algum ID é recusada, e um nome com esses caracteres ou que não é texto dá lugar ao ID. Antes uma sequência de escape enviada pelo servidor chegava ao menu e à lista de remoções e podia limpar a tela ou trocar o título do terminal.
- As opções podem vir antes do comando, como em `--yes init` ou `--dry-run restore`. Antes o comando precisava ser o primeiro argumento e a CLI respondia `Unexpected argument: init`.
- `--key-file` e `--provider-file` aceitam um link simbólico para o arquivo, como os segredos montados por Docker e Kubernetes. Antes a CLI parava em `Expected a regular file`.
- Um `--provider-file` que não existe é informado como não encontrado. Antes o erro era `Invalid manifest`.
- No Windows, gravar um arquivo logo depois de apagar outro com o mesmo nome não falha mais com `File changed during writing`.
- A pasta `.opencode` criada pela CLI fica com as permissões normais do projeto (`755` com a umask padrão). Antes era criada como `700`, e outros usuários e contêineres não liam o `opencode.json`, que é gravado legível. As pastas de perfil e de chaves continuam `700`.
- Uma chave com caractere de controle ou fora do Latin-1, como o espaço de largura zero que vem junto ao copiar, é recusada antes de qualquer gravação. Antes era salva no arquivo `.key` e nas configurações, e nenhum cliente conseguia enviá-la.
- Um cache de catálogo com JSON válido mas sem as listas de modelos gera `Invalid cache … Run catalog update`. Antes o erro era `Cannot read properties of undefined`.
- `npm run test:package` funciona com npm 12, `npm test` usa um HOME temporário e `npm run check` valida as âncoras dos links e as regras de idioma.
- A release automática falha quando os arquivos distribuídos mudam sem aumento da versão. Antes a publicação era pulada em silêncio.
- Um provider manual cuja lista traz os IDs como `models/<id>`, como a do Google AI Studio, deixa de perder modelos. Antes `--live` recusava todos e `prune --apply` removia os que funcionam.
- No OpenCode, os providers do kit aparecem como `AgentModelKit: …`. Antes o do plano Go tinha o mesmo nome do provider do próprio OpenCode, `OpenCode Go`.
- `doctor` informa `none` quando nenhum servidor FreeLLMAPI respondeu. Antes mostrava a URL padrão como detectada.
- O erro de JSON inválido informa que comentários e vírgulas sobrando não são lidos.

## 0.0.3

[Registro da publicação](docs/releases/v0-0-3/RELEASE.pt-BR.md)

- Os comandos do pacote em português, inglês e espanhol incluem `@latest` e a versão fixa `@0.0.3`.
- O GitHub Release usa o formato `agentmodelkit-<versão>.tgz`.
- O CI confere se os exemplos de instalação correspondem à versão do pacote.

## 0.0.2

[Registro da publicação](docs/releases/v0-0-2/RELEASE.pt-BR.md) · [Spec](docs/specs/release-0-0-2/SPEC.pt-BR.md)

- `--version` e `-v` exibem a versão declarada no pacote.
- Reaplicar a configuração do VS Code preserva os cabeçalhos personalizados e as referências a segredos no mesmo endpoint.
- A release verifica se o tarball público do npmjs está disponível e se corresponde ao artefato da CI.
- Requisitos, experiência no terminal e roadmap passam a registrar o escopo e as verificações da entrega.

## 0.0.1

[Registro da publicação](docs/releases/v0-0-1/RELEASE.pt-BR.md)

- CLI sem dependências de runtime para configurar VS Code e GitHub Copilot CLI com `npx`.
- OpenCode Go/PAYG, FreeLLMAPI e providers definidos por manifesto local.
- Adição incremental, substituição opcional, backups e remoção de modelos ausentes confirmados pela origem.
- Catálogos distribuídos no pacote, cache atualizável, curadoria versionada e verificação mensal das fontes.
- Suporte aos protocolos Chat Completions, Responses e Messages.
- Fluxo de validação e publicação no npmjs e GitHub após aprovação.
- Documentação em português do Brasil, inglês e espanhol com a CLI em inglês.
- Configuração nativa de OpenCode 2 por projeto e seleção de agentes com checkboxes.
