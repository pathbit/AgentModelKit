# Clientes

[English](CLIENTS.en.md) · [Español](CLIENTS.es.md)

## Escolha o cliente

| Cliente | Como configurar | Onde conferir o modelo |
| --- | --- | --- |
| [VS Code Desktop](#vs-code) | AgentModelKit com `--targets vscode` | Seletor no chat do editor |
| [GitHub Copilot CLI](#github-copilot-cli) | AgentModelKit com `--targets copilot-cli` | `/model` |
| [Codex CLI](#codex-cli) | Configuração nativa em `~/.codex/config.toml` | `/status` |
| [Claude Code](#claude-code) | Configuração nativa pelo ambiente da sessão | `/status` e `/model` |
| [OpenCode](#opencode-no-projeto) | AgentModelKit com `--targets opencode` | `/models` |

Com o cliente instalado, use uma chave do OpenCode Console para acompanhar
o exemplo PAYG abaixo. Disponibilize a chave em `OPENCODE_API_KEY` no
terminal que vai executar os comandos. Para os três destinos da CLI do
AgentModelKit, rode na pasta do projeto e mantenha em `--targets` os clientes
que deseja configurar.

```sh
npx --yes @pathbit/agentmodelkit add --providers opencode --tiers payg --models claude-sonnet-5-5 --targets vscode,copilot-cli,opencode --no-save-key --dry-run
```

Confira os caminhos na prévia e repita o comando sem `--dry-run` para
gravar. Depois de selecionar o modelo no cliente, envie uma mensagem simples
para verificar que o provider responde. A chamada pode consumir créditos.
[Acesso e protocolos do OpenCode Console](https://opencode.ai/docs/console/harnesses/).

## Arquivos da instalação

A CLI grava os destinos selecionados. Os fluxos nativos de Codex e Claude
Code são manuais e seguem a configuração dos próprios clientes.

| Cliente | Arquivos de modelo e escopo |
| --- | --- |
| VS Code Desktop | `chatLanguageModels.json` e `chatLanguageModels.json.agentmodelkit.json` no diretório do perfil de usuário. Uma execução que altera esses arquivos registra a operação em `chatLanguageModels.json.agentmodelkit.rollback.json`. O editor gerencia seu armazenamento de segredos. |
| GitHub Copilot CLI | `providers.json` dentro de `COPILOT_HOME` (padrão `~/.copilot`), ou o arquivo definido por `COPILOT_PROVIDERS_CONFIG`. `settings.json` em `COPILOT_HOME` muda quando você usa `--default-model` ou quando uma remoção limpa uma seleção padrão correspondente. |
| OpenCode CLI | `.opencode/opencode.json` e `.opencode/agentmodelkit-models.json`, relativos à pasta do projeto ou a `--project-dir`. |
| Codex CLI | O exemplo manual altera apenas o TOML de usuário `~/.codex/config.toml` (`%USERPROFILE%\.codex\config.toml` no Windows nativo, ou `config.toml` em `CODEX_HOME` se definido). `OPENCODE_API_KEY` fica no ambiente do processo. |
| Claude Code CLI | O exemplo com ambiente configura o gateway durante a sessão, sem gravar suas opções em arquivo. Se você escolher persistir as opções manualmente, use o bloco `env` de `~/.claude/settings.json` (`%USERPROFILE%\.claude\settings.json` no Windows, ou `settings.json` em `CLAUDE_CONFIG_DIR` se definido). |

Quando o AgentModelKit salva uma chave separada, os nomes de arquivo usados em
`COPILOT_HOME` são `opencode.key`, `freellmapi.key`,
`freellmapi-remote-<sha256>.key` ou `<ID_DO_PROVIDER>.key` para um provider
manual. O digest do provider remoto corresponde à URL configurada. Uma URL
de agente do FreeLLMAPI usada no OpenCode fica em
`freellmapi-url-<sha256>.key` no mesmo diretório, com referência no JSON do
projeto. Essa URL contém a própria credencial e essa cópia ainda é gravada
com `--no-save-key`. Ao usar `--key-file`, a CLI lê o arquivo indicado e
pode salvar uma cópia, conforme `--no-save-key`.

## OpenCode no projeto

Use `--targets opencode` ou selecione **OpenCode (current project)** com **Espaço** no assistente. Execute o comando a partir da pasta do projeto ou use `--project-dir`. O AgentModelKit gera `.opencode/opencode.json` para **OpenCode 2** e registra os modelos gerenciados em `.opencode/agentmodelkit-models.json`. A configuração direta `opencode.json(c)` continua disponível para seus ajustes.

Defina a variável do provider no ambiente que inicia o OpenCode. Use `OPENCODE_API_KEY` para o Console ou `FREELLMAPI_API_KEY` para FreeLLMAPI. Com a chave no ambiente, `--no-save-key` evita criar uma cópia em `.key`. Se a CLI salvar ou reutilizar um arquivo de chave, a configuração pode apontar para esse arquivo privado. Para indicar um arquivo existente, passe `--key-file <arquivo> --no-save-key`. Abra o projeto no cliente e escolha os modelos em `/models`. [Configuração por projeto do OpenCode](https://opencode.ai/docs/config/#locations).

Na branch `main`, reaplicar `init` ou `add` no mesmo endereço preserva a referência à chave existente quando a execução usa a referência padrão do OpenCode. Passe `--key-file` novamente para trocar o arquivo.

Com uma [URL de agente do FreeLLMAPI](PROVIDERS.md#freellmapi), o OpenCode lê a URL de um arquivo privado fora do projeto. O VS Code e o Copilot CLI usam a URL nos arquivos de perfil e dispensam uma chave separada.

Para voltar ao seu plano, use a conexão nativa do provider com `/connect` e
selecione o modelo dessa conexão com `/models`. Para OpenCode Go, selecione
**OpenCode** e entre com a conta do plano. A seleção vale para a sessão e
permite manter os providers do projeto. Se você também alterou o padrão
`model`, restaure apenas esse campo na camada de configuração que editou.
[Conexões nativas do OpenCode](https://opencode.ai/docs/providers) · [Seleção de modelos](https://opencode.ai/docs/models).

## GitHub Copilot CLI

O registro BYOK utiliza `providers.json` do `COPILOT_HOME` ou do caminho indicado por `COPILOT_PROVIDERS_CONFIG`. O padrão é `~/.copilot/providers.json`. Inicie uma nova sessão com `copilot` após a configuração e escolha o modelo no grupo do provider com `/model`. Também é possível iniciar com `copilot --model "PROVIDER/MODELO"` usando o nome e o ID do registro. [Configuração de modelos no Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-llm-models).

O formato nomeado lê `apiKey` do JSON. Chaves salvas pela versão preliminar em `<COPILOT_HOME>/<provider>.key` continuam disponíveis para migração. Ao atualizar um provider, o AgentModelKit passa a gravar seu campo `apiKey` estático. `--no-save-key` controla a cópia em `.key`. O arquivo de configuração e os backups devem ser tratados como credenciais. [Referência oficial do registro BYOK](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-config-dir-reference#providersjson).

Escolha `--default-model` para definir um padrão no `settings.json` do Copilot. A CLI valida se o modelo está entre as opções da operação. Se uma remoção atingir um modelo padrão qualificado, a seleção é limpa para o Copilot usar seus padrões.

Para voltar à assinatura do GitHub, use `/model` e selecione um modelo
do GitHub. Para trocar o padrão, use `/model --global`. É possível manter
`providers.json` e os modelos BYOK cadastrados. Se sua sessão estiver
desconectada, execute `/login` no Copilot CLI e confirme a conta do plano.
[Autenticação do Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/authenticate-copilot-cli).

## VS Code

O arquivo `chatLanguageModels.json` pertence ao perfil do VS Code. Ajuste `VSCODE_USER_DIR` quando usar um perfil específico, VS Code Insiders, ou um diretório de dados separado. Caminhos padrão do VS Code estável:

| Sistema | Diretório |
| --- | --- |
| Windows | `%APPDATA%\Code\User` ou `%USERPROFILE%\AppData\Roaming\Code\User` quando `APPDATA` não está definida |
| macOS | `~/Library/Application Support/Code/User` |
| Linux | `$XDG_CONFIG_HOME/Code/User` ou `~/.config/Code/User` |

No VS Code Desktop, abra **Chat: Manage Language Models** pela paleta de comandos e procure o grupo criado com **Custom Endpoint**. Use **Update API Key** no grupo se quiser guardar a chave no armazenamento de segredos do editor. Abra o chat e selecione o modelo. Caso o grupo não apareça, execute **Developer: Reload Window** e confirme que o perfil aberto é o configurado. O AgentModelKit preserva a referência existente ao adicionar modelos. Um valor literal em `apiKey` no arquivo não é usado pelo VS Code 1.148 para autenticar o endpoint. [Referência oficial do Custom Endpoint](https://code.visualstudio.com/docs/agent-customization/model-providers#_add-a-custom-endpoint-model).

O arquivo adjacente `chatLanguageModels.json.agentmodelkit.json` registra quais modelos e endpoints foram gerados pelo AgentModelKit. Guarde-o junto com o arquivo de configuração. Ao restaurar manualmente um backup do VS Code, restaure também a versão correspondente do registro quando existir.

O comando `add` do exemplo deixa a chave do VS Code a cargo do
armazenamento de segredos do editor. Use **Update API Key** no grupo.
O fluxo guiado pode gravar a chave em cabeçalhos do perfil privado.
Para migrar um perfil que já tem esses cabeçalhos, use **Update API Key**
e substitua o valor literal em `requestHeaders` por
`Bearer ${apiKey}` em `Authorization` ou por `${apiKey}` em `x-api-key`,
conforme a API. Os backups anteriores podem conter a chave original.
[Cabeçalhos de autenticação do VS Code](https://code.visualstudio.com/docs/agent-customization/model-providers#_custom-authentication-headers).

Ao reaplicar a configuração do mesmo endpoint, o AgentModelKit preserva os cabeçalhos personalizados. Se você trocar o endpoint, esses cabeçalhos precisam ser configurados para o novo endereço.

Para um perfil nomeado no VS Code estável, a pasta fica em
`<diretório User>/profiles/<ID do perfil>/`. Abra o perfil pretendido e
use **Preferences: Open User Settings (JSON)** para identificar a pasta
do arquivo `settings.json`. Passe `--vscode-path "/caminho/chatLanguageModels.json"`
com o caminho completo do arquivo ou configure `VSCODE_USER_DIR` com a
pasta. Confira no `doctor` ou com `--dry-run` antes de instalar. A configuração
fica no perfil, fora da pasta `.vscode` do repositório.
[Pastas de configuração por perfil](https://code.visualstudio.com/docs/configure/settings).

Para voltar à assinatura do GitHub, mantenha o grupo **Custom Endpoint** e
escolha um modelo da sua conta GitHub no seletor do chat. Se você separou
BYOK e assinatura em perfis, use **Profiles: Switch Profile** e selecione
o perfil habitual. Com o comando de terminal do VS Code disponível,
`code . --profile "NOME_DO_PERFIL"` abre o diretório atual com o perfil
existente que você indicar. Se os modelos do GitHub não aparecerem,
confira a conta no menu **Accounts**.
[Perfis do VS Code](https://code.visualstudio.com/docs/configure/profiles#_switch-profiles) · [Modelos no VS Code](https://code.visualstudio.com/docs/agent-customization/language-models).

### Restaurar os arquivos de um perfil do VS Code

Feche as janelas do VS Code que usam o perfil e execute `agentmodelkit restore vscode`.
O kit procura a última configuração do VS Code no perfil padrão ou nos
perfis nomeados encontrados na máquina. Se usou um diretório personalizado,
o mesmo `VSCODE_USER_DIR` direciona a busca.

A restauração verifica os arquivos gravados e as cópias registradas.
Ela preserva a chave gerenciada pelo armazenamento de segredos do VS Code.
Para voltar a usar a assinatura, escolha o modelo da sua conta no seletor.
[Mais opções de restauração](#backups-e-simulação).

## Codex CLI

Para usar a conta do ChatGPT, execute `codex login` e escolha um modelo
disponível em `/model`. Se estiver voltando de um provider personalizado,
restaure o provider e o modelo da OpenAI no arquivo do usuário. Para
conectar o Codex ao OpenCode Console, mantenha
`OPENCODE_API_KEY` no ambiente e combine estas opções com o conteúdo
existente de `~/.codex/config.toml`. As chaves `model` e `model_provider`
ficam no topo do arquivo, antes das tabelas TOML, e definem os padrões das
sessões locais. Declare o provider no arquivo do usuário.
[Configuração do Codex](https://learn.chatgpt.com/docs/config-file/config-reference).

```toml
model = "claude-sonnet-5-5"
model_provider = "opencode"

[model_providers.opencode]
name = "OpenCode Console"
base_url = "https://opencode.ai/inference/openai/v1"
env_key = "OPENCODE_API_KEY"
wire_api = "responses"
```

O Codex acrescenta `/responses` à URL base. Um provider alternativo precisa
implementar a Responses API com streaming e chamadas de ferramentas. Para
Go use `https://opencode.ai/inference/go/openai/v1` e um modelo e chave de
um workspace com Go. Abra uma nova sessão com `codex` e confira o modelo
em `/status`. Use `codex --model "ID_DO_MODELO"` para selecionar outro ID
do mesmo provider na próxima execução. [OpenCode Console no Codex](https://opencode.ai/docs/console/harnesses/codex) · [Comandos da sessão Codex](https://learn.chatgpt.com/docs/cli/slash-commands).

Para usar o provider OpenAI em uma execução sem alterar o TOML, use
`codex -c 'model_provider="openai"' --model "OPENAI_MODEL_ID"`, substituindo
o ID por um modelo disponível para a sua conta. Use `codex login` caso
precise se autenticar. Para voltar de forma persistente, restaure os valores
anteriores de `model_provider` e `model` no arquivo de usuário. Mantenha a
tabela do gateway para futuras sessões. Uma política da organização pode
fixar o provider. Quando o Codex usa armazenamento de login em arquivo,
o cliente gerencia `auth.json` em `CODEX_HOME`. Outros modos usam o
armazenamento do sistema operacional ou a memória da sessão.
[Autenticação do Codex](https://learn.chatgpt.com/docs/auth#credential-storage) · [Opções de execução](https://learn.chatgpt.com/docs/developer-commands?surface=cli).

## Claude Code

Para usar a conta Claude, execute `claude auth login` e escolha o modelo
em `/model`. Para usar o OpenCode Console, o Claude Code precisa da URL
base do gateway Anthropic Messages e de um token Bearer. Ao trocar de uma
sessão autenticada na conta Claude para o Console, siga a orientação do
provider para sair da conta com `/logout` antes de redirecionar as chamadas.
[OpenCode Console no Claude Code](https://opencode.ai/docs/console/harnesses/claude-code).

No Bash ou Zsh, use a chave do ambiente para iniciar uma sessão no Console.

```sh
ANTHROPIC_BASE_URL="https://opencode.ai/inference/anthropic" \
  ANTHROPIC_AUTH_TOKEN="$OPENCODE_API_KEY" \
  claude --model claude-sonnet-5-5
```

No PowerShell, configure as variáveis em uma sessão de terminal dedicada.

```powershell
$env:ANTHROPIC_BASE_URL = "https://opencode.ai/inference/anthropic"
$env:ANTHROPIC_AUTH_TOKEN = $env:OPENCODE_API_KEY
claude --model claude-sonnet-5-5
```

O Claude Code acrescenta `/v1/messages` à URL base. Para Go, use
`https://opencode.ai/inference/go/anthropic` com a chave e o modelo do plano.
Para outro gateway de Messages, siga o cabeçalho exigido pelo provider.
`ANTHROPIC_AUTH_TOKEN` envia `Authorization: Bearer` e `ANTHROPIC_API_KEY`
envia `x-api-key`. Confira a URL e a autenticação em `/status` e o modelo
em `/model`. [Configuração de gateways no Claude Code](https://code.claude.com/docs/en/llm-gateway-connect).

Para voltar à assinatura, feche a sessão que recebeu o gateway e inicie
`claude` em um terminal sem as variáveis de redirecionamento. Se o terminal
já tinha valores antes do exemplo, restaure esses valores. Se você
persistiu o gateway no arquivo de usuário, reverta apenas as opções que
introduziu ou restabeleça os valores anteriores. Execute
`claude auth login --claudeai` se o cliente solicitar login e confira o
método de login em `/status`. O cliente gerencia o login no Keychain do
macOS ou em `.credentials.json` na pasta de configuração do Claude,
conforme a plataforma.
[Escopo dos arquivos do Claude Code](https://code.claude.com/docs/en/settings) · [Autenticação](https://code.claude.com/docs/en/authentication#credential-management).

## Outros clientes do roadmap

As rotas abaixo são configurações nativas dos clientes. A integração com o
AgentModelKit está no [roadmap](ROADMAP.md).

### Google Antigravity

No App e no IDE, use a conta Google e o seletor de modelos. Para voltar
ao plano pessoal, saia e entre com a conta Google
correta. O login local é compartilhado entre superfícies. A rota documentada
para um endpoint compatível com Gemini está na CLI. Defina
`"modelProvider": "gemini"` em `~/.gemini/antigravity-cli/settings.json`
e forneça `GEMINI_API_KEY` e, para um endpoint próprio,
`GOOGLE_GEMINI_BASE_URL` no ambiente. Para voltar ao login padrão da CLI,
restaure ou retire apenas `modelProvider` e reinicie. A integração Gemini
Enterprise usa configuração administrada no App, na CLI e nas
extensões de IDE compatíveis. O Antigravity IDE independente fica
fora dessa integração. Modelos de terceiros listados no seletor
do IDE fazem parte do catálogo do Google.
[Autenticação do Antigravity](https://antigravity.google/docs/install) · [Configuração da CLI](https://antigravity.google/docs/settings?tab=cli#configuration-file-location) · [Antigravity Enterprise](https://antigravity.google/docs/enterprise).

### Cursor Desktop

A rota **Settings > Models** configura **Use OpenAI API Key** e
**Override OpenAI Base URL** no usuário do editor. Para voltar à assinatura,
desative **Use OpenAI API Key** e escolha um modelo do Cursor. Segundo o
suporte do Cursor, a chave e a URL ficam salvas, e as chamadas com a URL
personalizada partem dos servidores do Cursor. A pesquisa ainda precisa
confirmar a persistência no perfil em cada plataforma antes de escolher um
arquivo para automatizar.
[Orientação do suporte do Cursor](https://forum.cursor.com/t/openai-byok-custom-base-url-hangs-on-windows-3-22-12-endpoint-works-in-other-clients/173471/6).

### Claude Desktop

Na tela de login, abra **Help > Troubleshooting > Enable Developer Mode**,
depois **Developer > Configure Third-Party Inference**. Após inserir a
configuração do provider, use **Apply Changes** e **Save & Restart**. O app grava `<id>.json` e `_meta.json` nos seguintes diretórios
da biblioteca local `configLibrary`.

- macOS `~/Library/Application Support/Claude-3p/configLibrary/`
- Windows `%LOCALAPPDATA%\Claude-3p\configLibrary\`
- Linux `~/.config/Claude-3p/configLibrary/`

Para voltar ao Claude padrão, escolha entrar na conta Anthropic na tela
de login, se a política da organização oferecer essa opção. Mantenha a
biblioteca e os arquivos locais guardados. As chaves podem estar vinculadas
à conta do sistema operacional. `claude_desktop_config.json` configura
servidores MCP locais, enquanto o roteamento do modelo 3P usa a biblioteca
acima. [Arquivos da configuração 3P](https://claude.com/docs/third-party/claude-desktop/configuration-format#where-claude-desktop-reads-configuration-on-a-device) · [Trocar para o Claude padrão](https://claude.com/docs/third-party/claude-desktop/installation#single-machine-setup).

### Codex no ChatGPT Desktop

Em execução local, o app lê o mesmo `config.toml` do usuário que o Codex
CLI. A opção **Settings > Model Providers** permite selecionar ou adicionar
um provider quando a política permitir. Se usar uma variável para a chave,
ela precisa estar disponível ao processo do app. Para voltar à assinatura,
selecione o provider OpenAI nos ajustes, ou restaure `model_provider` e
`model` no TOML, reinicie o app e inicie uma sessão local com a sua conta
ChatGPT. Mantenha a tabela do gateway. A configuração do ambiente Cloud
segue o workspace, e o Windows nativo e o WSL podem ler diretórios de
usuário diferentes.
[Gateway no app ChatGPT](https://learn.chatgpt.com/docs/enterprise/connect-to-a-gateway) · [Windows e WSL](https://learn.chatgpt.com/docs/windows/windows-app) · [Ambientes do Codex](https://learn.chatgpt.com/docs/environments/modes).

### OpenCode Desktop

O servidor local carrega `~/.config/opencode/opencode.json` ou
`~/.config/opencode/opencode.jsonc` como configuração de usuário e pode
carregar configurações do projeto aberto. Para um provider destinado a
todos os projetos, configure o arquivo de usuário. Para voltar ao plano
no Desktop, escolha no seletor o modelo do provider da assinatura já
conectado e preserve as entradas do outro provider. Se houver um padrão
`model` alterado, restaure o campo na camada em que o editou.
[Arquivos do OpenCode](https://opencode.ai/docs/config/#locations) · [Seletor do Desktop](https://opencode.ai/docs/build/plugins/gui/#choose-the-model) · [Conexões de assinatura](https://opencode.ai/docs/providers).

### MiMo Code CLI

No CLI, os arquivos de usuário `config.json`, `mimocode.json` e
`mimocode.jsonc` são lidos nessa ordem em `$XDG_CONFIG_HOME/mimocode/`
(padrão `~/.config/mimocode/` em macOS e Linux). `MIMOCODE_HOME`
personalizado coloca esses arquivos em seu subdiretório `config/`.
Para a configuração do projeto, confira `mimocode.json(c)` na raiz
e em `.mimocode/`. Passe ao comando [`backup`](#backups-e-simulação)
o caminho exato de cada arquivo que vai editar.
O cliente guarda credenciais nativas em `$XDG_DATA_HOME/mimocode/auth.json`
ou em `$MIMOCODE_HOME/data/auth.json`. Volte ao MiMo Token Plan com
`/connect`, selecione **Xiaomi MiMo**, informe a chave do plano e use
`/models` para escolher um modelo. O argumento `mimo --model "PROVIDER/MODEL"` muda a
seleção de uma execução sem regravar o arquivo.

Para um gateway OpenAI-compatible, declare o provider em `provider`
com `npm: "@ai-sdk/openai-compatible"`, `options.baseURL` e os IDs de
`models`. Use uma referência de ambiente para a chave, como
`options.apiKey: "{env:GATEWAY_API_KEY}"`. Inicie a CLI com
`MIMOCODE_MIMO_ONLY=false` no ambiente da execução e selecione
`PROVIDER/MODEL`. O teste do gateway local usa essa configuração.
[Arquivos e credenciais do MiMo Code](https://mimo.xiaomi.com/mimocode/config-overrides) · [Configuração de providers](https://mimo.xiaomi.com/mimocode/config-files#provider) · [Conectar e selecionar modelos](https://mimo.xiaomi.com/mimocode/models-provider).

### MiMo Code Desktop

A Xiaomi confirma o app Desktop. A pasta do perfil e o procedimento
nativo de volta ao plano ainda precisam de verificação nessa superfície.
Se você identificou um arquivo de configuração do Desktop que vai editar,
passe seu caminho ao comando [`backup`](#backups-e-simulação).
[MiMo Code Desktop](https://mimo.xiaomi.com/mimocode/start).

## Retomar sessões e artefatos ao trocar de provedor

Se o histórico sumir após reiniciar, abra o mesmo projeto com a conta
e o perfil de origem. O gateway roteia a inferência. A
disponibilidade de histórico, seções, artefatos e recursos da assinatura
depende do cliente e de onde o trabalho foi salvo. O rollback descrito
neste guia atua apenas sobre a configuração de modelos do VS Code.

- **Codex no ChatGPT Desktop e CLI.** Abra a sessão local salva no
  ambiente original. No CLI, use `codex resume <ID>`. Se houver
  incompatibilidade de provedor, selecione o provedor salvo e tente
  novamente. Para continuar com outro provedor, o Codex App Server
  permite ampliar a busca por provedor com `thread/list` e
  `modelProviders: []` e criar outra conversa a partir do histórico
  com `thread/fork`. Use `thread/section/move` para atribuir a nova
  conversa a uma seção existente. Revise o histórico antes de
  encaminhá-lo a um gateway. Para manter recursos elegíveis da conta
  em um workspace gerenciado, a OpenAI documenta login no ChatGPT
  junto de um gateway aprovado pela organização. Os recursos
  disponíveis dependem da configuração do workspace.
  [Sessões e seções no Codex](https://learn.chatgpt.com/docs/app-server) · [Comandos do Codex](https://learn.chatgpt.com/docs/developer-commands?surface=cli) · [Gateway com login ChatGPT](https://learn.chatgpt.com/docs/enterprise/connect-to-a-gateway#enable-chatgpt-sign-in-recommended).
- **Claude Desktop.** Para acessar o trabalho da assinatura, entre na
  conta e no workspace originais. Para levar trabalho ao modo de
  terceiros, use **Settings > Import & export > Import…** se o
  administrador tiver habilitado o assistente e a política permitir
  importar da conta de origem. O assistente importa chats e projetos
  elegíveis. A versão final de um artefato pode vir como arquivo, com
  limite de tamanho. A exportação individual deixa os arquivos
  enviados de fora. Guarde os anexos originais e use **Export** ou
  **Download** para as versões dos artefatos que deseja preservar.
  [Assistente de importação](https://claude.com/docs/third-party/claude-desktop/import) · [Conteúdo da migração](https://support.claude.com/en/articles/18426225-move-from-claude-enterprise-to-claude-desktop-on-a-cloud-provider) · [Exportação da conta](https://support.claude.com/en/articles/9450526-export-your-claude-data) · [Exportação de artefatos](https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them).
- **OpenCode Desktop e CLI.** Reabra o projeto no mesmo servidor para
  retomar a sessão. Para transferir uma sessão entre instalações,
  rode `opencode session list` e substitua o ID de exemplo pelo
  da sua sessão. Exporte em uma pasta privada e use um nome de arquivo
  novo, como em `opencode session export ses_4f2a1c > sessao.json`.
  Para gerar uma cópia reduzida, acrescente `--sanitize` antes de
  `>`. A opção oculta títulos, mensagens, dados de arquivos, caminhos
  e metadados.
  Revise o resultado e importe no destino com
  `opencode session import sessao.json --directory /caminho/do/projeto`.
  Leve os arquivos do projeto separadamente.
  [Comandos de sessão do OpenCode](https://opencode.ai/docs/cli/commands/#session) · [Referência da API de exportação](https://opencode.ai/docs/api).

Entre clientes, salve os arquivos de saída e um resumo curto com a
branch, o último commit, as decisões e o próximo passo no workspace
autorizado do projeto. Abra a mesma pasta ao retomar. Guarde
exportações integrais de conversas em privado e compartilhe com o
novo provedor apenas o contexto necessário.

## Backups e simulação

Feche os clientes que serão restaurados. Na pasta do projeto, rode
`agentmodelkit restore`. O comando procura no projeto e nos perfis de
usuário conhecidos. Quando o kit configurou vários clientes na mesma
execução, a restauração sem filtro reúne os arquivos dessa execução
que o comando encontrou, incluindo os registros associados. No primeiro
setup, o kit pode retirar os arquivos que criou.

```sh
agentmodelkit restore
agentmodelkit restore --dry-run
agentmodelkit restore vscode
agentmodelkit restore "/caminho/chatLanguageModels.json-pbai4devs.bak"
```

Aplique diretamente com `restore`. Passe um caminho local ou uma URL
`file://` para escolher uma cópia específica. Para uma cópia registrada,
o comando volta à configuração daquela revisão e verifica mudanças
posteriores antes de gravar. Em uma configuração registrada, repetir o
comando sem caminho mantém o estado restaurado. Com os instaladores do GitHub, use
`bash install.sh restore` ou `powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1 restore`.

As configurações que o AgentModelKit grava criam cópias automaticamente,
com o sufixo `-pbai4devs.bak` na mesma pasta. Mudanças de uma mesma
configuração ficam registradas em `<arquivo>.agentmodelkit.restore.local.json`.
A restauração preserva essas cópias. Para um arquivo avulso, o comando
opcional `agentmodelkit backup "/caminho/arquivo" --apply` guarda o
original e registra seu nome em `<cópia>.agentmodelkit.restore.local.json`.
Ao restaurar uma cópia avulsa, `restore` substitui o conteúdo
atual pelo da cópia. Use `--dry-run` para conferir o arquivo selecionado.
Arquivos relacionados exigem suas próprias cópias. Dentro de um projeto,
exclua do Git os backups e os recibos locais.

[Índice da documentação](README.md)
