import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Mic,
  MicOff,
  ArrowUpRight,
  Check,
  Copy,
  Plus,
  Sparkles,
  X,
  MessageCircle,
  Volume2,
  Square,
} from "lucide-react";
import { request, Failed } from "./api";
import {
  chatHistory,
  clock,
  type Answer,
  type Forecast,
  type Lang,
} from "./model";
import type { T } from "./words";
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult:
    | ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
    | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};
type Turn = { question: string; response?: Answer; error?: boolean };
export type ChatProps = {
  lang: Lang;
  t: T;
  report?: Forecast;
  guest: boolean;
  signin: () => void;
  visible: boolean;
  close: () => void;
};
export function Assistant({
  lang,
  t,
  report,
  guest,
  signin,
  visible,
  close,
}: ChatProps) {
  const [turns, update] = useState<Turn[]>([]),
    [draft, type] = useState(""),
    [copied, copy] = useState(-1),
    [voice, setVoice] = useState(-1);
  const [listening, setListening] = useState(false),
    [audioError, setAudioError] = useState("");
  const recognition = useRef<Recognition | null>(null),
    audio = useRef<HTMLAudioElement | null>(null),
    speechSeq = useRef(0);
  const recognizer =
    (window as SpeechWindow).SpeechRecognition ||
    (window as SpeechWindow).webkitSpeechRecognition;
  function stopVoice() {
    speechSeq.current++;
    audio.current?.pause();
    audio.current = null;
    window.speechSynthesis?.cancel();
  }
  function stopMic() {
    const mic = recognition.current;
    recognition.current = null;
    mic?.abort();
    setListening(false);
  }
  function dictate() {
    if (listening) {
      stopMic();
      return;
    }
    if (!recognizer) return;
    setAudioError("");
    const mic = new recognizer();
    recognition.current = mic;
    mic.lang = lang + "-IN";
    mic.interimResults = false;
    mic.continuous = false;
    mic.onresult = (e) => {
      if (recognition.current === mic) {
        type(e.results[0][0].transcript.slice(0, 400));
        input.current?.focus();
      }
    };
    mic.onerror = () => {
      if (recognition.current === mic)
        setAudioError("Microphone unavailable. Type your question.");
    };
    mic.onend = () => {
      if (recognition.current === mic) {
        recognition.current = null;
        setListening(false);
      }
    };
    try {
      mic.start();
      setListening(true);
    } catch {
      stopMic();
      setAudioError("Microphone unavailable. Type your question.");
    }
  }
  const list = useRef<HTMLDivElement>(null),
    box = useRef<HTMLDialogElement>(null),
    input = useRef<HTMLTextAreaElement>(null),
    generation = useRef(0);
  const last = turns.at(-1),
    busy = !!last && !last.error && !last.response;
  const suggestions = [
    ...(report ? ["What is my frost risk?"] : []),
    "How does drip irrigation work?",
    "How do I protect tomatoes and goats from frost?",
    "How do I test my soil?",
  ];
  useEffect(() => {
    const el = box.current!;
    if (visible) {
      el.showModal();
      if (window.innerWidth > 700) input.current?.focus();
    } else {
      el.close();
      setVoice(-1);
    }
    return () => {
      el.close();
      stopVoice();
      stopMic();
    };
  }, [visible]);
  useEffect(() => {
    if (visible && list.current)
      list.current.scrollTop = list.current.scrollHeight;
  }, [visible, turns]);
  function clear() {
    generation.current++;
    update([]);
    type("");
    copy(-1);
    setVoice(-1);
    stopVoice();
    stopMic();
    setAudioError("");
    input.current?.focus();
  }
  async function speak(a: Answer, i: number) {
    stopVoice();
    setVoice(-1);
    setAudioError("");
    if (i === voice) return;
    const seq = speechSeq.current;
    setVoice(i);
    const done = () => {
      if (seq === speechSeq.current) setVoice(-1);
    };
    const fail = () => {
      if (seq === speechSeq.current) {
        done();
        setAudioError("Voice unavailable. Read the text below.");
      }
    };
    const text = a.answer.replace(/\[\d+\]/g, "").slice(0, 2200);
    if (!guest && a.language !== "mr") {
      try {
        const { audio: base64 } = await request<{ audio: string }>(
          "/advisory/speak",
          { text, language: a.language },
        );
        if (seq !== speechSeq.current) return;
        const player = new Audio("data:audio/mpeg;base64," + base64);
        audio.current = player;
        player.onended = done;
        player.onerror = fail;
        await player.play();
        return;
      } catch {}
    }
    if (seq !== speechSeq.current) return;
    try {
      const voices = speechSynthesis.getVoices();
      const match = voices.find((v) =>
        v.lang.toLowerCase().startsWith(a.language),
      );
      if (!match) {
        fail();
        return;
      }
      const msg = new SpeechSynthesisUtterance(text);
      msg.lang = a.language + "-IN";
      msg.voice = match;
      msg.onend = done;
      msg.onerror = fail;
      speechSynthesis.speak(msg);
    } catch {
      fail();
    }
  }
  async function send(text: string) {
    const question = text.trim();
    if (listening) stopMic();
    if (!question || busy || question.length > 400 || !/\p{L}/u.test(question))
      return;
    const seq = ++generation.current;
    const history = chatHistory(turns);
    const before = turns.filter((x) => !x.error).slice(-39);
    update([...before, { question }]);
    type("");
    copy(-1);
    try {
      let response: Answer;
      const askWeather =
        question === t("What is my frost risk?") ||
        /^(?:(what(?:'s| is) (?:the |my )?|show (?:my )?)?(?:frost risk|weather|temperature|forecast|farm forecast)(?: (?:now|today|on my farm|right now))?)\s*[?.!]*$/i.test(
          question,
        );
      if (guest) {
        const hi =
          /^(?:hi+|hey|hello|namaste|namaskar|हाय|नमस्ते|नमस्कार)[!. ]*$/i.test(
            question,
          );
        response = {
          mode: "local",
          language: lang,
          status: hi ? "answered" : "guest",
          answer: t(
            hi
              ? "Hello! Sign in for personal farm guidance."
              : "Sign in to ask farm questions.",
          ),
          citations: [],
        };
      } else if (askWeather && report) {
        const h = report.hourly[0];
        response = {
          mode: "dashboard",
          status: "answered",
          language: lang,
          citations: [],
          answer:
            (report.stale
              ? t("Stale forecast. New alerts are paused.") + "\n"
              : "") +
            t("Current forecast") +
            " · " +
            h.temperature_c +
            "°C\n" +
            t("Frost risk") +
            " · " +
            t(report.risk) +
            "\n" +
            t("48-hour low") +
            " · " +
            report.min_c +
            "°C · " +
            clock(report.min_at, lang) +
            " IST",
        };
      } else {
        response = await request<Answer>("/advisory/ask", {
          question,
          language: lang,
          ...(history.length ? { history } : {}),
        });
      }
      if (seq === generation.current)
        update([...before, { question, response }]);
    } catch (e) {
      if (seq === generation.current) {
        update([...before, { question, error: true }]);
        if (e instanceof Failed && e.status === 429)
          setAudioError("Hourly question limit reached. Try again later.");
      }
    }
  }
  return (
    <dialog
      className="assistant"
      aria-label={t("Farm assistant")}
      ref={box}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section className="talk">
        <div className="chathead line">
          <span className="gem">
            <Sparkles />
          </span>
          <h2>{t("Farm assistant")}</h2>
          <div className="grow" />
          <button
            title={t("New chat")}
            aria-label={t("New chat")}
            onClick={clear}
          >
            <Plus />
          </button>
          <button aria-label={t("Close")} onClick={close}>
            <X />
          </button>
        </div>
        <div className="chatlog" ref={list} aria-live="polite" role="log">
          {!turns.length && (
            <div className="starter">
              <img src="/mark.svg" alt="" />
              <h2>{t("Hi! How can I help with your farm?")}</h2>
              <p>{t("Ask about crops, soil or livestock.")}</p>
              {guest ? (
                <button className="primary" onClick={signin}>
                  {t("Sign in")}
                  <ArrowUpRight />
                </button>
              ) : (
                suggestions.map((q) => (
                  <button key={q} onClick={() => send(t(q))}>
                    {t(q)}
                    <ArrowUpRight />
                  </button>
                ))
              )}
            </div>
          )}
          {turns.map(({ question, response: a, error }, i) => (
            <div className="turn" key={i}>
              <div className="mine">{question}</div>
              {error ? (
                <div role="alert">
                  {t("Something went wrong. Try again.")}{" "}
                  <button onClick={() => send(question)}>
                    {t("Try again")}
                  </button>
                </div>
              ) : !a ? (
                <div className="thinking">
                  <Sparkles />
                  {t("Thinking…")}
                </div>
              ) : (
                <div className="reply" lang={a.language}>
                  <div className="line by">
                    <Sparkles />
                    {a.mode === "bedrock"
                      ? "Bedrock · " +
                        (a.citations.length
                          ? t("Source")
                          : t("General AI guidance"))
                      : t(
                          a.mode === "dashboard"
                            ? "Farm data"
                            : a.mode === "local_fallback"
                              ? "Local fallback"
                              : "Local guide",
                        )}
                  </div>
                  <div className="response">{a.answer}</div>
                  {a.citations.map((c) => (
                    <a
                      key={c.number}
                      href={c.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      [{c.number}] {c.title} · {c.publisher}
                      <ArrowUpRight />
                    </a>
                  ))}
                  {guest && (
                    <button className="primary" onClick={signin}>
                      {t("Sign in")}
                    </button>
                  )}
                  <div className="line replytools">
                    {navigator.clipboard && (
                      <button
                        aria-label={t(copied === i ? "Copied" : "Copy")}
                        title={t("Copy")}
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(a.answer);
                            copy(i);
                          } catch {
                            copy(-1);
                          }
                        }}
                      >
                        {copied === i ? <Check /> : <Copy />}
                      </button>
                    )}
                    {(!guest || "speechSynthesis" in window) && (
                      <button
                        title={t("Listen")}
                        aria-label={t(voice === i ? "Stop" : "Listen")}
                        onClick={() => speak(a, i)}
                      >
                        {voice === i ? <Square /> : <Volume2 />}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
        <form
          className="composer"
          onSubmit={(e) => {
            e.preventDefault();
            send(draft);
          }}
        >
          {audioError && <p role="status">{t(audioError)}</p>}
          <div className="line">
            {recognizer && !guest && (
              <button
                type="button"
                className="mic"
                aria-pressed={listening}
                title={t(listening ? "Stop recording" : "Speak question")}
                aria-label={t(listening ? "Stop recording" : "Speak question")}
                onClick={dictate}
              >
                {listening ? <MicOff /> : <Mic />}
              </button>
            )}
            <textarea
              ref={input}
              value={draft}
              onChange={(e) => type(e.target.value)}
              maxLength={400}
              rows={2}
              placeholder={t("Ask about your farm…")}
              aria-label={t("Ask a question")}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.nativeEvent.isComposing &&
                  !e.shiftKey
                ) {
                  e.preventDefault();
                  send(draft);
                }
              }}
            />
            <button
              className="send"
              type="submit"
              disabled={busy || !/\p{L}/u.test(draft)}
              aria-label={t("Send question")}
            >
              <ArrowUp />
            </button>
          </div>
          <small>
            {t(
              guest
                ? "Keep personal details out of questions."
                : "Last 3 questions may go to Bedrock. Avoid personal details.",
            )}
          </small>
          {recognizer && !guest && (
            <small>{t("Voice input uses your browser speech service.")}</small>
          )}
        </form>
      </section>
    </dialog>
  );
}
export function Launcher({ show, label }: { show: () => void; label: string }) {
  return (
    <button
      className="launcher"
      aria-label={label}
      title={label}
      onClick={show}
    >
      <MessageCircle />
      <Sparkles />
    </button>
  );
}
