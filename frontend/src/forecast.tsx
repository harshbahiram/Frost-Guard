import { temperatureScale } from "./model";
import { useState } from "react";
import {
  ArrowUpRight,
  ChartSpline,
  ChevronDown,
  ChevronRight,
  Clock3,
  Cloud,
  CloudMoon,
  CloudSun,
  Leaf,
  Moon,
  ShieldCheck,
  Snowflake,
  Sprout,
  Sun,
  Wind,
  TriangleAlert,
  MapPin,
} from "lucide-react";
import { clock, type Forecast, type Lang, type Hour, type Farm } from "./model";
import type { T } from "./words";
type Props = { report: Forecast; lang: Lang; t: T };
const reason: Record<string, string> = {
  cold_threshold: "Cold threshold",
  cool_threshold: "Cool temperature",
  sensitive_crop: "Sensitive crop",
  clear_calm_night: "Clear, calm night",
  above_watch_threshold: "Above watch threshold",
};
const fmt = (n: number) => Number(n.toFixed(1));
function condition(h: Hour) {
  return h.cloud_pct > 70
    ? "Cloudy"
    : h.cloud_pct >= 25
      ? "Partly cloudy"
      : "Clear sky";
}
function Sky({ h }: { h: Hour }) {
  const Icon =
    h.cloud_pct > 70
      ? Cloud
      : h.daylight
        ? h.cloud_pct >= 25
          ? CloudSun
          : Sun
        : h.cloud_pct >= 25
          ? CloudMoon
          : Moon;
  return <Icon className={h.daylight ? "sun" : "moon"} />;
}
function Card({
  report: r,
  t,
  lang,
  farm,
  go,
}: Props & { farm: Farm; go: () => void }) {
  const h = r.hourly[0];
  return (
    <section className="vista">
      <div className="now">
        <div className="line place">
          <MapPin />
          {farm.village}
          <span>·</span>
          {clock(h.time, lang, false)} IST
        </div>
        <div className="line degree">
          <Sky h={h} />
          <strong>
            {fmt(h.temperature_c)}
            <sup>°C</sup>
          </strong>
          <div>
            {t(condition(h))}
            <small>{t("Current forecast")}</small>
          </div>
        </div>
        <div className="line air">
          <span>
            <Wind />
            {t("Wind")} <b>{fmt(h.wind_kmh)} km/h</b>
          </span>
          <span>
            <Cloud />
            {t("Cloud cover")} <b>{fmt(h.cloud_pct)}%</b>
          </span>
        </div>
      </div>
      <button className={"riskbox " + r.risk} onClick={go}>
        <span className="riskicon">
          {r.risk === "Low" ? <ShieldCheck /> : <TriangleAlert />}
        </span>
        <span>
          <b>
            {t("Frost risk")} · {t(r.risk)}
          </b>
          <small>
            {t("48-hour low")} · {fmt(r.min_c)}°C
          </small>
        </span>
        <ChevronRight />
      </button>
    </section>
  );
}
function Chart({
  report: r,
  t,
  lang,
  full = false,
}: Props & { full?: boolean }) {
  const [period, range] = useState(full ? 48 : 24),
    [picked, set] = useState<number | null>(null);
  const rows = r.hourly.slice(0, period);
  const temps = rows.map((h) => h.temperature_c);
  const min = Math.min(...temps);
  const index =
    picked !== null && picked < period ? picked : temps.indexOf(min);
  const h = rows[index],
    n = period - 1;
  const { step, bottom, yy } = temperatureScale(temps);
  const pts = temps.map((temp, i) => [(i * 700) / n, yy(temp) * 1.7]);
  const d = pts
    .map(([x, y], i) =>
      i
        ? "C" +
          [
            (x + pts[i - 1][0]) / 2,
            pts[i - 1][1],
            (x + pts[i - 1][0]) / 2,
            y,
            x,
            y,
          ].join(" ")
        : "M0 " + y,
    )
    .join(" ");
  const percent = (index * 100) / n;
  return (
    <article className="panel chart">
      <div className="line between">
        <h2>
          <ChartSpline />
          {t("Hourly temperature")}
        </h2>
        <div className="seg">
          {[24, 48].map((p) => (
            <button
              key={p}
              aria-pressed={period === p}
              onClick={() => {
                range(p);
                set(null);
              }}
            >
              {p}h
            </button>
          ))}
        </div>
      </div>
      <div className="line chartinfo">
        <span className="dot" />
        {t("Temperature")} (°C)
        <span className="dot riskdot" />
        {t("Frost risk")}
      </div>
      <div className="plot">
        {[0, 1, 2, 3, 4].map((i) => (
          <div className="rule" key={i} style={{ top: i * 25 + "%" }}>
            <small>{bottom + (4 - i) * step}°</small>
          </div>
        ))}
        <svg
          viewBox="0 0 700 170"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="wash" x2="0" y2="1">
              <stop stopColor="#60c98c" stopOpacity=".34" />
              <stop offset="1" stopColor="#60c98c" stopOpacity=".015" />
            </linearGradient>
          </defs>
          {rows.map(
            (row, i) =>
              row.risk !== "Low" && (
                <rect
                  key={i}
                  x={Math.max(0, ((i - 0.5) * 700) / n)}
                  width={(700 / n) * (i === n || i === 0 ? 0.5 : 1)}
                  y="0"
                  height="170"
                  fill={row.risk === "High" ? "#ffddc4" : "#fff1cd"}
                />
              ),
          )}
          <path d={d + " L700 170 H0Z"} fill="url(#wash)" />
          <path
            d={d}
            fill="none"
            stroke="#148658"
            strokeWidth="2.7"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <div className="stick" style={{ left: percent + "%" }} />
        <i style={{ left: percent + "%", top: yy(h.temperature_c) + "%" }} />
        <div
          className={"hint" + (yy(h.temperature_c) < 24 ? " down" : "")}
          style={{
            left: "clamp(52px," + percent + "%,100% - 52px)",
            top: yy(h.temperature_c) + "%",
          }}
        >
          {clock(h.time, lang, false)} · <b>{fmt(h.temperature_c)}°C</b>
        </div>
        <input
          type="range"
          min="0"
          max={n}
          value={index}
          onChange={(e) => set(Number(e.target.value))}
          onPointerMove={(e) => {
            if (e.pointerType === "mouse") {
              const rect = e.currentTarget.getBoundingClientRect();
              set(
                Math.max(
                  0,
                  Math.min(
                    n,
                    Math.round(((e.clientX - rect.left) / rect.width) * n),
                  ),
                ),
              );
            }
          }}
          aria-label={t("Hourly forecast")}
          aria-valuetext={clock(h.time, lang) + " " + h.temperature_c + "°C"}
        />
      </div>
      <div className="line ticks between">
        {Array.from({ length: 7 }, (_, i) => Math.round((i * n) / 6)).map(
          (i) => (
            <button key={i} onClick={() => set(i)}>
              {clock(rows[i].time, lang, false)}
            </button>
          ),
        )}
      </div>
      <div className="line wrap details">
        <span>
          <Sky h={h} />
          {clock(h.time, lang)} IST
        </span>
        <span>
          <Wind />
          {fmt(h.wind_kmh)} km/h
        </span>
        <span>
          <Cloud />
          {fmt(h.cloud_pct)}%
        </span>
        <span className={"tag " + h.risk}>{t(h.risk + " risk")}</span>
      </div>
    </article>
  );
}
const glyphs: Record<string, string> = {
  grape: "🍇",
  grapes: "🍇",
  tomato: "🍅",
  tomatoes: "🍅",
  papaya: "🌱",
  nursery: "🌱",
  banana: "🍌",
  onion: "🧅",
  wheat: "🌾",
  goat: "🐐",
  cattle: "🐄",
  poultry: "🐓",
  sheep: "🐑",
};
export function Crops({
  report: r,
  farm,
  t,
  go,
  lang,
}: Omit<Props, "report"> & { report?: Forecast; farm: Farm; go?: () => void }) {
  const [item, show] = useState("");
  return (
    <article className="panel crops">
      <div className="line between">
        <h2>
          <Sprout />
          {t("Farm status")}
        </h2>
        {go && (
          <button className="textbtn" onClick={go}>
            {t("View farm")}
            <ArrowUpRight />
          </button>
        )}
      </div>
      {[...farm.crops, ...farm.livestock].map((key, i) => {
        const isCrop = i < farm.crops.length,
          risk = isCrop ? r?.crop_risk[key] : r?.weather_risk,
          expanded = key === item;
        return (
          <div key={key} className="croprow">
            <button
              onClick={() => show(expanded ? "" : key)}
              aria-expanded={expanded}
            >
              <span className="glyph" aria-hidden="true">
                {glyphs[key] || "🌱"}
              </span>
              <span className="cap">{t(key)}</span>
              <span className="grow" />
              {isCrop && risk ? (
                <span className={"tag " + risk}>{t(risk + " risk")}</span>
              ) : (
                <small>{t(isCrop ? "Crops" : "Livestock")}</small>
              )}
              <ChevronDown />
            </button>
            {expanded && (
              <p>
                {isCrop ? t("Frost risk by crop") : t("Frost risk")} ·{" "}
                {risk ? t(risk) : "—"}
                {r && (
                  <>
                    {" "}
                    · {t("48-hour low")} {r.min_c}°C · {clock(r.min_at, lang)}{" "}
                    IST
                  </>
                )}
                <br />
                {t("Check local conditions before acting.")}
              </p>
            )}
          </div>
        );
      })}
    </article>
  );
}
function Windows({ report: r, t, lang }: Props) {
  return (
    <article className="panel windows">
      <h2>
        <Clock3 />
        {t("Risk windows")}
      </h2>
      {!r.windows.length ? (
        <p>{t("No high or medium risk in the next 48 hours.")}</p>
      ) : (
        r.windows.map((w) => (
          <div key={w.start} className="window">
            <div className="line between">
              <span className={"tag " + w.risk}>{t(w.risk + " risk")}</span>
              <b>{w.min_c}°C</b>
            </div>
            <p>
              {clock(w.start, lang)} – {clock(w.end_exclusive, lang)} IST
            </p>
          </div>
        ))
      )}
    </article>
  );
}
export function Overview(
  props: Props & {
    farm: Farm;
    go: () => void;
    view: () => void;
    full: boolean;
  },
) {
  const { report: r, t, lang, full } = props;
  const [only, toggle] = useState(false),
    [day, switchDay] = useState(0);
  const hours = r.hourly
    .slice(day * 24, day * 24 + 24)
    .filter((h) => !only || h.risk !== "Low");
  return (
    <>
      {r.stale && (
        <p role="alert">{t("Stale forecast. New alerts are paused.")}</p>
      )}
      {!full && <Card {...props} />}
      <div className="columns">
        <Chart {...props} />
        {full ? <Windows {...props} /> : <Crops {...props} go={props.view} />}
      </div>
      {full ? (
        <section className="panel hourly">
          <div className="line between wrap">
            <h2>
              <Clock3 />
              {t("Hourly details")}
            </h2>
            <div className="line wrap">
              <button
                className="textbtn"
                aria-pressed={only}
                onClick={() => toggle(!only)}
              >
                <Snowflake />
                {t(only ? "All hours" : "At risk")}
              </button>
              <div className="seg">
                {[0, 1].map((n) => (
                  <button
                    key={n}
                    aria-pressed={day === n}
                    onClick={() => switchDay(n)}
                  >
                    {t(n ? "Day 2" : "Day 1")}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {["Time", "Temperature", "Wind", "Cloud", "Risk"].map((k) => (
                    <th key={k}>{t(k)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {hours.map((h) => (
                  <tr key={h.time}>
                    <td>{clock(h.time, lang)} IST</td>
                    <td>
                      <Sky h={h} /> {h.temperature_c}°C
                    </td>
                    <td>{h.wind_kmh} km/h</td>
                    <td>{h.cloud_pct}%</td>
                    <td>
                      <span className={"tag " + h.risk}>{t(h.risk)}</span>{" "}
                      {t(reason[h.reason] || h.reason)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!hours.length && <p>{t("No elevated risk in this forecast.")}</p>}
        </section>
      ) : (
        <button className="line viewforecast" onClick={props.go}>
          <Leaf />
          {t("Open forecast")}
          <ChevronRight />
        </button>
      )}
      <footer>
        {t("Updated")} {clock(r.fetched_at, lang)} IST ·{" "}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
          Open-Meteo · {r.data_status}
        </a>{" "}
        · {t("Check your field before acting.")}
      </footer>
    </>
  );
}
