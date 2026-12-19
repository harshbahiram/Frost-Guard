export type Lang = "en" | "hi" | "mr";
export type Risk = "High" | "Medium" | "Low";
export type Farm = {
  name: string;
  village: string;
  language: Lang;
  crops: string[];
  livestock: string[];
  latitude: string;
  longitude: string;
  consent: boolean;
  alerts_enabled?: boolean;
  minimum_risk?: "Medium" | "High";
  voice_alerts?: boolean;
  ai_alerts?: boolean;
  email_alerts?: boolean;
};
export type Hour = {
  time: string;
  temperature_c: number;
  risk: Risk;
  daylight: boolean;
  wind_kmh: number;
  cloud_pct: number;
  reason: string;
};
export type Forecast = {
  weather_risk: Risk;
  min_c: number;
  min_at: string;
  risk: Risk;
  data_status: string;
  stale: boolean;
  fetched_at: string;
  hourly: Hour[];
  crop_risk: Record<string, Risk>;
  windows: {
    risk: Risk;
    start: string;
    end_exclusive: string;
    min_c: number;
  }[];
};
export type Notice = {
  id: string;
  title: string;
  message: string;
  speech: string;
  language: Lang;
  actions: string[];
  created_at: string;
  sources: string[];
  guidance_mode?: "curated" | "ai_prioritized";
  email_status?: string;
  audio_url?: string;
};
export type Answer = {
  answer: string;
  status: string;
  mode: string;
  language: Lang;
  citations: {
    number: number;
    publisher: string;
    title: string;
    url: string;
  }[];
};
export type Data = { forecast: Forecast; alerts: Notice[] };
export function coordinate(v: string, max: number) {
  return /^-?\d+(\.\d{1,6})?$/.test(v.trim()) && Math.abs(Number(v)) <= max;
}
export function clock(iso: string, lang: Lang = "en", day = true) {
  return new Intl.DateTimeFormat(lang + "-IN", {
    timeZone: "Asia/Kolkata",
    ...(day ? { day: "numeric", month: "short" } : {}),
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}
export function configOk(api: string, pool: string, client: string) {
  return (
    /^https:\/\/[a-z0-9]+\.execute-api\.ap-southeast-2\.amazonaws\.com$/.test(
      api,
    ) &&
    /^ap-southeast-2_[a-zA-Z0-9]+$/.test(pool) &&
    /^[a-zA-Z0-9]+$/.test(client)
  );
}
export function plot(points: Hour[]) {
  const temps = points.map((h) => h.temperature_c);
  const bottom = Math.min(...temps) - 2;
  const range = Math.max(...temps) + 2 - bottom;
  return temps.map((v, i) => [
    (i * 600) / (temps.length - 1),
    146 - (138 * (v - bottom)) / range,
  ]);
}

export function chatHistory(turns: { question: string; response?: Answer }[]) {
  return turns
    .filter(
      (x) =>
        x.response?.status === "answered" && x.response.mode !== "dashboard",
    )
    .slice(-3)
    .map((x) => x.question);
}

export function temperatureScale(temps: number[]) {
  const min = Math.min(...temps),
    max = Math.max(...temps);
  const step = Math.max(2, Math.ceil((max - min + 2) / 4));
  const bottom = Math.floor((max + min - 4 * step) / 2);
  return {
    step,
    bottom,
    yy: (v: number) => 100 - ((v - bottom) / (4 * step)) * 100,
  };
}
