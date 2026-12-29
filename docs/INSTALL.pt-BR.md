# Instalação e outras formas de executar

[English](INSTALL.md) · [Español](INSTALL.es.md)

O [início rápido](../README.pt-BR.md#início-rápido) usa `npx` com o pacote do npmjs, sem login. Esta página reúne os outros caminhos. Em todos, os argumentos da CLI vêm depois do nome do pacote ou da URL. Os exemplos usam `--version`.

## Instalador do GitHub

Na pasta do projeto, baixe e execute o script da última release. Ele baixa o pacote dessa versão e só o executa se o SHA-256 for o gravado no próprio script. Usa o Node.js 18 ou mais novo do PATH. Quando falta, baixa uma distribuição oficial LTS para o cache do usuário e também verifica a integridade. No terminal interativo, abre o menu. No Windows, exige a versão 10 1803 ou posterior. Em um clone, o script da raiz executa o código do clone.

```sh
# macOS e Linux, com Bash e curl ou wget
curl -fL -o install.sh https://github.com/pathbit/AgentModelKit/releases/latest/download/install.sh
bash install.sh
```

```powershell
# Windows PowerShell
Invoke-WebRequest -UseBasicParsing -Uri https://github.com/pathbit/AgentModelKit/releases/latest/download/install.ps1 -OutFile install.ps1
Unblock-File -LiteralPath .\install.ps1
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1
```

Para voltar à configuração anterior, acrescente `restore` ao último comando para ver o que muda e `restore --apply` para aplicar: `bash install.sh restore --apply` ou `powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1 restore --apply`.

## Versão fixa, pnpm e Yarn

Fixe o número da versão para repetir a mesma configuração em automações. `dlx` exige [pnpm](https://pnpm.io/installation) ou [Yarn moderno](https://yarnpkg.com/getting-started/install).

| Gerenciador | Última versão estável | Versão fixa |
| --- | --- | --- |
| npm | `npx --yes @pathbit/agentmodelkit@latest --version` | `npx --yes @pathbit/agentmodelkit@0.0.5 --version` |
| pnpm | `pnpm dlx @pathbit/agentmodelkit@latest --version` | `pnpm dlx @pathbit/agentmodelkit@0.0.5 --version` |
| Yarn | `yarn dlx @pathbit/agentmodelkit@latest --version` | `yarn dlx @pathbit/agentmodelkit@0.0.5 --version` |

Se o pnpm ou o Yarn aplicar um intervalo mínimo desde a publicação, `@latest` pode resolver para uma versão anterior e uma versão fixa recém-publicada pode ser recusada. Confira a saída de `--version`, aguarde ou use `npx`. [pnpm dlx](https://pnpm.io/cli/pnx) · [Yarn dlx](https://yarnpkg.com/cli/dlx) · [Política do pnpm](https://pnpm.io/settings/dependency-resolution#minimumreleaseage) · [Política do Yarn](https://yarnpkg.com/configuration/yarnrc#npmMinimalAgeGate)

## GitHub Release, branch `main` e GitHub Packages

```console
npx --yes --allow-remote=root https://github.com/pathbit/AgentModelKit/releases/download/v0.0.5/agentmodelkit-0.0.5.tgz --version
npx --yes --allow-git=root "git+https://github.com/pathbit/AgentModelKit.git#main" --version
```

O primeiro comando usa o `.tgz` de uma versão publicada. O segundo executa a versão em desenvolvimento e exige [Git](https://git-scm.com/install/). O npm 12 ou posterior exige essas liberações. No npm 11 ou anterior, omita `--allow-remote=root` e `--allow-git=root`. [Opções oficiais do npm](https://docs.npmjs.com/cli/v12/commands/npm-install/#allow-remote).

O GitHub Packages é uma alternativa autenticada. Defina `@pathbit:registry=https://npm.pkg.github.com` no ambiente npm em que vai executar o comando e configure a autenticação. [Como autenticar no GitHub Packages](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry#authenticating-to-github-packages).

[Índice da documentação](README.pt-BR.md)
