import { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronDown,
  Globe2,
  House,
  LayoutDashboard,
  LogOut,
  MapPin,
  RefreshCw,
  Sparkles,
  Sun,
  Moon,
  Sprout,
  Volume2,
  X,
} from "lucide-react";
import { Assistant, Launcher } from "./chat";
import "@fontsource-variable/fraunces/wght-italic.css";
import { type Farm, type Forecast, type Notice, type Lang } from "./model";
import { live, auth, request, Failed } from "./api";
import { languages, translate } from "./words";
import { Registration, Account, type Step } from "./forms";
import { Overview, Crops } from "./forecast";
import { Inbox } from "./inbox";
import "@fontsource-variable/manrope";
import "@fontsource-variable/noto-sans-devanagari";
import "./style.css";
const tabs = ["Overview", "Forecast", "Alerts", "My farm"] as const;
type Tab = (typeof tabs)[number];
const icons = [LayoutDashboard, ChartNoAxesCombined, Bell, House];
function App() {
  const [chat, ask] = useState(false),
    [accountOpen, setMenu] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node)) setMenu(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const date = new Date();
  const hr = Number(
    date.toLocaleTimeString("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: "Asia/Kolkata",
    }),
  );
  const greeting =
    hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";

  const [lang, switchLang] = useState<Lang>("en"),
    t = translate(lang);
  const [page, go] = useState<
    "home" | "auth" | "register" | "farm" | "loading" | "error"
  >(live ? "loading" : "home");
  const [step, setStep] = useState<Step>("Sign in");
  const [editing, setEditing] = useState(false);
  const [desktop, setDesktop] = useState(false);
  const [farm, profile] = useState<Farm>(),
    [report, forecast] = useState<Forecast>(),
    [messages, inbox] = useState<Notice[]>([]);
  const [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [tab, open] = useState<Tab>("Overview"),
    [note, notify] = useState("");
  const generation = useRef(0),
    last = useRef<string | undefined>(undefined);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page, tab]);
  function fail(e: unknown) {
    warn(
      e instanceof Failed && e.status === 401
        ? "Sign in again"
        : "Something went wrong. Try again.",
    );
  }
  async function loadInbox() {
    const n = generation.current;
    const res = await request<{ alerts: Notice[] }>("/farmers/me/alerts");
    if (generation.current !== n) return;
    inbox(res.alerts);
    const latest = res.alerts[0]?.id || "";
    if (last.current !== undefined && last.current !== latest && latest) {
      notify("New alert");
      if (
        desktop &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        try {
          new Notification(t("New alert"), {
            body: t("View alerts"),
            icon: "/mark.svg",
          });
        } catch {}
      }
    }
    last.current = latest;
  }
  async function refresh() {
    const n = generation.current;
    wait(true);
    warn("");
    try {
      const [r, m] = await Promise.allSettled([
        request<Forecast>("/farmers/me/forecast"),
        loadInbox(),
      ]);
      if (generation.current !== n) return;
      if (r.status === "fulfilled") forecast(r.value);
      else {
        forecast(undefined);
        fail(r.reason);
      }
      if (m.status === "rejected") fail(m.reason);
    } finally {
      if (n === generation.current) wait(false);
    }
  }
  async function login() {
    const n = generation.current;
    try {
      await (await auth()).getCurrentUser();
      if (n !== generation.current) return;
      const f = await request<Farm>("/farmers/me");
      if (n !== generation.current) return;
      profile(f);
      switchLang(f.language);
      go("farm");
      await refresh();
    } catch (e) {
      if (n !== generation.current) return;
      if (e instanceof Failed && e.status === 404) go("register");
      else if (e instanceof Error && e.name === "UserUnAuthenticatedException")
        go("home");
      else go("error");
    }
  }
  useEffect(() => {
    if (live) void login();
  }, []);
  useEffect(() => {
    if (page !== "farm") return;
    const handle = setInterval(() => {
      if (!document.hidden) loadInbox().catch(fail);
    }, 60000);
    const resume = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener("visibilitychange", resume);
    const update = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 1800000);
    return () => {
      clearInterval(handle);
      clearInterval(update);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [page, desktop]);
  async function exit() {
    ask(false);
    setMenu(false);
    generation.current++;
    last.current = undefined;
    profile(undefined);
    forecast(undefined);
    inbox([]);
    open("Overview");
    warn("");
    notify("");
    setEditing(false);
    setDesktop(false);
    wait(false);
    go("home");
    if (live) {
      try {
        await (await auth()).signOut();
      } catch {
        go("error");
      }
    }
  }
  function account(step: Step) {
    setStep(step);
    go("auth");
  }
  function create() {
    if (live) account("Create account");
  }
  function visit(k: Tab) {
    open(k);
    setMenu(false);
    if (k === "Alerts") notify("");
    if (k !== "My farm") setEditing(false);
  }
  const dashboard = page === "farm" && !!farm;
  const launch = () => ask(true);
  const language = (
    <label className="line lang">
      <Globe2 />
      <select
        value={lang}
        aria-label={t("Select language")}
        onChange={(e) => switchLang(e.target.value as Lang)}
      >
        {Object.entries(languages).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      <ChevronDown />
    </label>
  );
  return (
    <>
      <header>
        <div className="shell line between">
          <button
            className="brand"
            onClick={() =>
              dashboard
                ? visit("Overview")
                : page === "home"
                  ? window.scrollTo(0, 0)
                  : exit()
            }
            disabled={page === "loading"}
          >
            <img src="/mark.svg" alt="" />
            Frost<span>Guard</span>
          </button>
          {dashboard && (
            <nav>
              {tabs.map((k, i) => {
                const Icon = icons[i];
                return (
                  <button
                    key={k}
                    aria-current={tab === k ? "page" : undefined}
                    onClick={() => visit(k)}
                  >
                    <Icon />
                    {t(k)}
                    {k === "Alerts" && messages.length > 0 && (
                      <em>{messages.length}</em>
                    )}
                  </button>
                );
              })}
            </nav>
          )}
          <div className="line tools">
            {language}
            {dashboard && farm ? (
              <div ref={menu} className="menu">
                <button
                  className="line account"
                  aria-expanded={accountOpen}
                  aria-label={t("Account")}
                  onClick={() => setMenu(!accountOpen)}
                >
                  <span className="avatar">
                    {Array.from(farm.name)[0].toUpperCase()}
                  </span>
                  <ChevronDown />
                </button>
                {accountOpen && (
                  <div className="dropdown">
                    <strong>{farm.name}</strong>
                    <small>{farm.village}</small>
                    <button onClick={() => visit("My farm")}>
                      <House />
                      {t("My farm")}
                    </button>
                    <button onClick={exit}>
                      <LogOut />
                      {t("Exit")}
                    </button>
                  </div>
                )}
              </div>
            ) : page === "home" ? (
              live && (
                <button
                  className="outline login"
                  onClick={() => account("Sign in")}
                >
                  {t("Sign in")}
                </button>
              )
            ) : (
              page !== "loading" && (
                <button onClick={exit}>
                  <LogOut />
                  {t("Back")}
                </button>
              )
            )}
          </div>
        </div>
      </header>
      <main
        className={
          "shell " +
          (dashboard ? "dashboard" : "") +
          (tab === "Alerts" || tab === "My farm" ? " narrow" : "")
        }
      >
        {error && (
          <div className="line between wrap" role="alert">
            {t(error)}
            {dashboard && <button onClick={refresh}>{t("Try again")}</button>}
          </div>
        )}
        {page === "loading" && (
          <div className="loader" role="status">
            FrostGuard…
          </div>
        )}
        {page === "error" && (
          <section className="panel empty">
            <p>{t("Something went wrong. Try again.")}</p>
            <button onClick={login}>{t("Try again")}</button>
          </section>
        )}
        {page === "home" && (
          <>
            {!live && (
              <p role="alert">
                {t("Service is being configured. Please return later.")}
              </p>
            )}
            <section className="hero">
              <div className="heroContent">
                <div className="kicker line">
                  <Sprout />
                  {t("Early warning for farmers")}
                </div>
                <h1>
                  {t("See frost coming.")}
                  <br />
                  <i>{t("Protect your farm.")}</i>
                </h1>
                <p>
                  {t(
                    "See your forecast, track frost risk and get answers to everyday farming questions.",
                  )}
                </p>
                <div className="line wrap actions">
                  {live && (
                    <button className="primary" onClick={create}>
                      {t("Create account")}
                      <ArrowRight />
                    </button>
                  )}
                  {live && (
                    <button
                      className="outline"
                      onClick={() => account("Sign in")}
                    >
                      {t("Sign in")}
                      <ArrowUpRight />
                    </button>
                  )}
                </div>
              </div>
            </section>
            <div className="features">
              {[ChartNoAxesCombined, Volume2, Sparkles].map((Icon, i) => (
                <section key={i}>
                  <span className="tile">
                    <Icon />
                  </span>
                  <div>
                    <h2>
                      {t(
                        ["Hourly forecast", "Voice alerts", "Farm assistant"][
                          i
                        ],
                      )}
                    </h2>
                    <p>
                      {t(
                        [
                          "See the next two days in Indian time.",
                          "Listen in your preferred language.",
                          "Ask about crops, soil or livestock.",
                        ][i],
                      )}
                    </p>
                    {i === 2 && (
                      <button className="textbtn" onClick={launch}>
                        {t("Ask a question")}
                        <ArrowUpRight />
                      </button>
                    )}
                  </div>
                </section>
              ))}
            </div>
            <footer>{t("Check local conditions before acting.")}</footer>
          </>
        )}
        {page === "auth" && (
          <div className="authwrap">
            <div className="sideart" />
            <Account initial={step} onLogin={login} t={t} />
          </div>
        )}
        {page === "register" && (
          <Registration
            lang={lang}
            t={t}
            save={async (f) => {
              const n = generation.current;
              try {
                await request("/farmers/me", f);
              } catch (e) {
                if (!(e instanceof Failed && e.status === 409)) throw e;
              }
              if (n === generation.current) await login();
            }}
          />
        )}
        {dashboard && farm && (
          <>
            <section className="heading line between wrap">
              <div>
                <h1>
                  {tab === "Overview" ? (
                    <>
                      {t(greeting)}, {farm.name.split(" ")[0]}{" "}
                      {hr < 6 || hr >= 18 ? (
                        <Moon className="helloMoon" />
                      ) : (
                        <Sun className="helloSun" />
                      )}
                    </>
                  ) : (
                    t(tab === "Alerts" ? "Farm alerts" : tab)
                  )}
                </h1>
                <div className="line subline wrap">
                  {tab !== "Overview" && (
                    <span>
                      <MapPin />
                      {farm.village}
                    </span>
                  )}
                  <span>
                    <CalendarDays />
                    {date.toLocaleDateString(lang + "-IN", {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                      timeZone: "Asia/Kolkata",
                    })}
                  </span>
                </div>
              </div>
              <div className="line wrap actions">
                <button
                  title={t("Refresh")}
                  className="outline refresh"
                  aria-label={t("Refresh")}
                  onClick={refresh}
                  disabled={busy}
                >
                  <RefreshCw className={busy ? "spin" : ""} />
                </button>
                <button className="primary" onClick={launch}>
                  <Sparkles />
                  {t("Ask assistant")}
                </button>
              </div>
            </section>
            {note && (
              <div className="banner line wrap" role="status">
                <span>
                  <Bell />
                  {t(note)}
                </span>
                <div className="grow" />
                {tab !== "Alerts" && (
                  <button onClick={() => visit("Alerts")}>
                    {t("View alerts")}
                    <ArrowRight />
                  </button>
                )}
                <button aria-label={t("Close")} onClick={() => notify("")}>
                  <X />
                </button>
              </div>
            )}
            {(tab === "Overview" || tab === "Forecast") &&
              (report ? (
                <Overview
                  key={tab + report.min_at}
                  report={report}
                  t={t}
                  farm={farm}
                  lang={lang}
                  go={() => visit("Forecast")}
                  view={() => visit("My farm")}
                  full={tab === "Forecast"}
                />
              ) : busy ? (
                <div className="skeleton" />
              ) : (
                <section className="panel empty">
                  <h2>{t("Weather unavailable")}</h2>
                  <button onClick={refresh}>{t("Try again")}</button>
                </section>
              ))}
            {tab === "Alerts" && (
              <section className="stack">
                <div className="panel profile">
                  <strong>{t("Browser notifications")}</strong>
                  <p>
                    {t(
                      "Receive a notification while this site is open. Your alerts stay in the inbox.",
                    )}
                  </p>
                  <button
                    className="outline"
                    onClick={async () => {
                      if (!("Notification" in window))
                        return warn("Browser notifications unavailable.");
                      if (desktop) {
                        setDesktop(false);
                        return;
                      }
                      try {
                        const permission =
                          await Notification.requestPermission();
                        setDesktop(permission === "granted");
                        if (permission !== "granted")
                          warn("Browser notifications unavailable.");
                      } catch {
                        warn("Browser notifications unavailable.");
                      }
                    }}
                  >
                    {t(
                      desktop
                        ? "Disable browser notifications"
                        : "Enable browser notifications",
                    )}
                  </button>
                </div>
                <Inbox messages={messages} lang={lang} t={t} />
              </section>
            )}
            {tab === "My farm" &&
              (editing ? (
                <Registration
                  key={farm.name + farm.village}
                  initial={farm}
                  lang={lang}
                  t={t}
                  cancel={() => setEditing(false)}
                  save={async (f) => {
                    const n = generation.current;
                    const updated = await request<Farm>(
                      "/farmers/me",
                      f,
                      "PUT",
                    );
                    if (n !== generation.current) return;
                    profile(updated);
                    switchLang(updated.language);
                    setEditing(false);
                    await refresh();
                  }}
                />
              ) : (
                <div className="stack">
                  <div className="identity line">
                    <span className="avatar">
                      {Array.from(farm.name)[0].toUpperCase()}
                    </span>
                    <div>
                      <h2>{farm.name}</h2>
                      <p>{farm.village}</p>
                    </div>
                  </div>
                  <section className="panel profile">
                    {[
                      ["Latitude", farm.latitude],
                      ["Longitude", farm.longitude],
                      ["Alert language", languages[farm.language]],
                      [
                        "Frost alerts",
                        t((farm.alerts_enabled ?? true) ? "Enabled" : "Paused"),
                      ],
                      ["Minimum alert risk", t(farm.minimum_risk ?? "Medium")],
                      [
                        "Voice alerts",
                        t((farm.voice_alerts ?? true) ? "Enabled" : "Disabled"),
                      ],
                      [
                        "AI alert prioritization",
                        t(farm.ai_alerts ? "Enabled" : "Disabled"),
                      ],
                      [
                        "Email alerts",
                        t(farm.email_alerts ? "Enabled" : "Disabled"),
                      ],
                    ].map(([k, v]) => (
                      <div className="line between" key={k}>
                        <span>{t(k)}</span>
                        <strong>{v}</strong>
                      </div>
                    ))}
                  </section>
                  <Crops farm={farm} report={report} lang={lang} t={t} />
                  <div className="line between">
                    <button
                      className="primary"
                      onClick={() => setEditing(true)}
                    >
                      {t("Edit farm and preferences")}
                    </button>
                    <button className="outline" onClick={exit}>
                      <LogOut />
                      {t("Exit")}
                    </button>
                  </div>
                </div>
              ))}
          </>
        )}
        <details className="privacy">
          <summary>{t("Data and privacy")}</summary>
          <p>
            {t(
              "Your email is managed by Cognito. Farm details and coordinates are stored in AWS Sydney. Rounded coordinates are used to request weather.",
            )}
          </p>
          <p>
            {t(
              "AI chat sends your question and up to three earlier questions to Bedrock. Do not include personal details. Alerts expire after 30 days and stored voice clips after 7 days.",
            )}
          </p>
          <p>
            {t(
              "Use the notification preferences to pause alerts or stop email. Browser voice features may use your browser's speech service.",
            )}
          </p>
        </details>
      </main>
      {live && (dashboard || page === "home") && (
        <>
          <Launcher label={t("Farm assistant")} show={launch} />
          <Assistant
            key={page}
            t={t}
            lang={lang}
            report={report}
            guest={page === "home"}
            signin={() => {
              ask(false);
              account("Sign in");
            }}
            visible={chat}
            close={() => ask(false)}
          />
        </>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
