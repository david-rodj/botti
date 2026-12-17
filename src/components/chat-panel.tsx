"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import type {
  ChatErrorResponse,
  ChatMessage,
  ChatRequest,
  ChatResponse,
  FilterState,
} from "@/types";

const SUGGESTIONS = [
  "¿Cuál es el promedio del rango activo?",
  "¿Cuál fue la hora con mayor promedio entre semana?",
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
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastMeta, setLastMeta] = useState<{
    provider: string;
    model: string;
    tools: string[];
  } | null>(null);

  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open || !scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [open, messages, loading]);

  function openChat() {
    setOpen(true);
  }

  function closeChat() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  async function submitQuestion(rawText: string) {
    const text = rawText.trim();
    if (!text || loading) return;
    setLoading(true);
    setError(null);

    const userMessage: ChatMessage = {
      role: "user",
      content: text.slice(0, 1200),
    };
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

  function handleKeyDown(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submitQuestion(input);
    }
  }

  return (
    <>
      {open && (
        <div
          id="botti-chat-window"
          role="dialog"
          aria-modal="false"
          aria-label="Chat con botti"
          className="fixed bottom-24 right-3 z-50 flex h-[min(70vh,600px)] w-[calc(100vw-1.5rem)] max-w-[400px] flex-col overflow-hidden rounded-2xl border border-[var(--rappi-line-strong)] bg-[var(--rappi-surface)] shadow-[0_24px_60px_rgba(26,26,26,0.28)] sm:right-6 sm:w-[390px]"
        >
          <div className="flex items-center justify-between gap-3 border-b-2 border-[var(--rappi-orange)] bg-[var(--rappi-ink)] px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                aria-hidden="true"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--rappi-orange)] text-sm font-black text-white"
              >
                b
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold leading-none">botti</p>
                <p className="mt-1 truncate text-[11px] text-white/65">
                  Asistente de disponibilidad · filtros activos
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={closeChat}
              aria-label="Cerrar chat de botti"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                className="h-4 w-4"
              >
                <path
                  d="M5 5l10 10M15 5L5 15"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>

          <div
            ref={scrollRef}
            className="botti-scroll flex-1 space-y-3 overflow-y-auto bg-[var(--rappi-canvas)] px-3.5 py-4"
            aria-live="polite"
          >
            {messages.length === 0 && (
              <>
                <div className="rounded-xl border border-[var(--rappi-line)] bg-white p-3.5 text-xs leading-5 text-[var(--rappi-muted)]">
                  <p className="font-semibold text-[var(--rappi-ink)]">
                    Pregúntame sobre los datos filtrados.
                  </p>
                  <p className="mt-1">
                    Promedios, patrones por hora o día, huecos, anomalías y
                    calidad. Las cifras salen de herramientas deterministas.
                  </p>
                </div>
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
                      className="rounded-full border border-[var(--rappi-orange-line)] bg-white px-2.5 py-1 text-left text-[11px] leading-4 text-[var(--rappi-ink-soft)] transition-colors hover:border-[var(--rappi-orange)] hover:text-[var(--rappi-orange-dark)] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </>
            )}

            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`flex ${
                  message.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <p
                  className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[13px] leading-5 ${
                    message.role === "user"
                      ? "rounded-br-sm bg-[var(--rappi-orange)] text-white"
                      : "rounded-bl-sm border border-[var(--rappi-line)] bg-white text-[var(--rappi-ink)]"
                  }`}
                >
                  {message.content}
                </p>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start" role="status">
                <p className="rounded-2xl rounded-bl-sm border border-[var(--rappi-line)] bg-white px-3.5 py-2.5 text-[13px] text-[var(--rappi-muted)]">
                  botti está consultando las herramientas…
                </p>
              </div>
            )}
          </div>

          <div className="border-t border-[var(--rappi-line)] bg-white px-3.5 pb-3.5 pt-3">
            {error && (
              <p
                role="alert"
                className="mb-2 rounded-lg border border-[var(--rappi-orange-line)] bg-[var(--rappi-orange-soft)] px-3 py-2 text-[11px] leading-4 text-[var(--rappi-orange-dark)]"
              >
                {error}
              </p>
            )}

            <form onSubmit={handleSubmit}>
              <label htmlFor="botti-chat-input" className="sr-only">
                Tu pregunta para botti
              </label>
              <textarea
                ref={inputRef}
                id="botti-chat-input"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={handleKeyDown}
                rows={2}
                maxLength={1200}
                placeholder="Pregunta sobre los datos filtrados…"
                className="botti-scroll block w-full resize-none rounded-lg border border-[var(--rappi-line)] bg-[var(--rappi-surface)] px-3 py-2.5 text-[13px] leading-5 text-[var(--rappi-ink)] placeholder:text-[var(--rappi-muted-soft)] outline-none transition-colors focus:border-[var(--rappi-orange)]"
              />
              <div className="mt-2 flex items-center justify-between gap-3">
                <p className="text-[10px] text-[var(--rappi-muted-soft)]">
                  Enter envía · Shift+Enter nueva línea
                </p>
                <button
                  type="submit"
                  disabled={loading || input.trim().length === 0}
                  className="rounded-lg bg-[var(--rappi-orange)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--rappi-orange-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? "Consultando…" : "Preguntar"}
                </button>
              </div>
            </form>

            {lastMeta && (
              <p className="mt-2 truncate text-[10px] text-[var(--rappi-muted-soft)]">
                {lastMeta.provider} · {lastMeta.model} ·{" "}
                {lastMeta.tools.length > 0
                  ? lastMeta.tools.join(", ")
                  : "sin herramientas"}
              </p>
            )}
          </div>
        </div>
      )}

      <button
        ref={buttonRef}
        type="button"
        onClick={open ? closeChat : openChat}
        aria-label={open ? "Cerrar chat de botti" : "Abrir chat de botti"}
        aria-expanded={open}
        aria-controls={open ? "botti-chat-window" : undefined}
        className="fixed bottom-5 right-4 z-50 grid h-14 w-14 place-items-center rounded-full bg-[var(--rappi-orange)] text-white shadow-[0_12px_30px_rgba(255,68,31,0.38)] transition-[transform,background-color] hover:scale-105 hover:bg-[var(--rappi-orange-hover)] focus-visible:outline-offset-4 sm:right-6"
      >
        {open ? (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            className="h-5 w-5"
          >
            <path
              d="M6 6l12 12M18 6L6 18"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            className="h-6 w-6"
          >
            <path
              d="M4.5 5.5h15v10.5h-8.2L6.5 20v-4H4.5V5.5Z"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M8.5 10h7M8.5 13h4.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        )}
      </button>
    </>
  );
}
