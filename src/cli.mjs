import fs from "node:fs";
import path from "node:path";
import { execFileSync, execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { getProvider, listProviders } from "./providers/index.mjs";
import {
  detectFreeLLMApiBaseUrl, fetchFreeLLMModelRows, freeLLMProjectUrlFile, isFreeLLMTokenUrl, locateFreeLLMApi,
  remoteFreeLLMCredentials,
} from "./providers/freellmapi.mjs";
import { loadCustomProviders } from "./providers/custom.mjs";
import { normalizeOpenCodeTiers } from "./providers/opencode.mjs";
import { OPEN_CODE_GROUPS, fetchOpenCodeDirectory } from "./catalogs/opencode.mjs";
import { catalogSource, getCatalogDir, loadCatalog, refreshCatalogs } from "./catalogs/index.mjs";
import { listTargets, normalizeTargets, TARGETS } from "./targets/index.mjs";
import { describeApply } from "./targets/config.mjs";
import { restoreConfiguration, rollbackVSCodeWithHistory, withRestoreHistory } from "./targets/restore.mjs";
import { planKeyFile, readSavedKey, resolveProviderApiKey } from "./keys.mjs";
import { findProgram, getCopilotDir, getCopilotProvidersPath, getKeyFilePath, getVSCodeChatModelsPath } from "./utils/paths.mjs";
import { backupConfiguration, commitWrites, jsonWrite, parseSnapshot, readJsonOrNull, readSnapshot } from "./utils/json.mjs";
import { promptMultiSelect, promptSelect, promptText } from "./ui/prompts.mjs";

const USAGE = `AgentModelKit (@pathbit/agentmodelkit)

Usage: agentmodelkit [command] [options]

  init, add          Adds or updates providers and models (init is the default)
  opencode [clients...]    Configures OpenCode Go or Console endpoints
  freellmapi [clients...]  Configures a FreeLLMAPI server (local or remote)
  copilot, vscode    Configures only the named client
  backup <file>      Previews an adjacent -pbai4devs.bak copy. Use --apply to copy the file
  restore [client | backup-file]    Previews restoring the last setup or a named backup. Use --apply to restore
  rollback vscode    Previews restoring the last AgentModelKit profile transaction. Use --apply to restore
  prune              Previews removal of models missing upstream. Use --apply to write changes
  catalog list       Shows the catalogs in use
  catalog update     Refreshes the cache from official sources
  list, doctor       Lists integrations or diagnoses the local configuration
  key <provider>     Prints the saved key

Selection:
  -p, --providers <list>     opencode, freellmapi or a manual custom-* provider
  -t, --targets <list>       Comma-separated clients: opencode, vscode, copilot-cli or all
  --tiers <list>             OpenCode: go, payg or all (free only for prune)
  --models <list>            Exact IDs or <group>/<model>
  --powerful                Adds curated highlights for the selected plans
  --project-dir <path>      OpenCode project directory (defaults to the working directory)
  --vscode-path <file>      VS Code profile's chatLanguageModels.json (defaults to the user profile)
  --provider-file <json>     Local provider manifest (repeatable)
  --replace                 Replaces the managed selection for the specified providers
  --live                    Checks availability before adding
  --url <url-or-port>        FreeLLMAPI agent URL or server address
  --connection <mode>        FreeLLMAPI: local | remote (FREELLMAPI_REMOTE_URL)
  --port <number>            FreeLLMAPI port
  --freellmapi-mode <mode>   auto | strategies | ready

Credentials and application:
  -k, --key <value>          Key for one provider
  --key-file <file>          Reads the key from a file
  --no-save-key             Skips the separate copy of the key in .key
  -m, --default-model <id>   Sets the default model in Copilot CLI
  --dry-run                 Shows the proposed changes
  --apply                   Applies backup, restore, prune or rollback
  -y, --yes                  Uses non-interactive mode
  -v, --version              Prints the package version
  -h, --help                 Shows this help

Catalogs:
  catalog list [--source opencode|freellmapi|all]
  catalog update [--source opencode|freellmapi|all] [--dry-run]`;

const providerCommands = new Set(["opencode", "freellmapi"]);
const commands = new Set([...providerCommands, "init", "add", "copilot", "vscode", "backup", "restore", "prune", "rollback", "catalog", "list", "doctor", "key", "help"]);
const flags = {
  "-v": "version", "--version": "version", "-h": "help", "--help": "help", "-y": "yes", "--yes": "yes", "--live": "live",
  "--inline-key": "inlineKey", "--no-save-key": "noSaveKey", "--no-default-model": "noDefaultModel",
  "--dry-run": "dryRun", "--powerful": "powerful", "--replace": "replace", "--apply": "apply",
};
const params = {
  "-p": "providers", "--provider": "providers", "--providers": "providers",
  "-t": "targets", "--target": "targets", "--targets": "targets",
  "--tiers": "tiers", "--tier": "tiers", "--licenses": "tiers",
  "--url": "url", "--port": "port", "--connection": "connection", "--freellmapi-mode": "freellmapiMode",
  "--models": "models", "--model-filter": "models", "--provider-file": "providerFiles",
  "-k": "key", "--key": "key", "--key-file": "keyFile",
  "-m": "defaultModel", "--default-model": "defaultModel", "--source": "source", "--project-dir": "projectDir",
  "--vscode-path": "vscodePath",
};

export function parseCliArgs(argv) {
  const args = [...argv];
  const first = args[0] && !args[0].startsWith("-") ? args.shift().toLowerCase() : null;
  if (first && !commands.has(first)) throw new Error(`Unknown command: ${first}`);
  const opts = { command: first, providerFiles: [], positional: [] };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (Object.hasOwn(flags, arg)) opts[flags[arg]] = true;
    else if (Object.hasOwn(params, arg)) {
      const value = args[++i];
      if (!value?.trim() || value.startsWith("-")) throw new Error(`Provide a value for ${arg}`);
      const name = params[arg];
      if (name === "providerFiles") opts.providerFiles.push(value);
      else if (Object.hasOwn(opts, name)) throw new Error(`Duplicate option: ${arg}`);
      else opts[name] = value;
    } else if (arg.startsWith("-")) {
      // The text joined to an option can be a key, so the message repeats the option name only.
      const name = arg.startsWith("--") ? arg.split("=", 1)[0] : arg.slice(0, 2);
      if (name !== arg && Object.hasOwn(params, name)) throw new Error(`Provide the value for ${name} after a space.`);
      if (name !== arg && arg.startsWith("--") && Object.hasOwn(flags, name)) throw new Error(`${name} takes no value.`);
      throw new Error(`Unknown option: ${arg.startsWith("--") ? name : arg}`);
    } else if (opts.command === null && !opts.positional.length && commands.has(arg.toLowerCase())) {
      // Options can come first, as in "--yes init".
      opts.command = arg.toLowerCase();
    } else opts.positional.push(arg);
  }
  const { command } = opts;
  if (providerCommands.has(command)) {
    if (opts.providers) throw new Error(`'${command}' already selects a provider. Use init or add for multiple providers.`);
    if (opts.providerFiles.length) throw new Error("Use init or add with --provider-file.");
    if (opts.targets && opts.positional.length) throw new Error("Use either positional clients or --targets.");
    opts.providers = command;
    if (opts.positional.length) opts.targets = opts.positional.splice(0).join(",");
  }
  if (command === "copilot" || command === "vscode") {
    if (opts.targets) throw new Error("Use init, add or prune to select --targets.");
    opts.targets = command === "copilot" ? "copilot-cli" : "vscode";
  }
  return opts;
}

function list(raw) {
  const values = String(raw).split(",").map((item) => item.trim());
  if (values.some((item) => !item)) throw new Error("Separate values with commas and omit empty entries.");
  return [...new Set(values)];
}

export function filterResolvedProvidersByModelIds(resolvedProviders, raw) {
  const requested = new Set(Array.isArray(raw) ? raw : list(raw));
  const matched = new Set();
  const filtered = resolvedProviders.map((resolved) => ({
    ...resolved,
    groups: resolved.groups.map((group) => ({
      ...group,
      models: group.models.filter(({ id }) => {
        const keys = [id, `${group.id}/${id}`, `${resolved.providerId}/${id}`].filter((key) => requested.has(key));
        for (const key of keys) matched.add(key);
        return keys.length > 0;
      }),
    })).filter((group) => group.models.length > 0),
  })).filter((resolved) => resolved.groups.length > 0);
  const unknown = [...requested].filter((key) => !matched.has(key));
  if (unknown.length) throw new Error(`Models unavailable in the selection: ${unknown.join(", ")}`);
  return filtered;
}

function cmdList() {
  for (const p of listProviders()) console.log(`${p.id}: ${p.description} | ${p.availableTiers.join(", ")} | ${p.envVar}`);
  for (const t of listTargets()) console.log(`${t.id}: ${t.description}`);
}

function checkBinaryVersion(bin, env) {
  const file = findProgram(bin, env);
  if (!file) return "not found on PATH";
  const options = {
    encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 4000,
    // A .cmd needs a shell, and it must not look in the current folder for what that file calls.
    env: { ...env, NoDefaultCurrentDirectoryInExePath: "1" },
  };
  let version = "";
  try {
    const output = /\.(?:cmd|bat)$/i.test(file) ? execSync(`"${file}" --version`, options) : execFileSync(file, ["--version"], options);
    version = output.trim().split(/\r?\n/)[0];
  } catch {
    // A program that fails or takes too long gives no version, like one that prints nothing.
  }
  return version || `found at ${file}, but its version could not be read`;
}

async function cmdDoctor(env, projectDir, vscodePath) {
  console.log(`=== AgentModelKit Doctor ===\n${process.platform}/${process.arch} | Node.js ${process.version}`);
  console.log(`GitHub Copilot CLI: ${checkBinaryVersion("copilot", env)}`);
  console.log(`VS Code CLI: ${checkBinaryVersion("code", env)}`);
  console.log(`OpenCode CLI: ${checkBinaryVersion("opencode", env)}`);
  const project = path.resolve(projectDir ?? process.cwd(), ".opencode", "opencode.json");
  for (const location of [getCopilotProvidersPath(env), vscodePath ?? getVSCodeChatModelsPath(process.platform, env), project]) {
    try {
      const data = readJsonOrNull(location);
      const count = location === project
        ? Object.values(data?.providers ?? {}).reduce((sum, provider) => sum + Object.keys(provider.models ?? {}).length, 0)
        : Array.isArray(data) ? data.reduce((sum, block) => sum + (block.models?.length ?? 0), 0) : data?.models?.length;
      console.log(`${location}: ${data ? `${count ?? 0} model(s)` : "missing"}`);
    } catch (error) {
      console.log(`${location}: ${error.message}`);
    }
  }
  const { baseUrl, found } = await locateFreeLLMApi({ env });
  const url = isFreeLLMTokenUrl(baseUrl) ? "agent URL (hidden)" : baseUrl;
  const note = found === "environment" ? " (from the environment, not checked)" : "";
  console.log(`Detected FreeLLMAPI URL: ${found === "default" ? `none (nothing answered; the default is ${url})` : url + note}`);
  for (const p of listProviders()) console.log(`${p.id}: local key ${fs.existsSync(getKeyFilePath(p.keyFile, env)) ? "OK" : "missing"}`);
}

async function cmdCatalog(opts, env) {
  const [action = "list"] = opts.positional;
  const source = catalogSource(opts.source);
  if (opts.positional.length > 1) throw new Error("See catalog --help.");
  const dir = getCatalogDir(env);
  if (action === "update") {
    const results = await refreshCatalogs({ dir, source, dryRun: opts.dryRun });
    for (const { path: file, changed } of results) console.log(`${changed ? (opts.dryRun ? "Would update" : "Updated") : "Current"} ${file}`);
    return;
  }
  if (action !== "list") throw new Error("Use catalog list or catalog update.");
  if (source !== "freellmapi") {
    const { groups, updatedAt } = loadCatalog("opencode-catalog.json", env);
    console.log(`OpenCode (${updatedAt}):`);
    for (const [group, models] of Object.entries(groups)) console.log(`  ${group}: ${models.map(({ id }) => id).join(", ")}`);
  }
  if (source !== "opencode") {
    const data = loadCatalog("freellmapi-catalog.json", env);
    console.log(`FreeLLMAPI (${data.upstreamVersion}): ${data.models.length} reference entries. Strategies: ${data.strategies.map(({ id }) => id).join(", ")}`);
  }
}

async function gatherInteractiveConfig(opts) {
  if (!opts.providers && !opts.providerFiles.length) {
    const services = await promptMultiSelect({
      title: "Which providers would you like to configure?",
      options: listProviders().map((provider) => ({ label: provider.label, value: provider.id, checked: provider.id === "freellmapi" })),
    });
    opts.providers = services.join(",");
  }
  if (!opts.targets) {
    opts.targets = (await promptMultiSelect({
      title: "Select one or more clients",
      options: listTargets().map((target) => ({ label: target.label, value: target.id })),
    })).join(",");
  }
  if (opts.providers?.split(",").some((id) => id.trim().toLowerCase() === "opencode") && !opts.tiers && !opts.powerful) {
    opts.tiers = (await promptMultiSelect({
      title: "Which OpenCode plans would you like to use?",
      options: [
        { label: "Go (subscription)", value: "go" },
        { label: "Console (PAYG)", value: "payg", checked: true },
      ],
    })).join(",");
  }
}

const loopback = /^(?:localhost|.+\.localhost|127(?:\.\d+){3}|\[::1\]|0\.0\.0\.0)$/;

// A key sent over plain HTTP to another machine can be read on the way.
function warnPlainHttp(url, name) {
  const { protocol, hostname, host } = new URL(url);
  if (protocol === "http:" && !loopback.test(hostname)) {
    console.warn(`Warning: ${name} uses plain HTTP to ${host}, so its API key travels unencrypted. Use HTTPS beyond this machine.`);
  }
}

async function resolveFreeLLMConnection(opts, env, { guided = false, requireAddress = true } = {}) {
  const connection = opts.connection ?? (guided && !opts.url && !opts.port ? await promptSelect({
    title: "Where is FreeLLMAPI running?",
    options: [
      { label: "Local", value: "local" },
      { label: "Remote (configured server)", value: "remote" },
    ],
  }) : undefined);
  if (connection === "remote") {
    const address = opts.url ?? env.FREELLMAPI_REMOTE_URL?.trim();
    if (!address) throw new Error("Set FREELLMAPI_REMOTE_URL to your remote FreeLLMAPI server's HTTPS URL.");
    const baseUrl = await detectFreeLLMApiBaseUrl({ baseUrl: address, env });
    const { protocol, hostname } = new URL(baseUrl);
    if (hostname === "api.freellmapi.co") throw new Error("Use your FreeLLMAPI deployment URL for inference. api.freellmapi.co serves the catalog.");
    if (protocol !== "https:") throw new Error("Use an HTTPS URL for remote FreeLLMAPI.");
    return { baseUrl, remote: true };
  }
  let address;
  if (requireAddress || connection === "local") {
    // An explicit --port names the server, so the URL from the environment does not apply.
    address = opts.url || (opts.port ? "" : env.FREELLMAPI_URL?.trim() || env.FREELLMAPI_BASE_URL?.trim());
    if (!address && !opts.port && guided) {
      address = await promptText("FreeLLMAPI server URL (required): ", "", { secret: true });
    }
    if (!address && !opts.port) throw new Error("Provide the FreeLLMAPI server URL with --url or FREELLMAPI_URL.");
  } else {
    address = opts.url;
  }
  const baseUrl = await detectFreeLLMApiBaseUrl({ baseUrl: address, port: opts.port, env });
  warnPlainHttp(baseUrl, "FreeLLMAPI");
  return { baseUrl };
}

async function maybePickModels(resolved) {
  const items = resolved.flatMap((provider) => provider.groups.flatMap((group) => group.models.map((model) => ({
    label: `${group.label} · ${model.name}`, hint: model.id, value: `${group.id}/${model.id}`, checked: true,
  }))));
  if (items.length <= 1) return resolved;
  const mode = await promptSelect({
    title: `Enable all ${items.length} models?`,
    options: [{ label: "Enable all", value: "all" }, { label: "Select models individually", value: "pick" }],
  });
  if (mode === "all") return resolved;
  const ids = await promptMultiSelect({ title: "Select models", options: items });
  return filterResolvedProvidersByModelIds(resolved, ids);
}

function selectProviders(opts) {
  const custom = loadCustomProviders(opts.providerFiles);
  const defaultId = opts.command === "prune" && !opts.url && !opts.port && !opts.connection ? "opencode" : "freellmapi";
  const ids = opts.providers ? list(opts.providers.toLowerCase()) :
    (custom.size ? [...custom.keys()] : [defaultId]);
  return ids.map((id) => custom.get(id) ?? getProvider(id));
}

async function buildPruneRules(providers, opts, env) {
  const rules = await Promise.all(providers.map(async (provider) => {
    if (provider.id === "opencode") {
      const directory = await fetchOpenCodeDirectory();
      const available = Object.fromEntries(Object.entries(directory).map(([key, values]) => [key, new Set(values.map(({ id }) => id))]));
      const allowed = opts.tiers ? normalizeOpenCodeTiers(opts.tiers) : ["free", "go", "payg"];
      return [provider.id, (groupId, id) => {
        const group = OPEN_CODE_GROUPS.find((entry) => entry.id === groupId);
        return group && allowed.includes(group.tier) && !available[group.channel].has(id);
      }];
    }
    const keyOptions = { ...opts, noSaveKey: true, nonInteractive: true };
    if (provider.id === "freellmapi") {
      const { baseUrl, remote } = await resolveFreeLLMConnection(opts, env, { requireAddress: false });
      const credential = remote ? remoteFreeLLMCredentials(baseUrl) : provider;
      const tokenUrl = isFreeLLMTokenUrl(baseUrl);
      const { apiKey } = tokenUrl ? {} : await resolveProviderApiKey(credential, keyOptions, env);
      const data = await fetchFreeLLMModelRows(baseUrl, { apiKey });
      const virtual = loadCatalog("freellmapi-catalog.json", env).strategies;
      const ids = new Set([...data, ...virtual].map(({ id }) => id));
      const endpoints = new Set([baseUrl, `${baseUrl}/chat/completions`]);
      if (tokenUrl) endpoints.add(`{file:${freeLLMProjectUrlFile(baseUrl, env)}}`);
      return [provider.id, (_group, id, url) => endpoints.has(url) && !ids.has(id)];
    }
    const { apiKey } = await resolveProviderApiKey(provider, { ...keyOptions, optional: !provider.requiresKey }, env);
    const ids = await provider.availability({ apiKey });
    return [provider.id, (_group, id, url) => {
      const base = url?.replace(/\/(?:chat\/completions|responses|messages)$/, "");
      return (provider.ownsEndpoint(url) || provider.ownsEndpoint(base) || provider.ownsEndpoint(`${base}/v1`)) && !ids.has(id);
    }];
  }));
  return new Map(rules);
}

function planDefaultModel(selection, plans, env) {
  const options = plans.find(({ targetId }) => targetId === "copilot-cli")?.selection ?? [];
  const matches = options.filter((entry) => entry.selection === selection || entry.id === selection);
  if (matches.length !== 1) throw new Error("Default model unavailable or ambiguous. Specify <group>/<model> and include Copilot in the targets.");
  const [{ selection: selected }] = matches;
  const snapshot = readSnapshot(path.join(getCopilotDir(env), "settings.json"));
  const existing = parseSnapshot(snapshot, {});
  if (!existing || typeof existing !== "object" || Array.isArray(existing)) throw new Error(`Invalid format in ${snapshot.path}`);
  const { modelProviderId, ...settings } = existing;
  return { write: jsonWrite(snapshot, { ...settings, model: selected }), selected };
}

function planRetiredCopilotDefaults(plans, env) {
  const plan = plans.find(({ targetId }) => targetId === "copilot-cli");
  if (!plan?.removed.length) return null;
  const snapshot = readSnapshot(path.join(getCopilotDir(env), "settings.json"));
  if (!snapshot.content) return null;
  const settings = parseSnapshot(snapshot);
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) throw new Error(`Invalid format in ${snapshot.path}`);
  const removed = [];
  const retained = new Set(plan.modelSelections);
  for (const [modelKey, providerKey] of [["model", "modelProviderId"], ["planModel", "planModelProviderId"]]) {
    const selected = settings[providerKey] ? `${settings[providerKey]}/${settings[modelKey]}` : settings[modelKey];
    if (plan.removed.includes(selected) && !retained.has(selected)) {
      removed.push(selected);
      delete settings[modelKey];
      delete settings[providerKey];
    }
  }
  return removed.length ? { write: jsonWrite(snapshot, settings), removed } : null;
}

export async function runCli(argv = process.argv.slice(2), env = process.env, { home } = {}) {
  const opts = parseCliArgs(argv);
  if (opts.help || opts.command === "help") return console.log(USAGE);
  if (opts.version) {
    const manifest = fs.readFileSync(new URL("../package.json", import.meta.url), "utf8");
    return console.log(JSON.parse(manifest).version);
  }
  if (opts.command === "catalog") return cmdCatalog(opts, env);
  if (opts.command === "backup") {
    const allowed = ["command", "providerFiles", "positional", "dryRun", "apply"];
    if (opts.positional.length !== 1 || opts.providerFiles.length
      || opts.dryRun && opts.apply || Object.keys(opts).some((key) => !allowed.includes(key))) {
      throw new Error("Use backup <file> [--apply | --dry-run].");
    }
    const result = backupConfiguration(opts.positional[0], { apply: opts.apply });
    console.log(result.backupPath ? `Backup: ${result.backupPath}` : `Backup preview: ${result.path} · add --apply to copy`);
    return result;
  }
  if (opts.command === "restore") {
    const allowed = ["command", "providerFiles", "positional", "dryRun", "apply", "projectDir", "vscodePath"];
    if (opts.positional.length > 1 || opts.providerFiles.length
      || opts.dryRun && opts.apply || Object.keys(opts).some((key) => !allowed.includes(key))) {
      throw new Error("Use restore [client | backup-file] [--apply | --dry-run].");
    }
    const result = restoreConfiguration({
      selection: opts.positional[0], projectDir: opts.projectDir, vscodePath: opts.vscodePath, env, home, apply: Boolean(opts.apply),
    });
    if (result.unavailable) console.log("No previous AgentModelKit configuration was found for this project or user profile.");
    else if (result.alreadyRestored) console.log("The selected configuration is already restored.");
    else {
      console.log(result.dryRun ? "Restore preview" : "Configuration restored");
      for (const { path, action, backup, kept } of result.actions) {
        console.log(`  ${action} ${path}${backup ? ` from ${backup}` : ""}`);
        if (!result.dryRun && kept) console.log(`  Kept: ${kept}`);
      }
      if (result.dryRun) console.log("Nothing was written. Add --apply to restore. Every replaced file is kept as a copy.");
    }
    return result;
  }
  if (opts.command === "rollback") {
    const allowed = ["command", "providerFiles", "positional", "vscodePath", "dryRun", "apply"];
    if (opts.positional.length !== 1 || opts.positional[0] !== "vscode" || opts.providerFiles.length
      || opts.dryRun && opts.apply || Object.keys(opts).some((key) => !allowed.includes(key))) {
      throw new Error("Use rollback vscode [--vscode-path <file>] [--apply | --dry-run].");
    }
    const file = opts.vscodePath ?? getVSCodeChatModelsPath(process.platform, env);
    const result = rollbackVSCodeWithHistory(file, { apply: opts.apply, env });
    console.log(`[vscode] ${result.dryRun ? "rollback preview" : "profile configuration restored"} · ${result.path}`);
    for (const { path, action } of result.actions) console.log(`  ${action} ${path}`);
    if (result.dryRun) console.log("Run the same command with --apply instead of --dry-run to restore these files.");
    else {
      for (const backup of result.backups) console.log(`Backup: ${backup}`);
      console.log("Use VS Code's account and model menus to check your subscription and active model.");
    }
    return result;
  }
  if (opts.command === "key") {
    if (opts.positional.length !== 1) throw new Error("Specify the provider name.");
    process.stdout.write(readSavedKey(opts.positional[0], env));
    return;
  }
  if (opts.positional.length) throw new Error(`Unexpected argument: ${opts.positional[0]}`);
  if (opts.command === "list") return cmdList();
  if (opts.command === "doctor") return cmdDoctor(env, opts.projectDir, opts.vscodePath);

  const prune = opts.command === "prune";
  if (opts.inlineKey) throw new Error("Use the VS Code model manager to store the key in the editor. Copilot CLI receives apiKey automatically.");
  if (opts.apply && !prune) throw new Error("--apply is available only with backup, restore, prune or rollback.");
  if (opts.url && opts.port) throw new Error("Choose --url or --port.");
  if (opts.connection && !["local", "remote"].includes(opts.connection)) throw new Error("Use --connection local or remote.");
  if (opts.connection === "remote" && opts.port) throw new Error("Use --url or FREELLMAPI_REMOTE_URL for remote FreeLLMAPI.");
  if (opts.key && opts.keyFile) throw new Error("Choose --key or --key-file.");
  if (opts.powerful && opts.models) throw new Error("Choose --powerful or --models.");
  if (opts.defaultModel && opts.noDefaultModel) throw new Error("Choose --default-model or --no-default-model.");
  if (prune && (opts.replace || opts.models || opts.powerful || opts.defaultModel ||
      opts.freellmapiMode || opts.live || (opts.apply && opts.dryRun))) {
    throw new Error("Use prune with --providers and --targets. Add --apply to save changes. See --help.");
  }
  const interactive = !opts.yes && !prune && process.stdin.isTTY && process.stdout.isTTY;
  const providerCommand = providerCommands.has(opts.command);
  const guided = interactive && (providerCommand || (!opts.url && !opts.providers && !opts.providerFiles.length));
  if (guided) await gatherInteractiveConfig(opts);
  const configureCredentials = guided || providerCommand || Boolean(opts.connection);
  const targetIds = normalizeTargets(opts.targets);
  if (opts.projectDir && !targetIds.includes("opencode")) throw new Error("--project-dir requires the opencode target.");
  if (opts.vscodePath && !targetIds.includes("vscode")) throw new Error("--vscode-path requires the vscode target.");
  if (opts.key && opts.noSaveKey && targetIds.includes("opencode")) {
    throw new Error("Use --key-file or a provider environment variable with --no-save-key for OpenCode.");
  }
  const providers = selectProviders(opts);
  for (const { id, requiresKey, baseUrl } of providers) if (requiresKey && baseUrl) warnPlainHttp(baseUrl, id);
  if ((opts.key || opts.keyFile) && providers.length > 1) throw new Error("Use provider-specific environment variables when selecting multiple providers.");
  const providerIds = providers.map(({ id }) => id);
  if (opts.tiers && !providerIds.includes("opencode")) throw new Error("--tiers applies to OpenCode.");
  if (!prune && opts.tiers && normalizeOpenCodeTiers(opts.tiers).every((tier) => tier === "free")) {
    throw new Error("OpenCode Free is restricted to OpenCode itself. Use freellmapi, go or payg.");
  }
  if ((opts.url || opts.port || opts.connection || opts.freellmapiMode) && !providerIds.includes("freellmapi")) throw new Error("Select freellmapi to use server options.");
  const dryRun = Boolean(opts.dryRun || (prune && !opts.apply));
  const config = {
    dryRun, apiKeys: new Map(), vscodeApiKeys: new Map(), projectKeyRefs: new Map(),
    projectDefaultKeyRefs: new Map(), projectUrlRefs: new Map(), projectDir: opts.projectDir,
    vscodePath: opts.vscodePath,
  };
  const freeLLM = !prune && providerIds.includes("freellmapi")
    ? await resolveFreeLLMConnection(opts, env, { guided })
    : null;
  const freeLLMUrl = freeLLM?.baseUrl;
  const freeLLMToken = freeLLMUrl && isFreeLLMTokenUrl(freeLLMUrl);
  const credentialProvider = (provider) =>
    provider.id === "freellmapi" && freeLLM?.remote ? remoteFreeLLMCredentials(freeLLMUrl) : provider;
  const keyWrites = [];
  const keys = new Map();
  async function getKey(provider, discovering = false) {
    if (!provider.requiresKey) return {};
    if (!keys.has(provider.id)) {
      keys.set(provider.id, await resolveProviderApiKey(credentialProvider(provider), {
        ...opts, noSaveKey: opts.noSaveKey || dryRun, deferWrite: true,
        optional: dryRun && !discovering, nonInteractive: !interactive,
      }, env));
    }
    return keys.get(provider.id);
  }
  let resolved = [];
  if (prune) config.prune = await buildPruneRules(providers, opts, env);
  else {
    for (const provider of providers) {
      const discovering = (provider.id === "freellmapi" && (opts.freellmapiMode === "ready" || opts.live) && !opts.powerful) ||
        (opts.live && provider.id.startsWith("custom-"));
      const urlAuthenticated = provider.id === "freellmapi" && freeLLMToken;
      const { apiKey } = discovering && !urlAuthenticated ? await getKey(provider, true) : {};
      const tiers = opts.tiers ?? (opts.powerful && provider.id === "opencode" ? "all" : provider.defaultTiers);
      resolved.push(await provider.resolve({
        tiers, baseUrl: provider.id === "freellmapi" ? freeLLMUrl : undefined, mode: opts.freellmapiMode, apiKey,
        live: opts.live, powerful: opts.powerful, env,
      }));
    }
    if (opts.models) resolved = filterResolvedProvidersByModelIds(resolved, opts.models);
    else if (guided && !opts.powerful) resolved = await maybePickModels(resolved);
    resolved = resolved.filter((provider) => provider.groups.length);
    if (!resolved.length) throw new Error("No models selected.");
    if (opts.replace) config.replace = new Set(resolved.map(({ providerId }) => providerId));
    const required = configureCredentials || targetIds.includes("copilot-cli") || opts.key || opts.keyFile;
    for (const { providerId } of resolved) {
      const provider = providers.find(({ id }) => id === providerId);
      if (providerId === "freellmapi" && freeLLMToken) {
        if (targetIds.includes("opencode")) {
          const file = freeLLMProjectUrlFile(freeLLMUrl, env);
          config.projectUrlRefs.set(providerId, `{file:${file}}`);
          config.projectKeyRefs.set(providerId, null);
          if (!dryRun) keyWrites.push(planKeyFile(file, freeLLMUrl));
        }
        continue;
      }
      if (targetIds.includes("opencode") && provider.requiresKey) {
        config.projectDefaultKeyRefs.set(providerId, `{env:${credentialProvider(provider).envVar}}`);
      }
      if (!required && !keys.has(providerId)) continue;
      const key = await getKey(provider);
      if (!key.apiKey) continue;
      config.apiKeys.set(providerId, key.apiKey);
      if (configureCredentials && targetIds.includes("vscode")) config.vscodeApiKeys.set(providerId, key.apiKey);
      if (key.write) keyWrites.push(key.write);
      if (targetIds.includes("opencode") && configureCredentials && key.source === "prompt" && opts.noSaveKey) {
        throw new Error("Use --key-file or a provider environment variable with --no-save-key for OpenCode.");
      }
      if (targetIds.includes("opencode") && provider.requiresKey) {
        let reference = config.projectDefaultKeyRefs.get(providerId);
        if (opts.keyFile || key.write || key.source === "saved-key") {
          const file = path.resolve(opts.keyFile ?? key.keyFilePath);
          if (file.includes("}")) throw new Error("OpenCode key file paths cannot contain a closing brace.");
          reference = `{file:${file}}`;
        }
        config.projectKeyRefs.set(providerId, reference);
      }
    }
  }
  const plans = targetIds.map((id) => TARGETS[id].plan(resolved, config, env));
  const defaultModel = opts.defaultModel ? planDefaultModel(opts.defaultModel, plans, env) : null;
  const clearedDefault = defaultModel ? null : planRetiredCopilotDefaults(plans, env);
  const operation = { operation: randomUUID(), at: Date.now() };
  const settingWrite = (defaultModel ?? clearedDefault)?.write;
  const writes = plans.flatMap((plan) => {
    const files = plan.targetId === "copilot-cli" && settingWrite ? [...plan.writes, settingWrite] : plan.writes;
    return dryRun ? files : withRestoreHistory(plan, files, env, operation);
  });
  writes.push(...keyWrites);
  const outcomes = dryRun ? [] : commitWrites(writes);
  const results = plans.map((plan) => describeApply(plan, dryRun, outcomes));
  for (const result of results) {
    const action = dryRun ? "dry run" : result.changed ? "updated" : "no changes";
    const summary = prune ? `${result.removed.length} removal(s)` : `${result.modelCount} selected model(s)`;
    console.log(`[${result.targetId}] ${action} · ${summary} · ${result.path}`);
    for (const model of result.removed) console.log(`  - ${model}`);
  }
  for (const outcome of outcomes) if (outcome.backupPath) console.log(`Backup: ${outcome.backupPath}`);
  if (clearedDefault) console.log(`Cleared Copilot selections: ${clearedDefault.removed.join(", ")}`);
  if (!dryRun && targetIds.includes("vscode") && resolved.some((provider) =>
    !config.vscodeApiKeys.has(provider.providerId) && provider.groups.some((group) => group.vscodeSecretId))) {
    console.log("[vscode] Use Chat: Manage Language Models to enter keys in the editor.");
  }
  if (!dryRun && targetIds.includes("opencode") && !prune) {
    console.log("[opencode] Open this project in OpenCode and choose an AgentModelKit model with /models.");
  }
  if (defaultModel) console.log(`${dryRun ? "Planned default model" : "Default model set"}: ${defaultModel.selected}`);
  return results;
}
