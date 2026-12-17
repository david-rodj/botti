"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import type {
  ChatErrorResponse,
  ChatMessage,
  ChatRequest,
  ChatResponse,
  FilterState,
} from "@/types";

const SUGGESTIONS = [
  "¿Cuál es el promedio del rango activo?",
  "¿Cuál fue la hora con mayor promedio?",
  "¿Cuántos huecos hay y cuál es el más largo?",
  "¿Cuál es la anomalía más severa?",
];

function buildRequestMessages(
  history: ChatMessage[],
  userMessage: ChatMessage,
): ChatMessage[] {
  const sliced = [...history, userMessage].slice(-4);
  let total = sliced.reduce((sum, message) => sum + message.content.length, 0);
  while (sliced.length > 1 && total > 4000) {
    const removed = sliced.shift();
    total -= removed?.content.length ?? 0;
  }
  return sliced;
}

function isErrorResponse(value: unknown): value is ChatErrorResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof (value as { error?: { message?: unknown } }).error?.message === "string"
  );
}

export function ChatPanel({ filters }: { filters: FilterState }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastMeta, setLastMeta] = useState<{
    provider: string;
    model: string;
    tools: string[];
  } | null>(null);

  async function submitQuestion(rawText: string) {
    const text = rawText.trim();
    if (!text || loading) return;
    setLoading(true);
    setError(null);

    const userMessage: ChatMessage = { role: "user", content: text.slice(0, 1200) };
    const requestBody: ChatRequest = {
      messages: buildRequestMessages(messages, userMessage),
      filters,
    };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30_000);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message = isErrorResponse(payload)
          ? payload.error.message
          : "No se pudo obtener respuesta del asistente.";
        throw new Error(message);
      }
      if (
        typeof payload !== "object" ||
        payload === null ||
        typeof (payload as ChatResponse).message !== "string"
      ) {
        throw new Error("El asistente devolvió una respuesta inesperada.");
      }

      const data = payload as ChatResponse;
      setMessages((current) => [
        ...current,
        userMessage,
        { role: "assistant", content: data.message },
      ]);
      setLastMeta({
        provider: data.provider,
        model: data.model,
        tools: data.toolRuns.map((run) => run.name),
      });
      setInput("");
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") {
        setError(
          "La consulta tardó demasiado. Puedes reintentar o acotar la pregunta.",
        );
      } else if (caught instanceof Error && caught.message) {
        setError(caught.message);
      } else {
        setError(
          "No se pudo conectar con el asistente. Revisa tu conexión e intenta de nuevo.",
        );
      }
      setInput(text);
    } finally {
      clearTimeout(timer);
      setLoading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitQuestion(input);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submitQuestion(input);
    }
  }

  return (
    <section
      aria-labelledby="chat-title"
      className="overflow-hidden rounded-2xl border border-[#243633] bg-[#0f1b1a] text-white shadow-[0_18px_40px_rgba(15,27,26,0.20)]"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[#243633] px-5 py-4">
        <div>
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-[#ff441f]"
            />
            <h2 id="chat-title" className="text-base font-semibold">
              Conversa con botti
            </h2>
          </div>
          <p className="mt-1 text-xs leading-5 text-[#a9b8b5]">
            Usa los filtros activos del dashboard. El LLM redacta; los cálculos
            salen de herramientas deterministas.
          </p>
        </div>
      </div>

      <div className="max-h-[360px] space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
        {messages.length === 0 && (
          <div className="rounded-xl border border-[#2c403d] bg-[#142320] px-4 py-3 text-sm leading-6 text-[#c9d5d2]">
            Pregunta por promedios, mínimos, máximos, patrones por hora o día,
            anomalías o calidad de los datos. Todavía no hay mensajes.
          </div>
        )}
        {messages.map((message, index) => (
          <div
            key={`${message.role}-${index}`}
            className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <p
              className={`max-w-[92%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-6 ${
                message.role === "user"
                  ? "rounded-br-md bg-[#ff441f] text-white"
                  : "rounded-bl-md border border-[#2c403d] bg-[#f3f5f4] text-[#0f1b1a]"
              }`}
            >
              {message.content}
            </p>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start" role="status">
            <p className="rounded-2xl rounded-bl-md border border-[#2c403d] bg-[#142320] px-3.5 py-2.5 text-sm text-[#c9d5d2]">
              botti está consultando las herramientas…
            </p>
          </div>
        )}
      </div>

      <div className="border-t border-[#243633] px-4 pb-4 pt-3">
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              disabled={loading}
              onClick={() => {
                setInput(suggestion);
                void submitQuestion(suggestion);
              }}
              className="rounded-full border border-[#334744] px-2.5 py-1 text-[11px] text-[#c9d5d2] transition-colors hover:border-[#ff441f] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {suggestion}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-3">
          <label htmlFor="chat-input" className="sr-only">
            Tu pregunta para botti
          </label>
          <textarea
            id="chat-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            rows={2}
            maxLength={1200}
            placeholder="Pregunta sobre los datos filtrados…"
            className="block w-full resize-none rounded-xl border border-[#334744] bg-[#142320] px-3 py-2.5 text-sm text-white placeholder:text-[#7f918d] outline-none focus:border-[#ff441f]"
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="text-[11px] text-[#8fa09c]">
              Enter envía · Shift+Enter hace salto de línea
            </p>
            <button
              type="submit"
              disabled={loading || input.trim().length === 0}
              className="rounded-lg bg-[#ff441f] px-3.5 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Consultando…" : "Preguntar"}
            </button>
          </div>
        </form>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-lg border border-[#7f2d19] bg-[#3a1a12] px-3 py-2 text-xs leading-5 text-[#ffd3c6]"
          >
            {error}
          </p>
        )}

        {lastMeta && (
          <p className="mt-3 text-[11px] leading-5 text-[#8fa09c]">
            Última respuesta: {lastMeta.provider} · {lastMeta.model}
            {lastMeta.tools.length > 0
              ? ` · herramientas: ${lastMeta.tools.join(", ")}`
              : " · sin herramientas"}
          </p>
        )}
      </div>
    </section>
  );
}
