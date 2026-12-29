# Installation and other ways to run

[Português (Brasil)](INSTALL.pt-BR.md) · [Español](INSTALL.es.md)

The [quick start](../README.md#quick-start) uses `npx` with the npmjs package, without signing in. This page covers the other paths. In all of them, the CLI arguments come after the package name or URL. The examples use `--version`.

## GitHub installer

In your project folder, download and run the script of the latest release. It downloads that release's package and runs it only if its SHA-256 is the one written in the script. It uses the Node.js 18 or later on PATH. When there is none, it downloads an official LTS distribution to your user cache and verifies its integrity too. In an interactive terminal it opens the menu. Windows needs version 10 1803 or later. In a checkout, the script at the root runs the checkout's code.

```sh
# macOS and Linux, with Bash and curl or wget
curl -fL -o install.sh https://github.com/pathbit/AgentModelKit/releases/latest/download/install.sh
bash install.sh
```

```powershell
# Windows PowerShell
Invoke-WebRequest -UseBasicParsing -Uri https://github.com/pathbit/AgentModelKit/releases/latest/download/install.ps1 -OutFile install.ps1
Unblock-File -LiteralPath .\install.ps1
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1
```

To return to the previous configuration, add `restore` to the last command to see what would change and `restore --apply` to apply it: `bash install.sh restore --apply` or `powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1 restore --apply`.

## Pinned version, pnpm and Yarn

Pin the version number for reproducible automation runs. `dlx` requires [pnpm](https://pnpm.io/installation) or [modern Yarn](https://yarnpkg.com/getting-started/install).

| Package manager | Latest stable release | Pinned version |
| --- | --- | --- |
| npm | `npx --yes @pathbit/agentmodelkit@latest --version` | `npx --yes @pathbit/agentmodelkit@0.0.5 --version` |
| pnpm | `pnpm dlx @pathbit/agentmodelkit@latest --version` | `pnpm dlx @pathbit/agentmodelkit@0.0.5 --version` |
| Yarn | `yarn dlx @pathbit/agentmodelkit@latest --version` | `yarn dlx @pathbit/agentmodelkit@0.0.5 --version` |

If pnpm or Yarn enforces a minimum release age, `@latest` may resolve to an earlier version and a newly published pinned version may be refused. Check the `--version` output, wait or use `npx`. [pnpm dlx](https://pnpm.io/cli/pnx) · [Yarn dlx](https://yarnpkg.com/cli/dlx) · [pnpm policy](https://pnpm.io/settings/dependency-resolution#minimumreleaseage) · [Yarn policy](https://yarnpkg.com/configuration/yarnrc#npmMinimalAgeGate)

## GitHub Release, `main` branch and GitHub Packages

```console
npx --yes --allow-remote=root https://github.com/pathbit/AgentModelKit/releases/download/v0.0.5/agentmodelkit-0.0.5.tgz --version
npx --yes --allow-git=root "git+https://github.com/pathbit/AgentModelKit.git#main" --version
```

The first command uses the `.tgz` of a published version. The second runs the development version and requires [Git](https://git-scm.com/install/). npm 12 or later requires these permissions. On npm 11 or earlier, omit `--allow-remote=root` and `--allow-git=root`. [Official npm options](https://docs.npmjs.com/cli/v12/commands/npm-install/#allow-remote).

GitHub Packages is an authenticated alternative. Set `@pathbit:registry=https://npm.pkg.github.com` in the npm environment that runs the command and configure authentication. [Authenticate to GitHub Packages](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry#authenticating-to-github-packages).

[Documentation index](README.md)
