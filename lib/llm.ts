import type { ContentEntry, ResolvedReading } from "./content";
import type {
  ForecastKind,
  HebrewPeriodSummary,
  WesternPeriodSummary,
} from "./forecast";
import type { ResolvedHebrewReading } from "./hebrewReading";
import {
  renderBirthData,
  renderChartData,
  renderHebrewPeriodData,
  renderLifeEventsData,
  renderMazalData,
  renderNumerologyCycles,
  renderNumerologyData,
  renderSynastryData,
  renderWesternPeriodData,
  type BirthData,
  type CivilDay,
  type LifeEventPromptItem,
} from "./promptData";
// Type-only: lib/synastry pulls in prisma, which this module must not load.
import type { SynastryData } from "./synastry";
import { LineBuffer, sseData } from "./sse";
import type {
  NumeroDerivation,
  StoredHebrewGematria,
  StoredMazal,
  WheelChart,
} from "./view-types";

/**
 * Optional LLM synthesis hook (PRD §5): a single combined reading per
 * snapshot pair, generated once and stored forever in the `reading` table.
 * OFF by default — the app is fully functional without it. Settings → AI
 * interpretations (lib/appSettings.ts, resolved in lib/llmConfig.ts) takes
 * precedence; without it the environment configures everything:
 *
 *   READING_LLM=off | ollama | api | anthropic     unset ⇒ off
 *   READING_LLM_MODEL=<model name>     required when not off
 *   READING_LLM_BASE_URL=<url>         ollama default http://localhost:11434;
 *                                      anthropic default https://api.anthropic.com;
 *                                      required for api
 *   READING_LLM_API_KEY=<key>          api and anthropic modes
 *
 * Suggested models per provider: lib/appSettingsMeta.ts.
 */

export class LlmUnavailableError extends Error {
  /** HTTP status of the provider's final response, when one arrived. */
  status?: number;
  constructor(message: string, cause?: unknown, status?: number) {
    super(message);
    this.name = "LlmUnavailableError";
    this.cause = cause;
    this.status = status;
  }
}

/** One turn of the ephemeral reading chat (lib/chat.ts). */
export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface LlmClient {
  readonly modelName: string;
  generate(prompt: string): Promise<string>;
  /**
   * Optional streaming generation: yields text deltas as the provider emits
   * them. Callers fall back to `generate()` when absent. `signal` aborts the
   * upstream request (e.g. the browser disconnected mid-stream).
   */
  generateStream?(prompt: string, signal?: AbortSignal): AsyncIterable<string>;
  /**
   * Optional streaming multi-turn chat with a system prompt — the reading
   * chat's transport. Replies are capped tighter than readings.
   */
  generateChat?(
    system: string,
    messages: ChatMessage[],
    signal?: AbortSignal,
  ): AsyncIterable<string>;
}

/** Generation knobs, overridable per deployment via the environment. */
export interface LlmTuning {
  /** Wall-clock budget for one call including transient-failure retries. */
  timeoutMs: number;
  /** Readings ask for ~400 words; the cap bounds a runaway completion. */
  maxTokens: number;
  /** Chat answers ask for ~150 words; a tighter cap bounds per-turn spend. */
  chatMaxTokens: number;
  temperature: number;
  /** What the client is being used for — rides along on usage reports. */
  feature?: string;
  /** Called with every reply's token counts (lib/llmConfig.ts wires it to
   *  the usage ledger; this module stays free of the database). */
  onUsage?: (event: LlmUsageEvent) => void;
}

/** One reply's token counts, as handed to `LlmTuning.onUsage`. */
export interface LlmUsageEvent {
  provider: string;
  model: string;
  kind: "generate" | "stream" | "chat";
  feature?: string;
  input?: number;
  output?: number;
  cacheRead?: number;
  cacheWrite?: number;
}

// The caps leave room for reasoning models (current Claude models always
// think; GPT-5 spends reasoning tokens) and for Hebrew output, which costs
// two to three times the tokens per word of English.
export const DEFAULT_LLM_TUNING: LlmTuning = {
  timeoutMs: 60_000,
  maxTokens: 4_000,
  chatMaxTokens: 1_500,
  temperature: 0.7,
};

function numFromEnv(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return raw !== undefined && raw !== "" && Number.isFinite(n) ? n : fallback;
}

export function llmTuningFromEnv(
  env: Record<string, string | undefined> = process.env,
): LlmTuning {
  return {
    timeoutMs: numFromEnv(env.READING_LLM_TIMEOUT_MS, DEFAULT_LLM_TUNING.timeoutMs),
    maxTokens: numFromEnv(env.READING_LLM_MAX_TOKENS, DEFAULT_LLM_TUNING.maxTokens),
    chatMaxTokens: numFromEnv(
      env.READING_LLM_CHAT_MAX_TOKENS,
      DEFAULT_LLM_TUNING.chatMaxTokens,
    ),
    temperature: numFromEnv(
      env.READING_LLM_TEMPERATURE,
      DEFAULT_LLM_TUNING.temperature,
    ),
  };
}

/** Provider token usage, logged per call — the app's only spend telemetry. */
interface LlmUsage {
  input?: number;
  output?: number;
  cacheRead?: number;
  cacheWrite?: number;
}

function asCount(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

function reportUsage(
  tuning: LlmTuning,
  provider: string,
  model: string,
  kind: "generate" | "stream" | "chat",
  usage: LlmUsage,
): void {
  console.log(`[llm] usage ${JSON.stringify({ provider, model, kind, ...usage })}`);
  try {
    tuning.onUsage?.({ provider, model, kind, feature: tuning.feature, ...usage });
  } catch {
    // Bookkeeping must never break a generation.
  }
}

// Transient provider failures worth retrying; 4xx (except timeout/rate-limit)
// are deterministic and fail fast — including the 400s the param-adaptation
// flow inspects.
const RETRYABLE_STATUSES = new Set([408, 429, 500, 502, 503, 529]);
const RETRY_MAX_ATTEMPTS = 3;
const RETRY_BASE_DELAY_MS = 500;
const RETRY_AFTER_CAP_MS = 20_000;

/** Parse a Retry-After header (delta-seconds or HTTP-date), capped. */
function retryAfterMs(res: Response): number | null {
  const raw = res.headers.get("retry-after");
  if (!raw) return null;
  const secs = Number(raw);
  if (Number.isFinite(secs) && secs >= 0) {
    return Math.min(secs * 1000, RETRY_AFTER_CAP_MS);
  }
  const at = Date.parse(raw);
  if (!Number.isNaN(at)) {
    return Math.min(Math.max(0, at - Date.now()), RETRY_AFTER_CAP_MS);
  }
  return null;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * POST with transient-failure retry: network errors and 408/429/5xx get up
 * to two more attempts with Retry-After-aware exponential backoff + jitter.
 * Retries cover only the window up to response headers — a streaming body is
 * never retried mid-read — and `timeoutMs` is the wall-clock budget for all
 * attempts together, preserving the original single-timeout semantics. The
 * caller's own abort (client disconnect) is never retried. The final
 * response is returned as-is; status handling stays with the caller.
 */
async function fetchWithRetry(
  url: string,
  body: unknown,
  headers: Record<string, string>,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<Response> {
  const started = Date.now();
  for (let attempt = 0; ; attempt++) {
    const timeout = AbortSignal.timeout(Math.max(1, timeoutMs - (Date.now() - started)));
    let res: Response | null = null;
    let failure: unknown = null;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body: JSON.stringify(body),
        signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
      });
    } catch (e) {
      failure = e;
      if (signal?.aborted) {
        throw new LlmUnavailableError(`LLM request to ${url} failed`, e);
      }
    }
    if (res && !RETRYABLE_STATUSES.has(res.status)) return res;

    const delay =
      (res ? retryAfterMs(res) : null) ??
      RETRY_BASE_DELAY_MS * 2 ** attempt + Math.random() * 250;
    const budgetLeft = timeoutMs - (Date.now() - started);
    if (attempt >= RETRY_MAX_ATTEMPTS - 1 || delay >= budgetLeft) {
      if (res) return res;
      throw new LlmUnavailableError(`LLM request to ${url} failed`, failure);
    }
    res?.body?.cancel().catch(() => {});
    await sleep(delay);
  }
}

/** Throw the caller-facing error for a non-ok provider response. */
async function throwForStatus(url: string, res: Response): Promise<never> {
  // Provider error bodies name the actual problem (bad key, unknown model,
  // quota); a bare status is undiagnosable.
  const detail = (await res.text().catch(() => "")).slice(0, 300);
  throw new LlmUnavailableError(
    `LLM request to ${url} returned ${res.status}${detail ? `: ${detail}` : ""}`,
    undefined,
    res.status,
  );
}

/**
 * POST and yield the response body's complete lines. Errors before the first
 * byte (bad key, unknown model) surface exactly like `post` failures so the
 * openai param-adaptation retry can inspect the message.
 */
async function* postLines(
  url: string,
  body: unknown,
  headers: Record<string, string>,
  timeoutMs: number,
  signal?: AbortSignal,
): AsyncGenerator<string> {
  const res = await fetchWithRetry(url, body, headers, timeoutMs, signal);
  if (!res.ok) await throwForStatus(url, res);
  if (!res.body) {
    throw new LlmUnavailableError(`LLM request to ${url} returned no body`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const lines = new LineBuffer();
  try {
    for (;;) {
      let chunk: ReadableStreamReadResult<Uint8Array>;
      try {
        chunk = await reader.read();
      } catch (e) {
        throw new LlmUnavailableError(`LLM stream from ${url} failed`, e);
      }
      if (chunk.done) break;
      for (const line of lines.push(decoder.decode(chunk.value, { stream: true }))) {
        yield line;
      }
    }
    const rest = lines.flush();
    if (rest !== null) yield rest;
  } finally {
    reader.releaseLock();
  }
}

async function post(
  url: string,
  body: unknown,
  headers: Record<string, string>,
  timeoutMs: number,
) {
  const res = await fetchWithRetry(url, body, headers, timeoutMs);
  if (!res.ok) await throwForStatus(url, res);
  return res.json() as Promise<Record<string, unknown>>;
}

/** Ollama's final NDJSON document carries the call's token counts. */
function ollamaUsage(json: {
  prompt_eval_count?: unknown;
  eval_count?: unknown;
}): LlmUsage {
  return {
    input: asCount(json.prompt_eval_count),
    output: asCount(json.eval_count),
  };
}

/** Ollama native API: POST {base}/api/generate, non-streaming. */
export function ollamaClient(
  baseUrl: string,
  model: string,
  tuning: LlmTuning = DEFAULT_LLM_TUNING,
): LlmClient {
  return {
    modelName: model,
    async generate(prompt) {
      const json = await post(
        `${baseUrl.replace(/\/$/, "")}/api/generate`,
        {
          model,
          prompt,
          stream: false,
          options: { num_predict: tuning.maxTokens, temperature: tuning.temperature },
        },
        {},
        tuning.timeoutMs,
      );
      if (typeof json.response !== "string" || json.response === "") {
        throw new LlmUnavailableError("Ollama returned no response text");
      }
      reportUsage(tuning, "ollama", model, "generate", ollamaUsage(json));
      return json.response;
    },
    async *generateStream(prompt, signal) {
      // Ollama streams NDJSON: one JSON document per line.
      const lines = postLines(
        `${baseUrl.replace(/\/$/, "")}/api/generate`,
        {
          model,
          prompt,
          stream: true,
          options: { num_predict: tuning.maxTokens, temperature: tuning.temperature },
        },
        {},
        tuning.timeoutMs,
        signal,
      );
      for await (const line of lines) {
        if (line.trim() === "") continue;
        let json: {
          response?: unknown;
          done?: unknown;
          prompt_eval_count?: unknown;
          eval_count?: unknown;
        };
        try {
          json = JSON.parse(line);
        } catch {
          continue;
        }
        if (typeof json.response === "string" && json.response !== "") {
          yield json.response;
        }
        if (json.done === true) {
          reportUsage(tuning, "ollama", model, "stream", ollamaUsage(json));
          return;
        }
      }
    },
    async *generateChat(system, messages, signal) {
      // Ollama's chat endpoint: system rides as the first message; NDJSON
      // deltas arrive under message.content.
      const lines = postLines(
        `${baseUrl.replace(/\/$/, "")}/api/chat`,
        {
          model,
          messages: [{ role: "system", content: system }, ...messages],
          stream: true,
          options: {
            num_predict: tuning.chatMaxTokens,
            temperature: tuning.temperature,
          },
        },
        {},
        tuning.timeoutMs,
        signal,
      );
      for await (const line of lines) {
        if (line.trim() === "") continue;
        let json: {
          message?: { content?: unknown };
          done?: unknown;
          prompt_eval_count?: unknown;
          eval_count?: unknown;
        };
        try {
          json = JSON.parse(line);
        } catch {
          continue;
        }
        const content = json.message?.content;
        if (typeof content === "string" && content !== "") yield content;
        if (json.done === true) {
          reportUsage(tuning, "ollama", model, "chat", ollamaUsage(json));
          return;
        }
      }
    },
  };
}

/**
 * OpenAI's newer models retire the legacy generation params (`max_tokens` →
 * `max_completion_tokens`; `temperature` fixed at the default), while many
 * OpenAI-compatible servers only accept the legacy names. Rather than
 * tracking model families, adapt to the provider's own 400: rename or drop
 * the param it complains about and let the caller retry. Null ⇔ the error
 * isn't a recognizable unsupported-parameter complaint.
 */
function adaptUnsupportedParam(
  body: Record<string, unknown>,
  message: string,
): Record<string, unknown> | null {
  if (!/unsupported/i.test(message)) return null;
  if (message.includes("'max_tokens'") && "max_tokens" in body) {
    const { max_tokens, ...rest } = body;
    return { ...rest, max_completion_tokens: max_tokens };
  }
  if (message.includes("'temperature'") && "temperature" in body) {
    const { temperature, ...rest } = body;
    return rest;
  }
  if (message.includes("'reasoning_effort'") && "reasoning_effort" in body) {
    const { reasoning_effort, ...rest } = body;
    return rest;
  }
  return null;
}

/**
 * OpenAI's reasoning models spend hidden reasoning tokens from the same
 * completion budget; for short prose, low effort leaves room for the answer.
 * Sent only to api.openai.com — compat servers may reject unknown params.
 */
function openAiReasoning(baseUrl: string, model: string): Record<string, unknown> {
  return /^https:\/\/api\.openai\.com/.test(baseUrl) &&
    /^(gpt-5|o[1-9])/.test(model) &&
    !/chat/.test(model)
    ? { reasoning_effort: "low" }
    : {};
}

/** OpenAI-compatible chat API — hosted providers and Ollama's compat mode. */
export function openAiCompatClient(
  baseUrl: string,
  model: string,
  apiKey: string,
  tuning: LlmTuning = DEFAULT_LLM_TUNING,
): LlmClient {
  return {
    modelName: model,
    async generate(prompt) {
      const url = `${baseUrl.replace(/\/$/, "")}/v1/chat/completions`;
      let body: Record<string, unknown> = {
        model,
        messages: [{ role: "user", content: prompt }],
        // Legacy names first — the broadly compatible baseline; newer OpenAI
        // models get their spelling via the adaptive retry below.
        max_tokens: tuning.maxTokens,
        temperature: tuning.temperature,
        ...openAiReasoning(baseUrl, model),
      };
      let json: Record<string, unknown>;
      // At most three adaptations (max_tokens rename, temperature and
      // reasoning_effort drops).
      for (let attempt = 0; ; attempt++) {
        try {
          json = await post(
            url,
            body,
            { authorization: `Bearer ${apiKey}` },
            tuning.timeoutMs,
          );
          break;
        } catch (e) {
          const adapted =
            e instanceof LlmUnavailableError && attempt < 3
              ? adaptUnsupportedParam(body, e.message)
              : null;
          if (!adapted) throw e;
          body = adapted;
        }
      }
      const usage = json.usage as
        | { prompt_tokens?: unknown; completion_tokens?: unknown }
        | undefined;
      if (usage) {
        reportUsage(tuning, "api", model, "generate", {
          input: asCount(usage.prompt_tokens),
          output: asCount(usage.completion_tokens),
        });
      }
      const choices = json.choices as
        | { message?: { content?: unknown } }[]
        | undefined;
      const content = choices?.[0]?.message?.content;
      if (typeof content !== "string" || content === "") {
        throw new LlmUnavailableError("LLM API returned no message content");
      }
      return content;
    },
    generateStream(prompt, signal) {
      return openAiSseStream(
        `${baseUrl.replace(/\/$/, "")}/v1/chat/completions`,
        {
          model,
          messages: [{ role: "user", content: prompt }],
          max_tokens: tuning.maxTokens,
          temperature: tuning.temperature,
          ...openAiReasoning(baseUrl, model),
          stream: true,
        },
        apiKey,
        tuning,
        "stream",
        signal,
      );
    },
    generateChat(system, messages, signal) {
      return openAiSseStream(
        `${baseUrl.replace(/\/$/, "")}/v1/chat/completions`,
        {
          model,
          messages: [{ role: "system", content: system }, ...messages],
          max_tokens: tuning.chatMaxTokens,
          temperature: tuning.temperature,
          ...openAiReasoning(baseUrl, model),
          stream: true,
        },
        apiKey,
        tuning,
        "chat",
        signal,
      );
    },
  };
}

/**
 * OpenAI-dialect SSE consumption shared by generateStream and generateChat.
 * Param adaptation applies only before the first byte: postLines fails fast
 * on a 400, so nothing has been emitted when we retry. Usage is logged when
 * the server volunteers it in a chunk (many compat servers don't, and
 * `stream_options.include_usage` is deliberately not sent — unknown params
 * 400 on strict compat servers and the adaptation loop only knows two
 * renames).
 */
async function* openAiSseStream(
  url: string,
  initialBody: Record<string, unknown>,
  apiKey: string,
  tuning: LlmTuning,
  kind: "stream" | "chat",
  signal?: AbortSignal,
): AsyncGenerator<string> {
  const model = String(initialBody.model ?? "");
  let usage: LlmUsage | null = null;
  const reportIfPresent = () => {
    if (usage) reportUsage(tuning, "api", model, kind, usage);
  };
  let body = initialBody;
  for (let attempt = 0; ; attempt++) {
    const iter = postLines(
      url,
      body,
      { authorization: `Bearer ${apiKey}` },
      tuning.timeoutMs,
      signal,
    )[Symbol.asyncIterator]();
    let result: IteratorResult<string>;
    try {
      result = await iter.next();
    } catch (e) {
      const adapted =
        e instanceof LlmUnavailableError && attempt < 3
          ? adaptUnsupportedParam(body, e.message)
          : null;
      if (!adapted) throw e;
      body = adapted;
      continue;
    }
    while (!result.done) {
      const data = sseData(result.value);
      if (data !== null) {
        if (data === "[DONE]") {
          reportIfPresent();
          return;
        }
        try {
          const json = JSON.parse(data) as {
            choices?: { delta?: { content?: unknown } }[];
            usage?: { prompt_tokens?: unknown; completion_tokens?: unknown };
          };
          if (json.usage) {
            usage = {
              input: asCount(json.usage.prompt_tokens),
              output: asCount(json.usage.completion_tokens),
            };
          }
          const delta = json.choices?.[0]?.delta?.content;
          if (typeof delta === "string" && delta !== "") yield delta;
        } catch {
          // Ignore malformed keep-alive/other lines.
        }
      }
      result = await iter.next();
    }
    reportIfPresent();
    return;
  }
}

/**
 * Anthropic Messages API: POST {base}/v1/messages. Current Claude models
 * reject the `temperature` parameter, so it is omitted entirely (the API
 * default applies). Safety classifiers can decline a request with a 200 and
 * `stop_reason: "refusal"` — surfaced as unavailability, matching the other
 * clients' empty-response handling.
 */
export function anthropicClient(
  baseUrl: string,
  model: string,
  apiKey: string,
  tuning: LlmTuning = DEFAULT_LLM_TUNING,
): LlmClient {
  return {
    modelName: model,
    async generate(prompt) {
      const json = await post(
        `${baseUrl.replace(/\/$/, "")}/v1/messages`,
        {
          model,
          max_tokens: tuning.maxTokens,
          ...anthropicEffort(model),
          messages: [{ role: "user", content: prompt }],
        },
        anthropicHeaders(apiKey),
        tuning.timeoutMs,
      );
      const usage = json.usage as Record<string, unknown> | undefined;
      if (usage) {
        reportUsage(tuning, "anthropic", model, "generate", anthropicUsage(usage));
      }
      if (json.stop_reason === "refusal") {
        throw new LlmUnavailableError("Anthropic declined the request (refusal)");
      }
      const blocks = json.content as { type?: unknown; text?: unknown }[] | undefined;
      const text = (blocks ?? [])
        .filter((b) => b.type === "text" && typeof b.text === "string")
        .map((b) => b.text as string)
        .join("");
      if (text === "") {
        throw new LlmUnavailableError("Anthropic returned no text content");
      }
      return text;
    },
    generateStream(prompt, signal) {
      return anthropicSseStream(
        `${baseUrl.replace(/\/$/, "")}/v1/messages`,
        {
          model,
          max_tokens: tuning.maxTokens,
          ...anthropicEffort(model),
          messages: [{ role: "user", content: prompt }],
          stream: true,
        },
        apiKey,
        tuning,
        "stream",
        signal,
      );
    },
    generateChat(system, messages, signal) {
      return anthropicSseStream(
        `${baseUrl.replace(/\/$/, "")}/v1/messages`,
        {
          model,
          max_tokens: tuning.chatMaxTokens,
          ...anthropicEffort(model),
          // Cache breakpoint on the system block: every chat turn re-sends
          // the full chart + stored reading, so turn 2+ reads the prefix at
          // the cached-input rate. Below-minimum prompts silently skip
          // caching — never an error.
          system: [
            { type: "text", text: system, cache_control: { type: "ephemeral" } },
          ],
          messages,
          stream: true,
        },
        apiKey,
        tuning,
        "chat",
        signal,
      );
    },
  };
}

/**
 * Request headers for the Messages API. The direct-browser-access header is
 * what lets the offline mobile build (no server: requests leave the WebView
 * itself) pass Anthropic's CORS check; server-side it is inert.
 */
function anthropicHeaders(apiKey: string): Record<string, string> {
  return {
    "x-api-key": apiKey,
    "anthropic-version": "2023-06-01",
    "anthropic-dangerous-direct-browser-access": "true",
  };
}

/**
 * Claude 5-family models always think, and their thinking spends the same
 * `max_tokens` budget as the answer. Readings and chat are short prose, so
 * low effort keeps the thinking small; older models reject the parameter.
 */
function anthropicEffort(model: string): Record<string, unknown> {
  return /^claude-(opus|sonnet|haiku|fable|mythos)-5/.test(model)
    ? { output_config: { effort: "low" } }
    : {};
}

/** Map Anthropic's usage field names to the log's compact ones. */
function anthropicUsage(usage: Record<string, unknown>): LlmUsage {
  return {
    input: asCount(usage.input_tokens),
    output: asCount(usage.output_tokens),
    cacheRead: asCount(usage.cache_read_input_tokens),
    cacheWrite: asCount(usage.cache_creation_input_tokens),
  };
}

/** Anthropic-dialect SSE consumption shared by generateStream and generateChat. */
async function* anthropicSseStream(
  url: string,
  body: Record<string, unknown>,
  apiKey: string,
  tuning: LlmTuning,
  kind: "stream" | "chat",
  signal?: AbortSignal,
): AsyncGenerator<string> {
  const model = String(body.model ?? "");
  // message_start carries input/cache counts; message_delta the output count.
  let usage: LlmUsage = {};
  const lines = postLines(
    url,
    body,
    anthropicHeaders(apiKey),
    tuning.timeoutMs,
    signal,
  );
  for await (const line of lines) {
    const data = sseData(line);
    if (data === null) continue;
    let json: {
      type?: unknown;
      message?: { usage?: Record<string, unknown> };
      usage?: Record<string, unknown>;
      delta?: { type?: unknown; text?: unknown; stop_reason?: unknown };
      error?: { message?: unknown };
    };
    try {
      json = JSON.parse(data);
    } catch {
      continue;
    }
    switch (json.type) {
      case "message_start":
        if (json.message?.usage) {
          usage = { ...usage, ...anthropicUsage(json.message.usage) };
        }
        break;
      case "content_block_delta":
        if (
          json.delta?.type === "text_delta" &&
          typeof json.delta.text === "string" &&
          json.delta.text !== ""
        ) {
          yield json.delta.text;
        }
        break;
      case "message_delta":
        if (json.usage) {
          usage.output = asCount(json.usage.output_tokens) ?? usage.output;
        }
        if (json.delta?.stop_reason === "refusal") {
          throw new LlmUnavailableError(
            "Anthropic declined the request (refusal)",
          );
        }
        break;
      case "error":
        throw new LlmUnavailableError(
          `Anthropic stream error: ${String(json.error?.message ?? "unknown")}`,
        );
      case "message_stop":
        reportUsage(tuning, "anthropic", model, kind, usage);
        return;
    }
  }
}

/** Null ⇔ the hook is off or misconfigured; callers treat both as disabled. */
export function llmClientFromEnv(
  env: Record<string, string | undefined> = process.env,
  hooks: Pick<LlmTuning, "feature" | "onUsage"> = {},
): LlmClient | null {
  const mode = env.READING_LLM ?? "off";
  const model = env.READING_LLM_MODEL;
  const tuning: LlmTuning = { ...llmTuningFromEnv(env), ...hooks };
  if (mode === "ollama" && model) {
    return ollamaClient(
      env.READING_LLM_BASE_URL ?? "http://localhost:11434",
      model,
      tuning,
    );
  }
  if (mode === "api" && model && env.READING_LLM_BASE_URL && env.READING_LLM_API_KEY) {
    return openAiCompatClient(
      env.READING_LLM_BASE_URL,
      model,
      env.READING_LLM_API_KEY,
      tuning,
    );
  }
  if (mode === "anthropic" && model && env.READING_LLM_API_KEY) {
    return anthropicClient(
      env.READING_LLM_BASE_URL ?? "https://api.anthropic.com",
      model,
      env.READING_LLM_API_KEY,
      tuning,
    );
  }
  return null;
}

/** Provider settings chosen on the Settings page (lib/appSettings.ts). */
export interface LlmProviderSettings {
  provider: "openai" | "anthropic" | "custom" | "ollama" | "off";
  model: string;
  apiKey: string;
  /** Endpoint of a `custom` (OpenAI-compatible) or `ollama` provider. */
  baseUrl?: string;
}

/**
 * Build a client from in-app settings. Null ⇔ off or incomplete. Base URLs
 * are the providers' public endpoints; env tuning knobs still apply.
 */
export function llmClientFromSettings(
  s: LlmProviderSettings,
  tuning: LlmTuning = llmTuningFromEnv(),
): LlmClient | null {
  if (!s.model) return null;
  if (s.provider === "ollama") {
    return ollamaClient(s.baseUrl || "http://localhost:11434", s.model, tuning);
  }
  if (s.provider === "custom") {
    // Local OpenAI-compatible servers take no key; they are sent a
    // placeholder, which they ignore.
    return s.baseUrl
      ? openAiCompatClient(s.baseUrl, s.model, s.apiKey || "local", tuning)
      : null;
  }
  if (!s.apiKey) return null;
  if (s.provider === "anthropic") {
    return anthropicClient("https://api.anthropic.com", s.model, s.apiKey, tuning);
  }
  if (s.provider === "openai") {
    return openAiCompatClient("https://api.openai.com", s.model, s.apiKey, tuning);
  }
  return null;
}

/**
 * The personal context every personal reading/forecast prompt carries
 * (personal-data policy — see the lib/promptData.ts header): the raw birth
 * data, the full numerology derivation, and the recorded life events.
 */
export interface PersonalContext {
  birth: BirthData;
  numerology: NumeroDerivation | null;
  events: LifeEventPromptItem[];
  /** When set, the numerology section adds the cycles in force on this
   *  date — a forecast's period start, the chat's today. The stored natal
   *  readings leave it unset: they describe a life, not a moment. */
  asOf?: CivilDay;
}

/**
 * The shared personal sections, in prompt order: birth data always,
 * numerology when present, life events only when any exist — an empty
 * event list simply omits its section, it never gates generation.
 * Exported for lib/chat.ts, whose system prompt carries the same context.
 */
/** Output language of a generation ("en" | "he" — lib/appSettings.ts
 *  UiLanguage; restated here because this module stays DB-free). */
export type OutputLanguage = "en" | "he";

/**
 * The Hebrew-output instruction shared by every prompt. The data and the
 * Western library entries stay English; the model writes Hebrew. Hebrew
 * second person is gendered and the person's gender is not recorded, so the
 * prompt asks for neutral constructions rather than a guess.
 */
export const HEBREW_OUTPUT_INSTRUCTION = [
  "Write the entire response in Modern Hebrew (עברית) — fluent and natural, as a native Hebrew-speaking astrologer would write it. Do not include English sentences.",
  "The data and any English interpretation entries below are source material: convey their meaning in Hebrew; never quote them in English.",
  "Use the standard Hebrew astrological terms (for example: טלה, שור, תאומים, סרטן; שמש, ירח, מרקורי, ונוס, מאדים, צדק, שבתאי; צמידות, ריבוע, טריגון, אופוזיציה, סקסטייל; אופק עולה, בית עשירי).",
  "Hebrew second person is gendered and the person's gender is unknown: prefer gender-neutral phrasing (infinitives, impersonal or plural constructions) over guessing.",
  "Keep the requested Markdown formatting and length; names of people stay as given.",
].join("\n");

function languageLines(lang: OutputLanguage): string {
  return lang === "he" ? HEBREW_OUTPUT_INSTRUCTION : "";
}

export function renderPersonalSections(
  personal: PersonalContext,
): [birth: string, numerology: string, events: string] {
  return [
    `## Birth data\n${renderBirthData(personal.birth)}`,
    personal.numerology
      ? `## Complete numerology data\n${renderNumerologyData(personal.numerology)}${
          personal.asOf
            ? `\n${renderNumerologyCycles(personal.birth.birthDate, personal.asOf)}`
            : ""
        }`
      : "",
    personal.events.length > 0
      ? `## Life events\n${renderLifeEventsData(personal.events, personal.birth.birthDate)}`
      : "",
  ];
}

/**
 * Prompt for the stored synthesis: the person's birth data and life events
 * (personal-data policy, lib/promptData.ts header), the complete chart and
 * numerology data, plus the already-resolved library entries.
 */
export function buildReadingPrompt(
  resolved: ResolvedReading,
  chart: WheelChart,
  personal: PersonalContext,
  lang: OutputLanguage = "en",
): string {
  const { dominance } = resolved;
  const counts = Object.entries(dominance.counts)
    .map(([element, n]) => `${element} ${n}`)
    .join(", ");

  const sections = resolved.sections
    // The stored prompt pins true nodes (the mean-tagged twin exists only
    // for the browser-pref display path).
    .filter((s) => s.slot !== "synthesis" && s.nodeVariant !== "mean")
    .map((s) => `### ${s.title} (${s.source})\n${s.bodyMd}`)
    .join("\n\n");

  const instructions = [
    "You are writing one synthesized natal reading for an astrology and numerology app.",
    "Below are the person's birth data, the complete chart and numerology data, and the individual interpretation entries that apply.",
    personal.events.length > 0
      ? "The person's recorded life events are also included — you may draw on them for grounding and context; do not simply retell them."
      : "",
    "Ground the reading in the complete data — you may draw on any placement, aspect, or number, not only those covered by the interpretation entries.",
    "Weave everything into a single original reading of roughly 400 words in Markdown",
    "(paragraphs, optional **bold** and *italic*, optional - lists; no headings, no HTML, no links).",
    "Synthesize rather than restate: name the tensions and reinforcements between the placements.",
    "Address the reader as \"you\". Be concrete and even-handed — strengths and friction both.",
    chart.isSolarChart
      ? "Birth time is unknown (solar chart): do not mention houses or a rising sign."
      : "",
    `Element distribution across the ten planets: ${counts} (dominant: ${dominance.dominant}).`,
    languageLines(lang),
  ]
    .filter(Boolean)
    .join("\n");

  const [birthSection, numerologySection, eventsSection] =
    renderPersonalSections(personal);
  return [
    instructions,
    birthSection,
    `## Complete chart data\n${renderChartData(chart)}`,
    numerologySection,
    eventsSection,
    `## Interpretation entries\n${sections}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/**
 * Prompt for the Mazal-tab synthesis: the person's birth data and life
 * events (personal-data policy, lib/promptData.ts header), the complete
 * Mazal chart, gematria, and numerology data plus the resolveHebrewReading
 * sections. The sections are Hebrew source material, but the instructions
 * ask for an English reading (Hebrew terms transliterated). Suppressed
 * data (planetary hour on unknown time, name gematria without a Hebrew
 * name) is simply absent — no caveat flags needed.
 */
export function buildHebrewReadingPrompt(
  resolved: ResolvedHebrewReading,
  mazal: StoredMazal,
  gematria: StoredHebrewGematria,
  personal: PersonalContext,
  lang: OutputLanguage = "en",
): string {
  const sections = resolved.sections
    .map((s) => `### ${s.title} (${s.source})\n${s.bodyMd}`)
    .join("\n\n");

  const instructions = [
    "You are writing one synthesized reading for the Jewish astrology (Mazal) and gematria tab of an astrology and numerology app.",
    "Below are the person's birth data, the complete Mazal chart and numerology data, and the interpretation entries that apply.",
    personal.events.length > 0
      ? "The person's recorded life events are also included — you may draw on them for grounding and context; do not simply retell them."
      : "",
    lang === "he"
      ? "The interpretation entries are written in Hebrew: draw on their ideas in your own words rather than quoting them verbatim."
      : "The interpretation entries are written in Hebrew: draw on their ideas and translate them — do not quote them untranslated.",
    lang === "he"
      ? HEBREW_OUTPUT_INSTRUCTION
      : "Write the reading entirely in English. Keep key Hebrew terms transliterated (mazal, Sefer Yetzirah, gematria, mispar katan), with a brief gloss where helpful.",
    "Weave everything into a single original reading of roughly 300 to 400 words in Markdown",
    "(paragraphs, optional **bold** and *italic*; no headings, no HTML, no links).",
    "Synthesize rather than summarize each entry separately: point out the reinforcements and tensions between them.",
    "Address the reader as \"you\", gender-neutrally. Be concrete and even-handed — strengths and friction both. No promises, no fortune-telling.",
  ]
    .filter(Boolean)
    .join("\n");

  const [birthSection, numerologySection, eventsSection] =
    renderPersonalSections(personal);
  return [
    instructions,
    birthSection,
    `## Complete Mazal chart data\n${renderMazalData(mazal, gematria)}`,
    numerologySection,
    eventsSection,
    `## Interpretation entries (Hebrew source material)\n${sections}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/**
 * Prompt for the AI synastry/composite reading: both charts, the cross
 * aspects, and the composite, plus resolved library entries for the tightest
 * contacts (`synastry_aspect` with natal `aspect` fallback — see
 * resolveSynastryEntries). Display names are user-chosen labels; synastry
 * stays OUTSIDE the personal-data policy (lib/promptData.ts header) — the
 * birth instant and coordinates are never rendered (renderSynastryData
 * contract).
 */
export function buildSynastryReadingPrompt(
  view: SynastryData,
  entries: ContentEntry[],
  lang: OutputLanguage = "en",
): string {
  const aName = view.a.displayName;
  const bName = view.b.displayName;
  const solarSide = view.a.isSolarChart
    ? aName
    : view.b.isSolarChart
      ? bName
      : null;
  const moonSide = view.a.moonUncertain
    ? aName
    : view.b.moonUncertain
      ? bName
      : null;
  const instructions = [
    `You are writing one synthesized relationship reading for an astrology app, comparing ${aName}'s and ${bName}'s natal charts.`,
    "Below are both complete charts, the cross aspects between them, the midpoint composite chart, and interpretation entries for the strongest contacts.",
    "Weave the synastry contacts and the composite into a single original reading of roughly 400 words in Markdown",
    "(paragraphs, optional **bold** and *italic*, optional - lists; no headings, no HTML, no links).",
    "Synthesize rather than restate: name where the two charts reinforce each other and where they grind, and what the composite adds about the relationship's own character.",
    `Address both people by name (${aName} and ${bName}), gender-neutrally. Be concrete and even-handed — warmth and friction both. No promises, no fortune-telling, no compatibility scores.`,
    solarSide
      ? `${solarSide}'s birth time is unknown (solar chart): avoid house-based claims for that side and hedge anything resting on exact degrees.`
      : "",
    moonSide
      ? `${moonSide}'s Moon sign is uncertain: hedge any claims that depend on that Moon.`
      : "",
    languageLines(lang),
  ]
    .filter(Boolean)
    .join("\n");

  return [
    instructions,
    `## Complete synastry data\n${renderSynastryData(view)}`,
    entries.length > 0
      ? `## Interpretation entries (for the strongest contacts)\n${renderEntrySections(entries)}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

/**
 * Prompt for the Life Story reading: an overall read of the person's life
 * so far, combining the complete chart and numerology data with the major
 * life events they recorded, plus the raw birth date, time and place —
 * shared by every personal prompt under the personal-data policy
 * (lib/promptData.ts header). The stored reading is discardable and
 * regenerable — the event list keeps changing, unlike the write-once natal
 * synthesis.
 */
export function buildLifeStoryPrompt(
  birth: BirthData,
  chart: WheelChart,
  numerology: NumeroDerivation | null,
  events: LifeEventPromptItem[],
  lang: OutputLanguage = "en",
): string {
  const instructions = [
    "You are writing one Life Story reading for an astrology and numerology app — an overall read of a person's life so far.",
    "Below are the person's birth data (shared deliberately for this reading), the complete natal chart and numerology data, and the major life events they recorded.",
    "Read the arc of the recorded events against the chart's themes: where an event echoes a placement, aspect, or number, say so; where it cuts against them, name the tension.",
    "Each event may carry a \"Timing:\" line giving the traditional time-lords actually in force on that date — the annual profection and its lord, the firdaria period, and zodiacal releasing from the Lot of Fortune. These are computed, not guessed: use them where they illuminate an event, and say when a lord matches a chart theme. Where an event has no Timing line, do not invent one.",
    "You may also relate events qualitatively to well-known slow cycles (the Saturn return around ages 28–30 and 57–59, for instance), but make no precise transit claims beyond the timing given, and treat month- and year-precision dates as approximate.",
    "Weave everything into a single original reading of roughly 500 words in Markdown",
    "(paragraphs, optional **bold** and *italic*, optional - lists; no headings, no HTML, no links).",
    'Address the reader as "you", gender-neutrally. Be concrete and even-handed — strengths and friction both. Handle painful events (loss, health) with care. No promises, no fortune-telling.',
    chart.isSolarChart
      ? "Birth time is unknown (solar chart): do not mention houses or a rising sign."
      : "",
    languageLines(lang),
  ]
    .filter(Boolean)
    .join("\n");

  const [birthSection, numerologySection, eventsSection] =
    renderPersonalSections({ birth, numerology, events });
  return [
    instructions,
    birthSection,
    `## Complete chart data\n${renderChartData(chart)}`,
    numerologySection,
    eventsSection,
  ]
    .filter(Boolean)
    .join("\n\n");
}

// Forecast prose scales with the period; all fit MAX_TOKENS comfortably.
const FORECAST_WORDS: Record<ForecastKind, number> = {
  day: 250,
  week: 350,
  month: 450,
};

const KIND_LABEL: Record<ForecastKind, string> = {
  day: "daily forecast for this day",
  week: "weekly forecast for this Sunday-to-Saturday week",
  month: "monthly forecast for this month",
};

function renderEntrySections(entries: ContentEntry[]): string {
  return entries.map((e) => `### ${e.title}\n${e.bodyMd}`).join("\n\n");
}

/** Interpretation entries for a western forecast's strongest pairs, split by
 *  provenance: authored transit prose vs natal archetypes standing in. */
export interface ForecastAspectContext {
  transit: ContentEntry[];
  natalArchetypes: ContentEntry[];
}

/**
 * Prompt for a western transit forecast: the period's sky (positions, Moon
 * spans, ingresses/stations, aspect windows) interpreted against the natal
 * chart. `aspectContext.transit` holds authored `transit_aspect` entries for
 * pairs in play; `aspectContext.natalArchetypes` holds natal `aspect`
 * entries standing in for unauthored pairs, which the model is told to adapt
 * to a transit reading. The person's birth data, numerology, and life
 * events ride along under the personal-data policy (lib/promptData.ts
 * header).
 */
export function buildWesternForecastPrompt(
  summary: WesternPeriodSummary,
  chart: WheelChart,
  aspectContext: ForecastAspectContext,
  personal: PersonalContext,
  lang: OutputLanguage = "en",
): string {
  const kind = summary.period.kind;
  const instructions = [
    `You are writing one ${KIND_LABEL[kind]} for an astrology app, based on the current transits over this person's natal chart.`,
    "Below are the period's sky data, the person's birth data, the complete natal chart and numerology data, and interpretation entries for the strongest planetary pairs in play.",
    personal.events.length > 0
      ? "The person's recorded life events are also included for personal context — use them to ground the forecast; do not retell them."
      : "",
    aspectContext.transit.length > 0
      ? "The transit interpretation entries describe the named transits directly — ground the forecast's headlines in them."
      : "",
    aspectContext.natalArchetypes.length > 0
      ? "The natal-archetype entries describe each pair archetypally in a natal context — adapt their themes to transits unfolding over this period, do not restate them."
      : "",
    "Emphasize the strongest and slowest-moving contacts; treat fast Moon movements as day-to-day texture, not headlines.",
    "Event dates come from daily sampling: phrase timing approximately (\"around\", \"early in the week\"), never as precise moments.",
    `Weave everything into a single original forecast of roughly ${FORECAST_WORDS[kind]} words in Markdown`,
    "(paragraphs, optional **bold** and *italic*, optional - lists; no headings, no HTML, no links).",
    "Address the reader as \"you\", gender-neutrally. Be concrete and even-handed — openings and frictions both. No promises, no fortune-telling: describe climates and invitations, not fixed outcomes.",
    summary.natal.isSolarChart
      ? "Birth time is unknown (solar chart): do not mention houses or a rising sign."
      : "",
    summary.natal.moonUncertain
      ? "The natal Moon sign is uncertain: hedge any claims that depend on contacts to the natal Moon."
      : "",
    languageLines(lang),
  ]
    .filter(Boolean)
    .join("\n");

  const [birthSection, numerologySection, eventsSection] =
    renderPersonalSections(personal);
  return [
    instructions,
    `## Period sky data\n${renderWesternPeriodData(summary)}`,
    birthSection,
    `## Complete natal chart data\n${renderChartData(chart)}`,
    numerologySection,
    eventsSection,
    aspectContext.transit.length > 0
      ? `## Transit interpretations (for the pairs in play)\n${renderEntrySections(aspectContext.transit)}`
      : "",
    aspectContext.natalArchetypes.length > 0
      ? `## Interpretation entries (natal archetypes for the pairs in play — adapt to transits)\n${renderEntrySections(aspectContext.natalArchetypes)}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

/**
 * Prompt for a Hebrew (Mazal) forecast: the period's Hebrew calendar —
 * daytime-mapping dates, month mazal(ot), day planets, date gematria —
 * interpreted against this person's natal Mazal chart. `monthContext` holds
 * the Hebrew library entries in play (mazal_month, plus day_planet /
 * hebrew_date_gematria for daily forecasts). Hebrew sources in, English
 * prose out, matching buildHebrewReadingPrompt. The person's birth data,
 * numerology, and life events ride along under the personal-data policy
 * (lib/promptData.ts header).
 */
export function buildHebrewForecastPrompt(
  summary: HebrewPeriodSummary,
  natalMazal: StoredMazal,
  natalGematria: StoredHebrewGematria,
  monthContext: ContentEntry[],
  personal: PersonalContext,
  lang: OutputLanguage = "en",
): string {
  const kind = summary.period.kind;
  const instructions = [
    `You are writing one ${KIND_LABEL[kind]} for the Jewish astrology (Mazal) side of an astrology app, reading the period's Hebrew calendar against this person's natal Mazal chart.`,
    "Below are the period's Hebrew calendar data, the person's birth data, their complete natal Mazal chart and numerology data, and the interpretation entries that apply to the period.",
    personal.events.length > 0
      ? "The person's recorded life events are also included for personal context — use them to ground the forecast; do not retell them."
      : "",
    lang === "he"
      ? "The interpretation entries are written in Hebrew: draw on their ideas in your own words rather than quoting them verbatim."
      : "The interpretation entries are written in Hebrew: draw on their ideas and translate them — do not quote them untranslated.",
    "Relate the period's energies (month mazal, day planets, date gematria) to the natal chart: where they reinforce the person's natal mazal and where they pull against it.",
    "Hebrew dates use the daytime mapping — after sunset the next Hebrew day has already begun; do not present dates as exact to the hour.",
    lang === "he"
      ? HEBREW_OUTPUT_INSTRUCTION
      : "Write the forecast entirely in English. Keep key Hebrew terms transliterated (mazal, Sefer Yetzirah, gematria), with a brief gloss where helpful.",
    `Weave everything into a single original forecast of roughly ${FORECAST_WORDS[kind]} words in Markdown`,
    "(paragraphs, optional **bold** and *italic*, optional - lists; no headings, no HTML, no links).",
    "Address the reader as \"you\", gender-neutrally. Be concrete and even-handed — openings and frictions both. No promises, no fortune-telling: describe climates and invitations, not fixed outcomes.",
  ]
    .filter(Boolean)
    .join("\n");

  const [birthSection, numerologySection, eventsSection] =
    renderPersonalSections(personal);
  return [
    instructions,
    `## Period Hebrew calendar data\n${renderHebrewPeriodData(summary)}`,
    birthSection,
    `## Complete natal Mazal chart data\n${renderMazalData(natalMazal, natalGematria)}`,
    numerologySection,
    eventsSection,
    monthContext.length > 0
      ? `## Interpretation entries (Hebrew source material)\n${renderEntrySections(monthContext)}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}
