# Clientes com configuração manual

[English](CLIENTS-MANUAL.md) · [Español](CLIENTS-MANUAL.es.md)

A CLI do AgentModelKit configura OpenCode, VS Code e GitHub Copilot CLI. O [guia de clientes](CLIENTS.pt-BR.md) cobre esses três. Os clientes desta página são configurados à mão, pelos mecanismos de cada um. A integração deles com a CLI está no [roadmap](ROADMAP.pt-BR.md). Os exemplos usam uma chave do OpenCode Console em `OPENCODE_API_KEY` e o modelo `claude-sonnet-5-5`.

## Codex CLI

O exemplo altera só o TOML de usuário `~/.codex/config.toml` (`%USERPROFILE%\.codex\config.toml` no Windows nativo, ou `config.toml` em `CODEX_HOME` se definido). `OPENCODE_API_KEY` fica no ambiente do processo. Combine as opções abaixo com o conteúdo existente do arquivo. `model` e `model_provider` ficam no topo, antes das tabelas TOML, e definem os padrões das sessões locais. [Configuração do Codex](https://learn.chatgpt.com/docs/config-file/config-reference).

```toml
model = "claude-sonnet-5-5"
model_provider = "opencode"

[model_providers.opencode]
name = "OpenCode Console"
base_url = "https://opencode.ai/inference/openai/v1"
env_key = "OPENCODE_API_KEY"
wire_api = "responses"
```

- O Codex acrescenta `/responses` à URL base. Um provider alternativo precisa implementar a Responses API com streaming e chamadas de ferramentas.
- Para Go, use `https://opencode.ai/inference/go/openai/v1` com um modelo e uma chave de um workspace com Go.
- Abra uma nova sessão com `codex` e confira o modelo em `/status`. `codex --model "ID_DO_MODELO"` seleciona outro ID do mesmo provider na próxima execução. [OpenCode Console no Codex](https://opencode.ai/docs/console/harnesses/codex) · [Comandos da sessão Codex](https://learn.chatgpt.com/docs/cli/slash-commands).

Para voltar à conta do ChatGPT:

- Execute `codex login` e escolha um modelo disponível em `/model`.
- Em uma execução, sem alterar o TOML, use `codex -c 'model_provider="openai"' --model "OPENAI_MODEL_ID"`, com um modelo disponível para a sua conta.
- De forma persistente, restaure os valores anteriores de `model_provider` e `model` no arquivo de usuário. Mantenha a tabela do gateway para futuras sessões.
- Uma política da organização pode fixar o provider. Com armazenamento de login em arquivo, o cliente gerencia `auth.json` em `CODEX_HOME`. Outros modos usam o armazenamento do sistema operacional ou a memória da sessão. [Autenticação do Codex](https://learn.chatgpt.com/docs/auth#credential-storage) · [Opções de execução](https://learn.chatgpt.com/docs/developer-commands?surface=cli).

## Claude Code

O exemplo configura o gateway pelo ambiente, durante a sessão, sem gravar em arquivo. Para persistir as opções à mão, use o bloco `env` de `~/.claude/settings.json` (`%USERPROFILE%\.claude\settings.json` no Windows, ou `settings.json` em `CLAUDE_CONFIG_DIR` se definido).

O Claude Code precisa da URL base do gateway Anthropic Messages e de um token Bearer. Ao trocar de uma sessão autenticada na conta Claude para o Console, saia da conta com `/logout` antes de redirecionar as chamadas. [OpenCode Console no Claude Code](https://opencode.ai/docs/console/harnesses/claude-code).

```sh
# Bash ou Zsh
ANTHROPIC_BASE_URL="https://opencode.ai/inference/anthropic" \
  ANTHROPIC_AUTH_TOKEN="$OPENCODE_API_KEY" \
  claude --model claude-sonnet-5-5
```

```powershell
# PowerShell, em uma sessão de terminal dedicada
$env:ANTHROPIC_BASE_URL = "https://opencode.ai/inference/anthropic"
$env:ANTHROPIC_AUTH_TOKEN = $env:OPENCODE_API_KEY
claude --model claude-sonnet-5-5
```

- O Claude Code acrescenta `/v1/messages` à URL base. Para Go, use `https://opencode.ai/inference/go/anthropic` com a chave e o modelo do plano.
- Para outro gateway de Messages, siga o cabeçalho exigido pelo provider. `ANTHROPIC_AUTH_TOKEN` envia `Authorization: Bearer` e `ANTHROPIC_API_KEY` envia `x-api-key`.
- Confira a URL e a autenticação em `/status` e o modelo em `/model`. [Configuração de gateways no Claude Code](https://code.claude.com/docs/en/llm-gateway-connect).

Para voltar à assinatura:

- Feche a sessão que recebeu o gateway e inicie `claude` em um terminal sem as variáveis de redirecionamento. Se o terminal já tinha valores antes do exemplo, restaure esses valores.
- Se você persistiu o gateway no arquivo de usuário, reverta apenas as opções que introduziu ou restabeleça os valores anteriores.
- Para usar a conta Claude, execute `claude auth login` e escolha o modelo em `/model`. Execute `claude auth login --claudeai` se o cliente solicitar login e confira o método em `/status`.
- O cliente gerencia o login no Keychain do macOS ou em `.credentials.json` na pasta de configuração do Claude, conforme a plataforma. [Escopo dos arquivos do Claude Code](https://code.claude.com/docs/en/settings) · [Autenticação](https://code.claude.com/docs/en/authentication#credential-management).

## Outros clientes do roadmap

### Google Antigravity

- No App e no IDE, use a conta Google e o seletor de modelos. Para voltar ao plano pessoal, saia e entre com a conta Google correta. O login local é compartilhado entre superfícies.
- A rota documentada para um endpoint compatível com Gemini está na CLI. Defina `"modelProvider": "gemini"` em `~/.gemini/antigravity-cli/settings.json` e forneça `GEMINI_API_KEY` e, para um endpoint próprio, `GOOGLE_GEMINI_BASE_URL` no ambiente. Para voltar ao login padrão da CLI, restaure ou retire apenas `modelProvider` e reinicie.
- A integração Gemini Enterprise usa configuração administrada no App, na CLI e nas extensões de IDE compatíveis. O Antigravity IDE independente fica fora dessa integração. Modelos de terceiros listados no seletor do IDE fazem parte do catálogo do Google.

[Autenticação do Antigravity](https://antigravity.google/docs/install) · [Configuração da CLI](https://antigravity.google/docs/settings?tab=cli#configuration-file-location) · [Antigravity Enterprise](https://antigravity.google/docs/enterprise).

### Cursor Desktop

A rota **Settings > Models** configura **Use OpenAI API Key** e **Override OpenAI Base URL** no usuário do editor. Para voltar à assinatura, desative **Use OpenAI API Key** e escolha um modelo do Cursor. Segundo o suporte do Cursor, a chave e a URL ficam salvas, e as chamadas com a URL personalizada partem dos servidores do Cursor. A pesquisa ainda precisa confirmar a persistência no perfil em cada plataforma antes de escolher um arquivo para automatizar. [Orientação do suporte do Cursor](https://forum.cursor.com/t/openai-byok-custom-base-url-hangs-on-windows-3-22-12-endpoint-works-in-other-clients/173471/6).

### Claude Desktop

Na tela de login, abra **Help > Troubleshooting > Enable Developer Mode**, depois **Developer > Configure Third-Party Inference**. Após inserir a configuração do provider, use **Apply Changes** e **Save & Restart**. O app grava `<id>.json` e `_meta.json` na biblioteca local `configLibrary`:

- macOS `~/Library/Application Support/Claude-3p/configLibrary/`
- Windows `%LOCALAPPDATA%\Claude-3p\configLibrary\`
- Linux `~/.config/Claude-3p/configLibrary/`

Para voltar ao Claude padrão, escolha entrar na conta Anthropic na tela de login, se a política da organização oferecer essa opção. Mantenha a biblioteca e os arquivos locais guardados. As chaves podem estar vinculadas à conta do sistema operacional. `claude_desktop_config.json` configura servidores MCP locais, enquanto o roteamento do modelo 3P usa a biblioteca acima. [Arquivos da configuração 3P](https://claude.com/docs/third-party/claude-desktop/configuration-format#where-claude-desktop-reads-configuration-on-a-device) · [Trocar para o Claude padrão](https://claude.com/docs/third-party/claude-desktop/installation#single-machine-setup).

### Codex no ChatGPT Desktop

Em execução local, o app lê o mesmo `config.toml` do usuário que o Codex CLI. A opção **Settings > Model Providers** permite selecionar ou adicionar um provider quando a política permitir. Se usar uma variável para a chave, ela precisa estar disponível ao processo do app. Para voltar à assinatura, selecione o provider OpenAI nos ajustes, ou restaure `model_provider` e `model` no TOML, reinicie o app e inicie uma sessão local com a sua conta ChatGPT. Mantenha a tabela do gateway. A configuração do ambiente Cloud segue o workspace, e o Windows nativo e o WSL podem ler diretórios de usuário diferentes. [Gateway no app ChatGPT](https://learn.chatgpt.com/docs/enterprise/connect-to-a-gateway) · [Windows e WSL](https://learn.chatgpt.com/docs/windows/windows-app) · [Ambientes do Codex](https://learn.chatgpt.com/docs/environments/modes).

### OpenCode Desktop

O servidor local carrega `~/.config/opencode/opencode.json` ou `~/.config/opencode/opencode.jsonc` como configuração de usuário e pode carregar configurações do projeto aberto. Para um provider destinado a todos os projetos, configure o arquivo de usuário. Para voltar ao plano no Desktop, escolha no seletor o modelo do provider da assinatura já conectado e preserve as entradas do outro provider. Se houver um padrão `model` alterado, restaure o campo na camada em que o editou. [Arquivos do OpenCode](https://opencode.ai/docs/config/#locations) · [Seletor do Desktop](https://opencode.ai/docs/build/plugins/gui/#choose-the-model) · [Conexões de assinatura](https://opencode.ai/docs/providers).

### MiMo Code CLI

- Os arquivos de usuário `config.json`, `mimocode.json` e `mimocode.jsonc` são lidos nessa ordem em `$XDG_CONFIG_HOME/mimocode/` (padrão `~/.config/mimocode/` em macOS e Linux). Um `MIMOCODE_HOME` personalizado coloca esses arquivos no subdiretório `config/`. Para a configuração do projeto, confira `mimocode.json(c)` na raiz e em `.mimocode/`.
- Passe ao comando [`backup`](CLIENTS.pt-BR.md#backups-e-simulação) o caminho exato de cada arquivo que vai editar.
- O cliente guarda credenciais nativas em `$XDG_DATA_HOME/mimocode/auth.json` ou em `$MIMOCODE_HOME/data/auth.json`. Volte ao MiMo Token Plan com `/connect`, selecione **Xiaomi MiMo**, informe a chave do plano e use `/models` para escolher um modelo. `mimo --model "PROVIDER/MODEL"` muda a seleção de uma execução sem regravar o arquivo.
- Para um gateway OpenAI-compatible, declare o provider em `provider` com `npm: "@ai-sdk/openai-compatible"`, `options.baseURL` e os IDs de `models`. Use uma referência de ambiente para a chave, como `options.apiKey: "{env:GATEWAY_API_KEY}"`. Inicie a CLI com `MIMOCODE_MIMO_ONLY=false` no ambiente da execução e selecione `PROVIDER/MODEL`. O teste do gateway local usa essa configuração.

[Arquivos e credenciais do MiMo Code](https://mimo.xiaomi.com/mimocode/config-overrides) · [Configuração de providers](https://mimo.xiaomi.com/mimocode/config-files#provider) · [Conectar e selecionar modelos](https://mimo.xiaomi.com/mimocode/models-provider).

### MiMo Code Desktop

A Xiaomi confirma o app Desktop. A pasta do perfil e o procedimento nativo de volta ao plano ainda precisam de verificação nessa superfície. Se você identificou um arquivo de configuração do Desktop que vai editar, passe o caminho dele ao comando [`backup`](CLIENTS.pt-BR.md#backups-e-simulação). [MiMo Code Desktop](https://mimo.xiaomi.com/mimocode/start).

## Retomar sessões e artefatos ao trocar de provedor

Se o histórico sumir após reiniciar, abra o mesmo projeto com a conta e o perfil de origem. O gateway roteia a inferência. A disponibilidade de histórico, seções, artefatos e recursos da assinatura depende do cliente e de onde o trabalho foi salvo. Os comandos `restore` e `rollback` do AgentModelKit atuam só sobre arquivos de configuração de modelos.

- **Codex no ChatGPT Desktop e CLI.** Abra a sessão local salva no ambiente original. No CLI, use `codex resume <ID>`. Se houver incompatibilidade de provedor, selecione o provedor salvo e tente novamente. Para continuar com outro provedor, o Codex App Server permite ampliar a busca por provedor com `thread/list` e `modelProviders: []` e criar outra conversa a partir do histórico com `thread/fork`. Use `thread/section/move` para atribuir a nova conversa a uma seção existente. Revise o histórico antes de encaminhá-lo a um gateway. Para manter recursos elegíveis da conta em um workspace gerenciado, a OpenAI documenta login no ChatGPT junto de um gateway aprovado pela organização. Os recursos disponíveis dependem da configuração do workspace. [Sessões e seções no Codex](https://learn.chatgpt.com/docs/app-server) · [Comandos do Codex](https://learn.chatgpt.com/docs/developer-commands?surface=cli) · [Gateway com login ChatGPT](https://learn.chatgpt.com/docs/enterprise/connect-to-a-gateway#enable-chatgpt-sign-in-recommended).
- **Claude Desktop.** Para acessar o trabalho da assinatura, entre na conta e no workspace originais. Para levar trabalho ao modo de terceiros, use **Settings > Import & export > Import…** se o administrador tiver habilitado o assistente e a política permitir importar da conta de origem. O assistente importa chats e projetos elegíveis. A versão final de um artefato pode vir como arquivo, com limite de tamanho. A exportação individual deixa os arquivos enviados de fora. Guarde os anexos originais e use **Export** ou **Download** para as versões dos artefatos que deseja preservar. [Assistente de importação](https://claude.com/docs/third-party/claude-desktop/import) · [Conteúdo da migração](https://support.claude.com/en/articles/18426225-move-from-claude-enterprise-to-claude-desktop-on-a-cloud-provider) · [Exportação da conta](https://support.claude.com/en/articles/9450526-export-your-claude-data) · [Exportação de artefatos](https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them).
- **OpenCode Desktop e CLI.** Reabra o projeto no mesmo servidor para retomar a sessão. Para transferir uma sessão entre instalações, rode `opencode session list` e substitua o ID de exemplo pelo da sua sessão. Exporte em uma pasta privada, com um nome de arquivo novo, como em `opencode session export ses_4f2a1c > sessao.json`. Para gerar uma cópia reduzida, acrescente `--sanitize` antes de `>`. A opção oculta títulos, mensagens, dados de arquivos, caminhos e metadados. Revise o resultado e importe no destino com `opencode session import sessao.json --directory /caminho/do/projeto`. Leve os arquivos do projeto separadamente. [Comandos de sessão do OpenCode](https://opencode.ai/docs/cli/commands/#session) · [Referência da API de exportação](https://opencode.ai/docs/api).

Entre clientes, salve os arquivos de saída e um resumo curto com a branch, o último commit, as decisões e o próximo passo no workspace autorizado do projeto. Abra a mesma pasta ao retomar. Guarde exportações integrais de conversas em privado e compartilhe com o novo provedor apenas o contexto necessário.

[Índice da documentação](README.pt-BR.md)
