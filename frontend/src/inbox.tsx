import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  AudioLines,
  Bell,
  BookOpen,
  Send,
  Square,
} from "lucide-react";
import { request } from "./api";
import { clock, type Lang, type Notice, type Answer } from "./model";
import type { T } from "./words";
type Props = { sample: boolean; lang: Lang; t: T };
function halt(audio: HTMLAudioElement | null) {
  if (audio) {
    audio.pause();
    audio.removeAttribute("src");
  }
  window.speechSynthesis?.cancel();
}
export function Inbox({
  messages,
  sample,
  lang,
  t,
}: Props & { messages: Notice[] }) {
  const [playing, set] = useState(""),
    [error, warn] = useState("");
  const audio = useRef<HTMLAudioElement | null>(null),
    version = useRef(0);
  useEffect(
    () => () => {
      version.current++;
      halt(audio.current);
    },
    [],
  );
  async function play(item: Notice) {
    const n = ++version.current;
    halt(audio.current);
    warn("");
    set("");
    if (playing === item.id) return;
    set(item.id);
    const done = () => {
      if (n === version.current) set("");
    };
    const fail = () => {
      if (n === version.current) {
        done();
        warn(item.id);
      }
    };
    const speak = () => {
      if (n !== version.current) return;
      try {
        const msg = new SpeechSynthesisUtterance(item.speech);
        msg.lang = item.language + "-IN";
        const voices = speechSynthesis.getVoices();
        const match = voices.find((v) =>
          v.lang.toLowerCase().startsWith(item.language),
        );
        if (voices.length && !match) return fail();
        if (match) msg.voice = match;
        msg.onend = done;
        msg.onerror = fail;
        speechSynthesis.speak(msg);
      } catch {
        fail();
      }
    };
    if (!sample && item.audio_url) {
      try {
        const response = await request<{ alerts: Notice[] }>(
          "/farmers/me/alerts",
        );
        if (n !== version.current) return;
        const url = response.alerts.find((m) => m.id === item.id)?.audio_url;
        if (url && url.startsWith("https://")) {
          const a = new Audio(url);
          audio.current = a;
          a.onended = done;
          await a.play();
          a.onerror = speak;
          return;
        }
      } catch {
        /* The device may still have a voice available. */
      }
    }
    speak();
  }
  return (
    <div className="stack">
      {!messages.length && (
        <div className="panel empty">
          <Bell />
          <h2>{t("No alerts yet")}</h2>
        </div>
      )}
      {messages.map((m) => (
        <article key={m.id} className="panel notice" lang={m.language}>
          <div className="line wrap between">
            <h2>
              <Bell />
              {m.title}
            </h2>
            <small>{clock(m.created_at, lang)} IST</small>
          </div>
          <p>{m.message}</p>
          <button className="soft" onClick={() => play(m)}>
            {playing === m.id ? (
              <>
                <Square />
                {t("Stop")}
              </>
            ) : (
              <>
                <AudioLines />
                {t("Listen")} · {m.audio_url ? "Polly" : t("Browser voice")}
              </>
            )}
          </button>
          {error === m.id && (
            <p role="alert">{t("Voice unavailable. Read the text below.")}</p>
          )}
          <ul>
            {m.actions.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          <div className="line wrap">
            {m.sources.map((url, i) => (
              <a key={url} href={url} target="_blank" rel="noreferrer">
                {t("Source")} {i + 1}
                <ArrowUpRight />
              </a>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}
export function Ask({ t, sample, lang }: Props) {
  const [question, edit] = useState(""),
    [response, show] = useState<Answer>(),
    [busy, wait] = useState(false),
    [error, warn] = useState(false);
  return (
    <div className="stack">
      <form
        className="panel form"
        onSubmit={async (e) => {
          e.preventDefault();
          wait(true);
          warn(false);
          show(undefined);
          try {
            show(
              await request<Answer>(sample ? "/demo/ask" : "/advisory/ask", {
                question: question.trim(),
                language: lang,
              }),
            );
          } catch {
            warn(true);
          } finally {
            wait(false);
          }
        }}
      >
        <label>
          {t("Ask about frost, crops or livestock.")}
          <textarea
            required
            disabled={busy}
            maxLength={400}
            minLength={3}
            value={question}
            onChange={(e) => {
              edit(e.target.value);
              show(undefined);
            }}
          />
        </label>
        <div className="line wrap">
          {[
            "How do I protect tomatoes and goats from frost?",
            "Can frost form above zero?",
          ].map((k) => (
            <button
              key={k}
              type="button"
              disabled={busy}
              className="pill"
              onClick={() => {
                edit(t(k));
                show(undefined);
              }}
            >
              {t(k)}
            </button>
          ))}
        </div>
        <div className="line wrap between">
          <small>{t("Keep personal details out of questions.")}</small>
          <button
            disabled={busy || question.trim().length < 3}
            className="primary"
          >
            {busy ? "…" : t("Send question")}
            <Send />
          </button>
        </div>
      </form>
      {error && <p role="alert">{t("Something went wrong. Try again.")}</p>}
      {response && (
        <article
          className="panel answer"
          lang={response.language}
          aria-live="polite"
        >
          <div className="line wrap between">
            <h2>
              <BookOpen />
              Frost Guard
            </h2>
            <span className="tag">
              {response.mode} · {response.status}
            </span>
          </div>
          <p>{response.answer}</p>
          {response.citations.map((c) => (
            <a key={c.number} href={c.url} target="_blank" rel="noreferrer">
              [{c.number}] {c.publisher} · {c.title}
              <ArrowUpRight />
            </a>
          ))}
        </article>
      )}
    </div>
  );
}
