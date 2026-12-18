import { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  Bell,
  BookOpen,
  CalendarClock,
  Globe2,
  House,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessageCircleQuestion,
  RefreshCw,
  Snowflake,
  Volume2,
} from "lucide-react";
import {
  type Farm,
  type Forecast,
  type Notice,
  type Data,
  type Lang,
} from "./model";
import { live, invalid, auth, request, Failed, admin, demo } from "./api";
import { languages, translate } from "./words";
import { Registration, Account, type Step } from "./forms";
import { Overview } from "./forecast";
import { Inbox, Ask } from "./inbox";
import "@fontsource-variable/manrope";
import "@fontsource-variable/noto-sans-devanagari";
import "./style.css";
const tabs = ["Overview", "Alerts", "Ask", "My farm"] as const;
type Tab = (typeof tabs)[number];
const titles = {
  Overview: "Farm overview",
  Alerts: "Farm alerts",
  Ask: "Ask Frost Guard",
  "My farm": "My farm",
};
const icons = [LayoutDashboard, Bell, MessageCircleQuestion, House];
const sampleFarm: Farm = {
  name: "Asha",
  village: "Nashik",
  crops: ["grape", "tomato"],
  livestock: ["goat"],
  latitude: "19.9975",
  longitude: "73.7898",
  consent: true,
  language: "en",
};
function App() {
  const [lang, switchLang] = useState<Lang>("en"),
    t = translate(lang);
  const [page, go] = useState<
    "home" | "auth" | "register" | "farm" | "loading" | "error"
  >(live ? "loading" : "home");
  const [step, setStep] = useState<Step>("Sign in"),
    [sample, setDemo] = useState(false),
    [canSim, allow] = useState(false);
  const [farm, profile] = useState<Farm>(),
    [report, forecast] = useState<Forecast>(),
    [messages, inbox] = useState<Notice[]>([]);
  const [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [tab, open] = useState<Tab>("Overview"),
    [note, notify] = useState("");
  const [cold, freeze] = useState(false),
    generation = useRef(0),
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
    if (last.current !== undefined && last.current !== latest && latest)
      notify("New alert");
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
      const who = await (await auth()).getCurrentUser();
      if (n !== generation.current) return;
      setDemo(false);
      allow(!!admin && who.userId === admin);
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
    if (page !== "farm" || sample) return;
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
  }, [page, sample]);
  async function exit() {
    generation.current++;
    last.current = undefined;
    profile(undefined);
    forecast(undefined);
    inbox([]);
    open("Overview");
    warn("");
    notify("");
    freeze(false);
    wait(false);
    go("home");
    if (!sample && live) {
      try {
        await (await auth()).signOut();
      } catch {
        go("error");
      }
    }
    setDemo(false);
    allow(false);
  }
  async function preview(f: Farm, cold = false) {
    const n = generation.current;
    wait(true);
    warn("");
    try {
      const result = await request<Data>("/demo/farm?cold=" + cold, f);
      if (generation.current !== n) return;
      setDemo(true);
      profile(f);
      forecast(result.forecast);
      inbox(result.alerts);
      freeze(cold);
      allow(true);
      go("farm");
      notify(cold ? "New alert" : "");
    } catch (e) {
      fail(e);
      throw e;
    } finally {
      if (n === generation.current) wait(false);
    }
  }
  async function simulate() {
    if (!farm) return;
    if (sample) {
      try {
        await preview(farm, !cold);
        open("Overview");
      } catch {}
      return;
    }
    const n = generation.current;
    wait(true);
    warn("");
    try {
      const res = await request<{ result: string }>("/admin/simulate", {});
      if (n !== generation.current) return;
      await loadInbox();
      if (n !== generation.current) return;
      notify(res.result === "duplicate" ? "Already in inbox" : "New alert");
      open("Alerts");
    } catch (e) {
      if (n === generation.current) fail(e);
    } finally {
      if (n === generation.current) wait(false);
    }
  }
  function account(step: Step) {
    setStep(step);
    go("auth");
  }
  function create() {
    if (live) account("Create account");
    else if (demo) {
      setDemo(true);
      go("register");
    }
  }
  const demoButton = demo && (
    <button
      className="primary"
      disabled={busy}
      onClick={() => preview({ ...sampleFarm, language: lang }).catch(() => {})}
    >
      {t("Open sample farm")}
      <ArrowRight />
    </button>
  );
  const nav = page === "farm" && (
    <nav>
      {tabs.map((k, i) => {
        const Icon = icons[i];
        return (
          <button
            key={k}
            aria-current={tab === k ? "page" : undefined}
            onClick={() => {
              open(k);
              notify("");
            }}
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
  );
  return (
    <>
      <header>
        <div className="shell line between">
          <div className="brand">
            <img src="/mark.svg" alt="" />
            Frost Guard
          </div>
          {nav}
          <div className="line tools">
            <label className="line lang">
              <Globe2 />
              <select
                aria-label="Language"
                value={lang}
                onChange={(e) => switchLang(e.target.value as Lang)}
              >
                {Object.entries(languages).map(([k, name]) => (
                  <option key={k} value={k}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            {page === "home"
              ? live && (
                  <button onClick={() => account("Sign in")}>
                    {t("Sign in")}
                  </button>
                )
              : page !== "loading" && (
                  <button
                    className="exit"
                    disabled={busy}
                    aria-label={t("Exit")}
                    onClick={exit}
                  >
                    <LogOut />
                    <span>{t(page === "farm" ? "Exit" : "Back")}</span>
                  </button>
                )}
          </div>
        </div>
      </header>
      <main
        className={
          "shell " + (page === "farm" && tab !== "Overview" ? "narrow" : "")
        }
      >
        {error && (
          <p role="alert">
            {t(error)}{" "}
            {page === "farm" && !sample && (
              <button onClick={refresh}>{t("Try again")}</button>
            )}
          </p>
        )}
        {page === "loading" && <div className="empty">…</div>}
        {page === "error" && (
          <div className="empty">
            <p>{t("Something went wrong. Try again.")}</p>
            <button onClick={login}>{t("Try again")}</button>
          </div>
        )}
        {page === "home" && (
          <>
            {(invalid || (!demo && !live)) && (
              <p role="alert">
                Check the three Sydney settings in .env.local and rebuild.
              </p>
            )}
            <section className="land hero">
              <div className="kicker line">
                <Snowflake />
                {t("Early warning for farmers")}
              </div>
              <h1>
                {t("See frost coming.")}
                <br />
                <span>{t("Protect your farm.")}</span>
              </h1>
              <p>
                {t(
                  "See when temperatures could drop, which crops are at risk and how to prepare your farm.",
                )}
              </p>
              <div className="line wrap">
                {live && (
                  <button className="primary" onClick={create}>
                    {t("Create account")}
                    <ArrowRight />
                  </button>
                )}
                {demoButton}
                {demo && !live && (
                  <button className="outline" onClick={create}>
                    {t("Create a farm")}
                  </button>
                )}
              </div>
            </section>
            <section className="features">
              {[CalendarClock, Volume2, BookOpen].map((Icon, i) => (
                <div key={i}>
                  <span>
                    <Icon />
                  </span>
                  <div>
                    <h2>
                      {t(
                        ["Hourly forecast", "Voice alerts", "Farm guidance"][i],
                      )}
                    </h2>
                    <p>
                      {t(
                        [
                          "See the next two days in Indian time.",
                          "Listen in your preferred language.",
                          "Read answers with sources.",
                        ][i],
                      )}
                    </p>
                  </div>
                </div>
              ))}
            </section>
            <footer>
              {demo && t("Local demo") + " · "}
              {t("Check local conditions before acting.")}
            </footer>
          </>
        )}
        {page === "auth" && <Account initial={step} onLogin={login} t={t} />}
        {page === "register" && (
          <Registration
            lang={lang}
            t={t}
            sample={sample}
            save={async (f) => {
              const n = generation.current;
              if (sample) {
                await preview(f);
                if (n === generation.current) switchLang(f.language);
              } else {
                try {
                  await request("/farmers/me", f);
                } catch (e) {
                  if (!(e instanceof Failed && e.status === 409)) throw e;
                }
                if (n === generation.current) await login();
              }
            }}
          />
        )}
        {page === "farm" && farm && (
          <>
            <div className="heading line between wrap">
              <div>
                <div className="line location">
                  <MapPin />
                  {farm.village}
                  {sample && <span className="tag">{t("Local demo")}</span>}
                </div>
                <h1>{t(titles[tab])}</h1>
              </div>
              <div className="line wrap">
                {!sample && (
                  <button
                    aria-label={t("Refresh")}
                    className="soft"
                    onClick={refresh}
                    disabled={busy}
                  >
                    <RefreshCw />
                  </button>
                )}
                {canSim && (tab === "Overview" || tab === "Alerts") && (
                  <button
                    className="primary"
                    onClick={simulate}
                    disabled={busy}
                  >
                    <Snowflake />
                    {t(cold ? "Reset weather" : "Simulate cold wave")}
                  </button>
                )}
              </div>
            </div>
            {note && (
              <div className="banner line between" role="status">
                <span>
                  <Bell />
                  {t(note)}
                </span>
                <button
                  onClick={() => {
                    open("Alerts");
                    notify("");
                  }}
                >
                  {t("View alerts")}
                  <ArrowRight />
                </button>
              </div>
            )}
            {tab === "Overview" &&
              (report ? (
                <Overview report={report} lang={lang} t={t} />
              ) : (
                busy && <div className="empty">…</div>
              ))}
            {tab === "Alerts" && (
              <Inbox messages={messages} lang={lang} t={t} sample={sample} />
            )}
            {tab === "Ask" && (
              <Ask key={lang} t={t} sample={sample} lang={lang} />
            )}
            {tab === "My farm" && (
              <div className="panel profile">
                {[
                  ["Name", farm.name],
                  ["Village", farm.village],
                  ["Latitude", farm.latitude],
                  ["Longitude", farm.longitude],
                  ["Crops", farm.crops.map(t).join(", ")],
                  ["Livestock", farm.livestock.map(t).join(", ")],
                  ["Alert language", languages[farm.language]],
                ].map(([k, v]) => (
                  <div className="line between" key={k}>
                    <span>{t(k)}</span>
                    <strong>{v || "—"}</strong>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
