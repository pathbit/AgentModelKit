import path from "node:path";
import { getKeyFilePath } from "./utils/paths.mjs";
import { commitWrites, readInput, readSnapshot } from "./utils/json.mjs";
import { promptText } from "./ui/prompts.mjs";

function readKeyFile(filePath, required, read = readSnapshot) {
  const snapshot = read(filePath);
  if (snapshot.content === null && !required) return null;
  const key = snapshot.content?.toString("utf8").trim();
  if (!key) throw new Error(`Missing or empty key in ${filePath}`);
  return key;
}

export function planKeyFile(filePath, value) {
  const snapshot = readSnapshot(filePath);
  const next = Buffer.from(`${value.trim()}\n`);
  return {
    ...snapshot,
    next,
    mode: 0o600,
    changed: !snapshot.content?.equals(next) || (process.platform !== "win32" && snapshot.mode !== 0o600),
  };
}

export async function resolveProviderApiKey(provider, opts = {}, env = process.env) {
  const savedPath = path.resolve(getKeyFilePath(provider.keyFile, env));
  let apiKey = opts.key?.trim();
  let source = "cli-flag";
  if (!apiKey && opts.keyFile) {
    apiKey = readKeyFile(path.resolve(opts.keyFile), true, readInput);
    source = "key-file";
  }
  if (!apiKey && env[provider.envVar]?.trim()) {
    apiKey = env[provider.envVar].trim();
    source = `env:${provider.envVar}`;
  }
  if (!apiKey) {
    apiKey = readKeyFile(savedPath, false);
    source = "saved-key";
  }
  if (!apiKey && !opts.nonInteractive && !opts.optional) {
    apiKey = await promptText(`[${provider.id}] API key: `, "", { secret: true });
    source = "prompt";
  }
  if (!apiKey) {
    if (opts.optional) return { apiKey: null, write: null };
    throw new Error(`Missing API key for '${provider.id}'. Use --key-file, ${provider.envVar} or --key.`);
  }
  // A key travels in a request header, which takes neither control characters nor characters above U+00FF.
  if (/[\x00-\x1f\x7f]|[^\x00-\xff]/.test(apiKey)) {
    throw new Error(`Invalid API key for '${provider.id}': it holds a character that no request header accepts, often an invisible one copied with the key.`);
  }
  const write = opts.noSaveKey ? null : planKeyFile(savedPath, apiKey);
  if (write && !opts.deferWrite) commitWrites([write]);
  return { apiKey, source, keyFilePath: savedPath, write, savedTo: write?.changed ? savedPath : null };
}

export function readSavedKey(providerId, env = process.env) {
  if (!/^[a-z][a-z0-9-]*$/.test(providerId ?? "")) {
    throw new Error("Specify the provider name, for example agentmodelkit key opencode.");
  }
  return readKeyFile(getKeyFilePath(`${providerId}.key`, env), true);
}
