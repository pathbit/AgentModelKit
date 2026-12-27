# Clientes

[English](CLIENTS.md) · [Español](CLIENTS.es.md)

## Escolha o cliente

| Cliente | Como configurar | Onde conferir o modelo |
| --- | --- | --- |
| [VS Code Desktop](#vs-code) | AgentModelKit com `--targets vscode` | Seletor no chat do editor |
| [GitHub Copilot CLI](#github-copilot-cli) | AgentModelKit com `--targets copilot-cli` | `/model` |
| [OpenCode](#opencode-no-projeto) | AgentModelKit com `--targets opencode` | `/models` |

Codex CLI, Claude Code e os outros clientes que a CLI ainda não configura têm um guia à parte: [configuração manual](CLIENTS-MANUAL.pt-BR.md).

Com o cliente instalado, use uma chave do OpenCode Console para acompanhar
o exemplo PAYG abaixo. Disponibilize a chave em `OPENCODE_API_KEY` no
terminal que vai executar os comandos. Para os três destinos da CLI do
AgentModelKit, rode na pasta do projeto e mantenha em `--targets` os clientes
que deseja configurar.

```sh
npx --yes @pathbit/agentmodelkit@latest add --providers opencode --tiers payg --models claude-sonnet-5-5 --targets vscode,copilot-cli,opencode --no-save-key --dry-run
```

Confira os caminhos na prévia e repita o comando sem `--dry-run` para
gravar. Depois de selecionar o modelo no cliente, envie uma mensagem simples
para verificar que o provider responde. A chamada pode consumir créditos.
[Acesso e protocolos do OpenCode Console](https://opencode.ai/docs/console/harnesses/).

## Arquivos da instalação

A CLI grava os destinos selecionados.

| Cliente | Arquivos de modelo e escopo |
| --- | --- |
| VS Code Desktop | `chatLanguageModels.json` e `chatLanguageModels.json.agentmodelkit.json` no diretório do perfil de usuário. Uma execução que altera esses arquivos registra a operação em `chatLanguageModels.json.agentmodelkit.rollback.json`. O editor gerencia seu armazenamento de segredos. |
| GitHub Copilot CLI | `providers.json` dentro de `COPILOT_HOME` (padrão `~/.copilot`), ou o arquivo definido por `COPILOT_PROVIDERS_CONFIG`. `settings.json` em `COPILOT_HOME` muda quando você usa `--default-model` ou quando uma remoção limpa uma seleção padrão correspondente. |
| OpenCode CLI | `.opencode/opencode.json` e `.opencode/agentmodelkit-models.json`, relativos à pasta do projeto ou a `--project-dir`. |

Quando o AgentModelKit salva uma chave separada, os nomes de arquivo usados em
`COPILOT_HOME` são `opencode.key`, `freellmapi.key`,
`freellmapi-remote-<sha256>.key` ou `<ID_DO_PROVIDER>.key` para um provider
manual. O digest do provider remoto corresponde à URL configurada. Uma URL
de agente do FreeLLMAPI usada no OpenCode fica em
`freellmapi-url-<sha256>.key` no mesmo diretório, com referência no JSON do
projeto. Essa URL contém a própria credencial e essa cópia ainda é gravada
com `--no-save-key`. Ao usar `--key-file`, a CLI lê o arquivo indicado e
pode salvar uma cópia, conforme `--no-save-key`.

A CLI obtém a chave de `-k, --key <valor>` ou de `--key-file`. Sem eles, usa a variável do provider (`OPENCODE_API_KEY` ou `FREELLMAPI_API_KEY`), a chave salva por uma execução anterior ou o prompt protegido do terminal, nessa ordem. Em sistemas POSIX, os arquivos de perfil do VS Code e do Copilot CLI, as chaves salvas e os backups usam permissões restritas. Os dois arquivos do OpenCode no projeto guardam só a referência à chave e ficam legíveis como o restante do projeto. `doctor` lista versões, caminhos e a presença de arquivos de chave, sem imprimir os valores. `list` mostra as integrações e `key <provider>` imprime a chave salva.

## OpenCode no projeto

Use `--targets opencode` ou selecione **OpenCode (current project)** com **Espaço** no assistente. Execute o comando a partir da pasta do projeto ou use `--project-dir`. O AgentModelKit gera `.opencode/opencode.json` para **OpenCode 2** e registra os modelos gerenciados em `.opencode/agentmodelkit-models.json`. A configuração direta `opencode.json(c)` continua disponível para seus ajustes. O kit lê JSON estrito: comentários ou vírgulas sobrando em `.opencode/opencode.json` interrompem a gravação. Ajustes comentados podem ficar em `.opencode/opencode.jsonc`, que o OpenCode combina com ele.

Defina a variável do provider no ambiente que inicia o OpenCode. Use `OPENCODE_API_KEY` para o Console ou `FREELLMAPI_API_KEY` para FreeLLMAPI. O OpenCode 2 pode deixar um serviço em segundo plano, por exemplo depois de abrir a TUI, e ele mantém o ambiente de quando iniciou. Se já roda sem a variável, execute `opencode service restart` no terminal que a tem ou use `opencode run --standalone`. Com a chave no ambiente, `--no-save-key` evita criar uma cópia em `.key`. Se a CLI salvar ou reutilizar um arquivo de chave, a configuração pode apontar para esse arquivo privado. Para indicar um arquivo existente, passe `--key-file <arquivo> --no-save-key`. Abra o projeto no cliente e escolha em `/models` os modelos dos providers `AgentModelKit: …`. [Configuração por projeto do OpenCode](https://opencode.ai/docs/config/#locations).

Reaplicar `init` ou `add` no mesmo endereço preserva a referência à chave existente quando a execução usa a referência padrão do OpenCode. Passe `--key-file` novamente para trocar o arquivo.

Com uma [URL de agente do FreeLLMAPI](PROVIDERS.pt-BR.md#freellmapi), o OpenCode lê a URL de um arquivo privado fora do projeto. O VS Code e o Copilot CLI usam a URL nos arquivos de perfil e dispensam uma chave separada.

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
conforme a API. Os backups anteriores podem conter a chave original. Mantenha o perfil e os backups privados.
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

## Backups e simulação

Feche os clientes que serão restaurados. Na pasta do projeto, rode `npx --yes @pathbit/agentmodelkit@latest restore` para ver o que mudaria e acrescente `--apply` para gravar. O comando procura no projeto e nos perfis de usuário conhecidos. Quando o kit configurou vários clientes na mesma execução, a restauração sem filtro reúne os arquivos dessa execução que o comando encontrou, incluindo os registros associados. No primeiro setup, o kit pode retirar os arquivos que criou.

```sh
npx --yes @pathbit/agentmodelkit@latest restore
npx --yes @pathbit/agentmodelkit@latest restore --apply
npx --yes @pathbit/agentmodelkit@latest restore vscode --apply
npx --yes @pathbit/agentmodelkit@latest restore "/caminho/chatLanguageModels.json-pbai4devs.bak" --apply
```

No VS Code, feche as janelas que usam o perfil antes de `restore vscode --apply`. O kit procura a última configuração no perfil padrão ou nos perfis nomeados encontrados na máquina. Se usou um diretório personalizado, o mesmo `VSCODE_USER_DIR` direciona a busca. A restauração verifica os arquivos gravados e as cópias registradas e preserva a chave gerenciada pelo armazenamento de segredos do VS Code. `rollback vscode` mostra a última gravação do kit no perfil e, com `--apply`, a desfaz.

Cada arquivo que o `restore` substitui fica guardado em uma nova cópia, e indicá-la desfaz a restauração daquele cliente. Sem caminho, o comando só escolhe cópias que o kit registrou ou nomeou. Com ou sem o nome de um cliente, ele desfaz a última configuração registrada mesmo que uma cópia de `backup` seja mais recente. Passe um caminho local ou uma URL `file://` para escolher uma cópia específica, como essa. Em um cliente com histórico, valem as cópias registradas nele, que voltam à configuração daquela revisão, e as de `backup`, que trazem de volta o arquivo copiado. Se o kit gravou ou substituiu aquele conteúdo, os demais arquivos também voltam ao estado daquele momento. O comando recusa gravar sobre um arquivo registrado que foi editado fora do kit. Sem histórico, vale também uma `.bak` da `0.0.3`. Em uma configuração registrada, repetir o comando sem caminho mantém o estado restaurado. Pelo instalador do GitHub, veja [instalação](INSTALL.pt-BR.md#instalador-do-github).

Antes de substituir um arquivo, o AgentModelKit guarda uma cópia na mesma pasta, com o sufixo `-pbai4devs.bak`. As mudanças são registradas em `<arquivo>.agentmodelkit.restore.local.json`, sem o caminho da pasta, que pode ser movida ou copiada. Em um repositório Git, cópias e registros entram no `.gitignore` da própria pasta. Para um arquivo avulso, `npx --yes @pathbit/agentmodelkit@latest backup "/caminho/arquivo" --apply` guarda o original e registra seu nome em `<cópia>.agentmodelkit.restore.local.json`. Arquivos relacionados exigem suas próprias cópias.

[Índice da documentação](README.pt-BR.md)
