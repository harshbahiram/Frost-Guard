import { useState } from "react";
import {
  Cloud,
  Wind,
  Clock3,
  ThermometerSnowflake,
  Leaf,
  Sun,
  Moon,
} from "lucide-react";
import { plot, clock, type Forecast, type Lang } from "./model";
import type { T } from "./words";
const reason: Record<string, string> = {
  cold_threshold: "Cold threshold",
  cool_threshold: "Cool temperature",
  sensitive_crop: "Sensitive crop",
  clear_calm_night: "Clear, calm night",
  above_watch_threshold: "Above watch threshold",
};
type Props = { report: Forecast; lang: Lang; t: T };
function Chart({ report, lang, t }: Props) {
  const rows = report.hourly;
  const [selected, set] = useState(
    rows.findIndex((h) => h.time === report.min_at),
  );
  const points = plot(rows);
  const h = rows[selected];
  const [x, y] = points[selected];
  const line = "M" + points.map((pair) => pair.join(",")).join(" L");
  return (
    <section className="panel chart">
      <div className="line between">
        <h2>{t("Temperature")}</h2>
        <small>{t("Next 48 hours")}</small>
      </div>
      <div className="line readings" aria-live="polite">
        {h.daylight ? <Sun /> : <Moon />}
        <strong>{h.temperature_c}°C</strong>
        {clock(h.time, lang)} IST
      </div>
      <div className="plot">
        <svg
          viewBox="0 0 600 150"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="shade" x2="0" y2="1">
              <stop stopColor="#43b395" stopOpacity=".34" />
              <stop offset="1" stopColor="#43b395" stopOpacity=".02" />
            </linearGradient>
          </defs>
          {[18, 55, 92, 129].map((y) => (
            <path
              key={y}
              d={"M0 " + y + "H600"}
              stroke="#dce5df"
              strokeDasharray="4 4"
            />
          ))}
          {points.map(
            ([x], i) =>
              rows[i].risk !== "Low" && (
                <rect
                  key={i}
                  x={x - 6.4}
                  y="3"
                  width="12.8"
                  height="143"
                  fill={rows[i].risk === "High" ? "#ffead4" : "#fff6da"}
                />
              ),
          )}
          <path d={line + " L600 149H0Z"} fill="url(#shade)" />
          <path
            d={line}
            stroke="#087160"
            fill="none"
            strokeWidth="3"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          <path d={"M" + x + " 2V148"} strokeDasharray="4 3" stroke="#174946" />
        </svg>
        <i style={{ left: x / 6 + "%", top: y / 1.5 + "%" }} />
        <input
          type="range"
          min={0}
          max={47}
          value={selected}
          onChange={(e) => set(Number(e.target.value))}
          aria-label={t("Hourly forecast")}
          aria-valuetext={clock(h.time, lang) + " " + h.temperature_c + "°C"}
        />
      </div>
      <div className="line ticks between">
        {[0, 12, 24, 36, 47].map((i) => (
          <button key={i} onClick={() => set(i)}>
            {clock(rows[i].time, lang, false)}
          </button>
        ))}
      </div>
      <div className="line wrap details">
        <span>
          <Wind />
          {h.wind_kmh} km/h
        </span>
        <span>
          <Cloud />
          {h.cloud_pct}%
        </span>
        <span className={"tag " + h.risk}>{t(h.risk)}</span>
        {t(reason[h.reason] || h.reason)}
      </div>
    </section>
  );
}
export function Overview(props: Props) {
  const { report: r, lang, t } = props;
  return (
    <>
      {r.stale && (
        <p role="alert">{t("Stale forecast. New alerts are paused.")}</p>
      )}
      <section className="land summary">
        <div className="line">
          <span className={"tag " + r.risk}>
            <ThermometerSnowflake />
            {t("Frost risk")} · {t(r.risk)}
          </span>
        </div>
        <div className="line low">
          <b>
            {r.min_c}°<sup>C</sup>
          </b>
          <div>
            {t("48-hour low")}
            <br />
            <strong>{clock(r.min_at, lang)} IST</strong>
          </div>
        </div>
        <div className="fine">
          {t("Updated")} {clock(r.fetched_at, lang)} IST ·{" "}
          {r.data_status === "simulated" ? (
            t("Sample data")
          ) : (
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
              Open-Meteo · {r.data_status}
            </a>
          )}
        </div>
      </section>
      <div className="columns">
        <Chart {...props} key={r.min_at} />
        <div className="stack">
          <section className="panel">
            <h2>
              <Clock3 />
              {t("Risk windows")}
            </h2>
            {r.windows.length === 0 ? (
              <p>{t("No high or medium risk in the next 48 hours.")}</p>
            ) : (
              <div className="windows">
                {r.windows.map((w) => (
                  <div className="window" key={w.start}>
                    <div className="line between">
                      <span className={"tag " + w.risk}>{t(w.risk)}</span>
                      <b>{w.min_c}°C</b>
                    </div>
                    <p>
                      {clock(w.start, lang)} – {clock(w.end_exclusive, lang)}{" "}
                      IST
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
          {Object.keys(r.crop_risk).length > 0 && (
            <section className="panel">
              <h2>
                <Leaf />
                {t("Crop risk")}
              </h2>
              {Object.entries(r.crop_risk).map(([crop, risk]) => (
                <div className="line between crop" key={crop}>
                  <strong>{t(crop)}</strong>
                  <span className={"tag " + risk}>{t(risk)}</span>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
      <footer>{t("Check local conditions before acting.")}</footer>
    </>
  );
}
