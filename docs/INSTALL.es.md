# Instalación y otras formas de ejecutar

[Português (Brasil)](INSTALL.pt-BR.md) · [English](INSTALL.md)

El [inicio rápido](../README.es.md#inicio-rápido) usa `npx` con el paquete de npmjs, sin iniciar sesión. Esta página reúne los otros caminos. En todos, los argumentos de la CLI van después del nombre del paquete o de la URL. Los ejemplos usan `--version`.

## Instalador de GitHub

En la carpeta del proyecto, descargue y ejecute el script de la última release. Descarga el paquete de esa versión y lo ejecuta solo si su SHA-256 es el escrito en el propio script. Usa el Node.js 18 o posterior del PATH. Cuando falta, descarga una distribución oficial LTS en la caché del usuario y también verifica la integridad. En una terminal interactiva abre el menú. Windows requiere la versión 10 1803 o posterior. En un clon, el script de la raíz ejecuta el código del clon.

```sh
# macOS y Linux, con Bash y curl o wget
curl -fL -o install.sh https://github.com/pathbit/AgentModelKit/releases/latest/download/install.sh
bash install.sh
```

```powershell
# Windows PowerShell
Invoke-WebRequest -UseBasicParsing -Uri https://github.com/pathbit/AgentModelKit/releases/latest/download/install.ps1 -OutFile install.ps1
Unblock-File -LiteralPath .\install.ps1
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1
```

Para volver a la configuración anterior, añada `restore` al último comando para ver qué cambia y `restore --apply` para aplicarlo: `bash install.sh restore --apply` o `powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1 restore --apply`.

## Versión fija, pnpm y Yarn

Fije el número de versión para repetir la misma configuración en automatizaciones. `dlx` requiere [pnpm](https://pnpm.io/installation) o [Yarn moderno](https://yarnpkg.com/getting-started/install).

| Gestor | Última versión estable | Versión fija |
| --- | --- | --- |
| npm | `npx --yes @pathbit/agentmodelkit@latest --version` | `npx --yes @pathbit/agentmodelkit@0.0.4 --version` |
| pnpm | `pnpm dlx @pathbit/agentmodelkit@latest --version` | `pnpm dlx @pathbit/agentmodelkit@0.0.4 --version` |
| Yarn | `yarn dlx @pathbit/agentmodelkit@latest --version` | `yarn dlx @pathbit/agentmodelkit@0.0.4 --version` |

Si pnpm o Yarn aplica un intervalo mínimo desde la publicación, `@latest` puede resolver a una versión anterior y una versión fija recién publicada puede rechazarse. Compruebe la salida de `--version`, espere o use `npx`. [pnpm dlx](https://pnpm.io/cli/pnx) · [Yarn dlx](https://yarnpkg.com/cli/dlx) · [Política de pnpm](https://pnpm.io/settings/dependency-resolution#minimumreleaseage) · [Política de Yarn](https://yarnpkg.com/configuration/yarnrc#npmMinimalAgeGate)

## GitHub Release, rama `main` y GitHub Packages

```console
npx --yes --allow-remote=root https://github.com/pathbit/AgentModelKit/releases/download/v0.0.4/agentmodelkit-0.0.4.tgz --version
npx --yes --allow-git=root "git+https://github.com/pathbit/AgentModelKit.git#main" --version
```

El primer comando usa el `.tgz` de una versión publicada. El segundo ejecuta la versión en desarrollo y requiere [Git](https://git-scm.com/install/). npm 12 o posterior exige estos permisos. En npm 11 o anterior, omita `--allow-remote=root` y `--allow-git=root`. [Opciones oficiales de npm](https://docs.npmjs.com/cli/v12/commands/npm-install/#allow-remote).

GitHub Packages es una alternativa autenticada. Defina `@pathbit:registry=https://npm.pkg.github.com` en el entorno npm que ejecuta el comando y configure la autenticación. [Cómo autenticarse en GitHub Packages](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry#authenticating-to-github-packages).

[Índice de la documentación](README.es.md)
