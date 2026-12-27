import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { verify } from "node:crypto";
import { fileURLToPath } from "node:url";
import { buildOpenCodeCatalog, fetchOpenCodeDirectory, OPEN_CODE_GROUPS, readBody, request } from "./opencode.mjs";
import { commitWrites, jsonWrite, readSnapshot } from "../utils/json.mjs";

export const bundledDir = fileURLToPath(new URL("../../data/", import.meta.url));
const OPEN_CODE = "opencode-catalog.json";
const FREE_LLM = "freellmapi-catalog.json";
const FREE_LLM_URL = "https://api.freellmapi.co/v1/latest";
const FREE_LLM_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAq9yv4+3EeyMHKsfVYBhkcz1lYgIXSUeHNnN6tNgYX3k=
-----END PUBLIC KEY-----`;

export function getCatalogDir(env = process.env) {
  return path.resolve(env.AGENTMODELKIT_CATALOG_DIR ||
    path.join(env.XDG_CACHE_HOME || path.join(os.homedir(), ".cache"), "agentmodelkit", "catalogs"));
}

function readCatalog(dir, filename) {
  return JSON.parse(fs.readFileSync(path.join(dir, filename), "utf8"));
}

export function loadCuration() {
  return readCatalog(bundledDir, "curation.json");
}

export function loadCatalog(filename, env = process.env) {
  try {
    const data = readCatalog(getCatalogDir(env), filename);
    // A cache changed by hand can be valid JSON without the lists every command reads.
    const complete = filename === OPEN_CODE
      ? OPEN_CODE_GROUPS.every(({ id }) => Array.isArray(data?.groups?.[id]))
      : Array.isArray(data?.strategies) && Array.isArray(data.models);
    if (!complete) throw new Error(`Incomplete catalog: ${filename}`);
    return data;
  } catch (error) {
    if (error.code !== "ENOENT") throw new Error(`Invalid cache in ${getCatalogDir(env)}. Run catalog update.`, { cause: error });
    return readCatalog(bundledDir, filename);
  }
}

export async function fetchFreeLLMCatalog(previous, fetchImpl) {
  const response = await request(FREE_LLM_URL, { signal: AbortSignal.timeout(15000), redirect: "error" }, fetchImpl);
  if (!response.ok) throw new Error(`FreeLLMAPI catalog: HTTP ${response.status}`);
  const bytes = await readBody(response, FREE_LLM_URL);
  const signature = response.headers.get("x-catalog-signature");
  if (!signature || !verify(null, bytes, FREE_LLM_PUBLIC_KEY, Buffer.from(signature, "base64"))) {
    throw new Error("Invalid signature for the FreeLLMAPI monthly catalog.");
  }
  const payload = JSON.parse(bytes.toString("utf8"));
  if (payload.tier !== "monthly" || !/^\d{4}\.\d{2}\.\d{2}/.test(payload.version) ||
      !Array.isArray(payload.models) || !payload.models.length ||
      payload.models.some((row) => !row?.platform || !row.modelId || typeof row.enabled !== "boolean")) {
    throw new Error("Invalid FreeLLMAPI monthly catalog.");
  }
  return {
    sourceUrls: [FREE_LLM_URL, "https://github.com/tashfeenahmed/freellmapi"],
    upstreamVersion: payload.version,
    strategies: previous.strategies,
    router: previous.router,
    models: payload.models.map((row) => ({
      platform: row.platform,
      id: row.modelId,
      name: row.displayName,
      enabled: row.enabled,
      size: row.sizeLabel,
      contextWindow: row.contextWindow,
      toolCalling: row.supportsTools === true,
      vision: row.supportsVision === true,
    })),
  };
}

function stamp(previous, next) {
  const { updatedAt, ...previousData } = previous;
  return {
    ...next,
    updatedAt: JSON.stringify(previousData) === JSON.stringify(next) ? updatedAt : new Date().toISOString().slice(0, 10),
  };
}

export function catalogSource(source = "all") {
  if (!["all", "opencode", "freellmapi"].includes(source)) {
    throw new Error("Invalid source. Use opencode, freellmapi or all.");
  }
  return source;
}

export async function refreshCatalogs({
  dir = getCatalogDir(), source = "all", dryRun = false, fetchImpl = globalThis.fetch,
} = {}) {
  catalogSource(source);
  const files = source === "all" ? [OPEN_CODE, FREE_LLM] : [source === "opencode" ? OPEN_CODE : FREE_LLM];
  const plans = await Promise.all(files.map(async (file) => {
    const snapshot = readSnapshot(path.join(dir, file));
    // A refresh can recover a damaged cache using the bundled catalog as its baseline.
    let previous = readCatalog(bundledDir, file);
    if (snapshot.content !== null) {
      try {
        previous = JSON.parse(snapshot.content);
      } catch {
        // Keep the bundled baseline.
      }
    }
    const data = file === OPEN_CODE
      ? buildOpenCodeCatalog(await fetchOpenCodeDirectory(fetchImpl))
      : await fetchFreeLLMCatalog(readCatalog(bundledDir, file), fetchImpl);
    return jsonWrite(snapshot, stamp(previous ?? {}, data), { mode: dir === bundledDir ? 0o644 : 0o600 });
  }));
  // The catalogs are public data, and the bundled ones are tracked in this repository.
  const results = dryRun ? plans : commitWrites(plans, { gitIgnore: false });
  return results.map((result) => ({
    path: result.path,
    changed: result.changed,
    backupPath: result.backupPath,
  }));
}

export function validateBundledCatalogs() {
  const opencode = readCatalog(bundledDir, OPEN_CODE);
  const freellmapi = readCatalog(bundledDir, FREE_LLM);
  const curation = loadCuration();
  for (const { id, channel } of OPEN_CODE_GROUPS) {
    const ids = opencode.groups[id].map((model) => model.id);
    if (new Set(ids).size !== ids.length || ids.some((modelId) => !opencode.availableIds[channel].includes(modelId))) {
      throw new Error(`Invalid group: ${id}`);
    }
  }
  if (!freellmapi.strategies.some(({ id }) => id === freellmapi.router) || !freellmapi.models.length) {
    throw new Error("Incomplete FreeLLMAPI catalog.");
  }
  if (curation.opencode.some((key) => {
    const [group, ...model] = key.split("/");
    return !opencode.groups[group]?.some(({ id }) => id === model.join("/"));
  }) || curation.freellmapi.some((id) => !freellmapi.strategies.some((model) => model.id === id))) {
    throw new Error("The curated selection references models missing from the package.");
  }
}
