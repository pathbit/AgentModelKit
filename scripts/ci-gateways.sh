#!/usr/bin/env bash
# macos-15-intel. Only archives are cached. Verify every hit before unpacking.
set -euo pipefail
cache="$RUNNER_TEMP/amk-archives"
mkdir -p "$cache"

client() {
  local key=$1 url=$2 sha=$3 executable=$4
  local archive="$cache/${url##*/}" dest
  if [[ ! -f "$archive" ]]; then
    curl -fsSL --proto '=https' --proto-redir '=https' --retry 2 --max-time 180 "$url" -o "$archive"
  fi
  echo "$sha  $archive" | shasum -a 256 --check
  dest="$(mktemp -d "$RUNNER_TEMP/amk-client.XXXXXXXX")"
  case "$archive" in
    *.tgz) tar -xzf "$archive" -C "$dest" "$executable" ;;
    *.zip) ditto -x -k "$archive" "$dest" ;;
  esac
  test -x "$dest/$executable"
  printf '%s=%s/%s\n' "$key" "$dest" "$executable" >> "$GITHUB_ENV"
}

client AMK_TEST_CODEX_BIN \
  'https://registry.npmjs.org/@openai/codex/-/codex-0.180.0-darwin-x64.tgz' \
  d02fed5ece3dce52df303440474dc1a747327a5c7e490541ed13a5652902daa7 'package/vendor/x86_64-apple-darwin/bin/codex'
client AMK_TEST_CLAUDE_BIN \
  'https://registry.npmjs.org/@anthropic-ai/claude-code-darwin-x64/-/claude-code-darwin-x64-2.1.358.tgz' \
  de1fdfaff0585d512ec90570e3e7f8a29f625d16bcf113faf6ce862fbf2f6bb3 'package/claude'
client AMK_TEST_OPENCODE_BIN \
  'https://github.com/anomalyco/opencode/releases/download/v2.7.0/opencode-darwin-x64.zip' \
  d6de7ff9c2d230d1db7b0ef7be6b94c586c6bf88c719b9b2c35be849b8781061 'opencode'
client AMK_TEST_MIMO_BIN \
  'https://github.com/XiaomiMiMo/MiMo-Code/releases/download/v0.1.18/mimocode-darwin-x64.zip' \
  6d3ea94ced4e15ffb3d8cffda02c6391750423c0aced95e026be972088741700 'mimo'
client AMK_TEST_VSCODE_EXECUTABLE \
  'https://vscode.download.prss.microsoft.com/dbazure/download/stable/5333c1dd678257d8b3d71cbd683e0923ad2d3d0d/VSCode-darwin.zip' \
  fefeda8bc56185c816290a444ec71713c9e3f4d1c32c609ba05a5dd73f57d1af 'Visual Studio Code.app/Contents/MacOS/Code'
