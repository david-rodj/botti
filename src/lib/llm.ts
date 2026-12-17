import type { ToolDefinition } from "@/lib/chat-tools";

export type ProviderName = "groq" | "gemini";

export interface LlmToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
  // Gemini 3 requires this provider metadata to be echoed on follow-up rounds.
  extra_content?: Record<string, unknown>;
}

export interface AssistantMessage {
  role: "assistant";
  content: string | null;
  tool_calls?: LlmToolCall[];
}

export type LlmMessage =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | AssistantMessage
  | { role: "tool"; tool_call_id: string; content: string };

export interface ProviderConfig {
  provider: ProviderName;
  model: string;
  apiKey: string;
  endpoint: string;
}

export interface LlmCallResult {
  message: AssistantMessage;
  provider: ProviderName;
  model: string;
  chainIndex: number;
}

export class ProviderError extends Error {
  readonly provider: ProviderName;
  readonly model: string;
  readonly status: number | null;
  readonly reason: "timeout" | "network" | "http" | "invalid_response";

  constructor(
    config: ProviderConfig,
    reason: ProviderError["reason"],
    status: number | null = null,
  ) {
    super(`Proveedor ${config.provider} no disponible (${reason})`);
    this.name = "ProviderError";
    this.provider = config.provider;
    this.model = config.model;
    this.status = status;
    this.reason = reason;
  }
}

function env(name: string): string {
  return (process.env[name] ?? "").trim();
}

export function buildProviderChain(): ProviderConfig[] {
  const chain: ProviderConfig[] = [];

  const groqKey = env("GROQ_API_KEY");
  if (groqKey) {
    chain.push({
      provider: "groq",
      model: env("GROQ_MODEL") || "openai/gpt-oss-120b",
      apiKey: groqKey,
      endpoint: "https://api.groq.com/openai/v1/chat/completions",
    });
  }

  const googleKey = env("GOOGLE_GENERATIVE_AI_API_KEY");
  if (googleKey) {
    const primary = env("GEMINI_MODEL") || "gemini-3.1-flash-lite";
    const fallback = env("GEMINI_FALLBACK_MODEL") || "gemini-3.5-flash-lite";
    const endpoint =
      "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
    chain.push({
      provider: "gemini",
      model: primary,
      apiKey: googleKey,
      endpoint,
    });
    if (fallback && fallback !== primary) {
      chain.push({
        provider: "gemini",
        model: fallback,
        apiKey: googleKey,
        endpoint,
      });
    }
  }

  return chain;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseAssistantMessage(payload: unknown): AssistantMessage {
  if (!isRecord(payload) || !Array.isArray(payload.choices)) {
    throw new Error("Respuesta sin choices");
  }
  const first = payload.choices[0];
  if (!isRecord(first) || !isRecord(first.message)) {
    throw new Error("Respuesta sin message");
  }
  const raw = first.message;
  const content = typeof raw.content === "string" ? raw.content : null;
  const rawToolCalls = Array.isArray(raw.tool_calls) ? raw.tool_calls : [];
  const toolCalls: LlmToolCall[] = [];
  rawToolCalls.forEach((item, index) => {
    if (!isRecord(item) || !isRecord(item.function)) return;
    const name = typeof item.function.name === "string" ? item.function.name : "";
    if (!name) return;
    const rawArguments = item.function.arguments;
    const args =
      typeof rawArguments === "string"
        ? rawArguments
        : JSON.stringify(rawArguments ?? {});
    toolCalls.push({
      id: typeof item.id === "string" && item.id ? item.id : `call_${index}`,
      type: "function",
      function: { name, arguments: args || "{}" },
      ...(isRecord(item.extra_content)
        ? { extra_content: item.extra_content }
        : {}),
    });
  });
  return {
    role: "assistant",
    content: content && content.trim().length > 0 ? content : null,
    ...(toolCalls.length > 0 ? { tool_calls: toolCalls } : {}),
  };
}

async function callProvider(
  config: ProviderConfig,
  messages: LlmMessage[],
  tools: ToolDefinition[] | undefined,
  timeoutMs: number,
  parentSignal: AbortSignal,
): Promise<AssistantMessage> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onParentAbort = () => controller.abort();
  if (parentSignal.aborted) {
    controller.abort();
  } else {
    parentSignal.addEventListener("abort", onParentAbort, { once: true });
  }

  try {
    const payload: Record<string, unknown> = {
      model: config.model,
      messages,
      temperature: 0,
      max_tokens: 400,
    };
    if (tools && tools.length > 0) {
      payload.tools = tools;
      payload.tool_choice = "auto";
    }
    if (config.provider === "groq" && config.model.includes("gpt-oss")) {
      payload.reasoning_effort = "low";
    }

    const response = await fetch(config.endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      throw new ProviderError(config, "http", response.status);
    }

    let payloadJson: unknown;
    try {
      payloadJson = await response.json();
    } catch {
      throw new ProviderError(config, "invalid_response");
    }

    try {
      return parseAssistantMessage(payloadJson);
    } catch {
      throw new ProviderError(config, "invalid_response");
    }
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    if (controller.signal.aborted) {
      throw new ProviderError(config, timedOut || !parentSignal.aborted ? "timeout" : "network");
    }
    throw new ProviderError(config, "network");
  } finally {
    clearTimeout(timer);
    parentSignal.removeEventListener("abort", onParentAbort);
  }
}

/**
 * Tries configured providers from the last successful chain index onward.
 * Each attempt gets at most 8 seconds and never exceeds the caller's deadline.
 */
export async function callWithFallback(
  messages: LlmMessage[],
  tools: ToolDefinition[] | undefined,
  chain: ProviderConfig[],
  deadlineAt: number,
  startIndex: number,
  parentSignal: AbortSignal,
): Promise<LlmCallResult> {
  let lastError: ProviderError | null = null;
  for (let index = Math.max(0, startIndex); index < chain.length; index += 1) {
    const config = chain[index];
    const remaining = deadlineAt - Date.now();
    if (remaining < 500) {
      throw new ProviderError(config, "timeout");
    }
    try {
      const message = await callProvider(
        config,
        messages,
        tools,
        Math.min(8000, remaining),
        parentSignal,
      );
      return {
        message,
        provider: config.provider,
        model: config.model,
        chainIndex: index,
      };
    } catch (error) {
      lastError =
        error instanceof ProviderError
          ? error
          : new ProviderError(config, "network");
      if (process.env.NODE_ENV !== "production") {
        console.warn("[botti/llm] intento fallido", {
          provider: lastError.provider,
          model: lastError.model,
          reason: lastError.reason,
          status: lastError.status,
        });
      }
      if (Date.now() >= deadlineAt) break;
    }
  }
  throw lastError ?? new ProviderError(chain[0], "network");
}
