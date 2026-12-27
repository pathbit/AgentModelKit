export const OPEN_CODE_SOURCES = {
  go: "https://opencode.ai/inference/go/v1/models",
  console: "https://opencode.ai/inference/v1/models",
};

export const OPEN_CODE_GROUPS = [
  { id: "opencode-go", label: "OpenCode Go", tier: "go", channel: "go" },
  { id: "opencode-free-go", label: "OpenCode Free", tier: "free", channel: "go" },
  { id: "opencode-free-console", label: "OpenCode Free (Console)", tier: "free", channel: "console" },
  { id: "opencode-payg", label: "OpenCode PAYG", tier: "payg", channel: "console" },
];

const apiPaths = {
  "chat-completions": "openai/v1",
  responses: "openai/v1",
  messages: "anthropic/v1",
};

export function openCodeBaseUrl(channel, apiType) {
  return `https://opencode.ai/inference/${channel === "go" ? "go/" : ""}${apiPaths[apiType]}`;
}

// The menu and the removal list print IDs and names, and a control character there would drive the terminal.
const CONTROL = /[\x00-\x1f\x7f-\x9f]/;

export function displayName(name, id) {
  return typeof name === "string" && name.trim() && !CONTROL.test(name) ? name : id;
}

export function modelRows(payload, source) {
  if (!Array.isArray(payload?.data) || payload.data.length === 0 ||
      payload.has_more || payload.next || payload.next_cursor ||
      payload.data.some((row) => typeof row?.id !== "string" || !row.id.trim() || CONTROL.test(row.id)) ||
      new Set(payload.data.map((row) => row.id)).size !== payload.data.length) {
    throw new Error(`Missing, incomplete or invalid model list: ${source}`);
  }
  return payload.data;
}

// fetch reports a refused connection, an unknown host or a redirect only as "fetch failed" and keeps the
// reason in `cause`, which the CLI does not print. The message carries the host and that reason.
export async function request(url, options, fetchImpl = globalThis.fetch) {
  try {
    return await fetchImpl(url, options);
  } catch (error) {
    throw new Error(`Could not reach ${new URL(url).host}: ${error.cause?.message || error.message}`, { cause: error });
  }
}

const MAX_RESPONSE_BYTES = 16 * 1024 * 1024;

// The timeout limits the wait. This limits the memory, since a server can send a body of any size before the timeout.
export async function readBody(response, url) {
  const chunks = [];
  let size = 0;
  try {
    for await (const chunk of response.body ?? []) {
      size += chunk.length;
      if (size > MAX_RESPONSE_BYTES) throw new Error(`the response is larger than ${MAX_RESPONSE_BYTES / 1024 / 1024} MiB`);
      chunks.push(chunk);
    }
  } catch (error) {
    throw new Error(`Could not read the response from ${new URL(url).host}: ${error.message}`, { cause: error });
  }
  return Buffer.concat(chunks);
}

export async function fetchModelRows(url, { apiKey, fetchImpl = globalThis.fetch } = {}) {
  const response = await request(url, {
    signal: AbortSignal.timeout(12000),
    redirect: "error",
    headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
  }, fetchImpl);
  if (!response.ok) throw new Error(`HTTP ${response.status} while querying ${new URL(url).host}`);
  const body = await readBody(response, url);
  let payload;
  try {
    payload = JSON.parse(body.toString("utf8"));
  } catch (error) {
    throw new Error(`${new URL(url).host} did not return a JSON model list.`, { cause: error });
  }
  return modelRows(payload, url);
}

function normalizeModel(row, channel) {
  const native = [row.recommended_api, ...Object.keys(apiPaths)].find(
    (protocol) => Object.hasOwn(apiPaths, protocol) &&
      row.api?.[protocol]?.base_url === openCodeBaseUrl(channel, protocol)
  );
  if (row.type !== "chat" || !Object.keys(row.api ?? {}).length) return null;
  // OpenCode can translate chat requests when the native API is Gemini.
  const apiType = native ?? "chat-completions";
  const context = row.limit?.context;
  const maxOutputTokens = row.limit?.input === undefined && row.limit?.output >= context
    ? Math.floor(context / 4) : row.limit?.output;
  const maxInputTokens = row.limit?.input ?? context - maxOutputTokens;
  if (![maxInputTokens, maxOutputTokens].every((n) => Number.isSafeInteger(n) && n > 0)) return null;
  return {
    id: row.id,
    name: displayName(row.name, row.id),
    apiType,
    toolCalling: row.capabilities?.tools?.supported === true,
    vision: row.modalities?.input?.some((item) => item.startsWith("image/")) ?? false,
    reasoning: row.capabilities?.reasoning?.supported === true,
    reasoningEfforts: row.capabilities?.reasoning?.effort ?? [],
    maxInputTokens,
    maxOutputTokens,
  };
}

export async function fetchOpenCodeDirectory(fetchImpl = globalThis.fetch) {
  const [go, console] = await Promise.all(Object.values(OPEN_CODE_SOURCES).map(
    (url) => fetchModelRows(url, { fetchImpl })
  ));
  if (![go, console].every((rows) => rows.some((row) => row.type === "chat" &&
      Number.isFinite(row.cost?.text?.input?.price) && Number.isFinite(row.cost?.text?.output?.price)))) {
    throw new Error("OpenCode returned no chat catalog with valid pricing.");
  }
  return { go, console };
}

export function buildOpenCodeCatalog(directory) {
  const groups = Object.fromEntries(OPEN_CODE_GROUPS.map(({ id, tier, channel }) => [
    id,
    directory[channel].filter((row) => {
      const input = row.cost?.text?.input?.price;
      const output = row.cost?.text?.output?.price;
      if (![input, output].every((price) => Number.isFinite(price) && price >= 0)) return false;
      return tier === "free" ? input === 0 && output === 0 : input > 0 || output > 0;
    }).map((row) => normalizeModel(row, channel)).filter(Boolean).sort((a, b) => a.id.localeCompare(b.id)),
  ]));
  if (!Object.values(groups).some((models) => models.length)) {
    throw new Error("OpenCode returned no chat models with supported protocols.");
  }
  return {
    sourceUrls: Object.values(OPEN_CODE_SOURCES),
    groups,
    // The full presence list protects models omitted from curation or incompatible with a client.
    availableIds: Object.fromEntries(Object.entries(directory).map(
      ([channel, rows]) => [channel, rows.map(({ id }) => id).sort()]
    )),

  };
}
