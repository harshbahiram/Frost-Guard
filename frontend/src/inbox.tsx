import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, AudioLines, Bell, Square } from "lucide-react";
import { request } from "./api";
import { clock, type Lang, type Notice } from "./model";
import type { T } from "./words";
type Props = { lang: Lang; t: T };
function halt(audio: HTMLAudioElement | null) {
  if (audio) {
    audio.pause();
    audio.removeAttribute("src");
  }
  window.speechSynthesis?.cancel();
}
export function Inbox({ messages, lang, t }: Props & { messages: Notice[] }) {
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
    if (item.audio_url) {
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
          {m.guidance_mode === "ai_prioritized" && (
            <small>{t("AI-prioritized guidance")}</small>
          )}
          {m.email_status && (
            <small>
              {t("Email delivery")} · {t(m.email_status)}
            </small>
          )}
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
