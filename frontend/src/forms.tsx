import { useState, type FormEvent } from "react";
import { Check, LocateFixed, ArrowRight, LockKeyhole } from "lucide-react";
import { auth } from "./api";
import { coordinate, type Farm, type Lang } from "./model";
import { languages, type T } from "./words";
export type Step =
  | "Sign in"
  | "Create account"
  | "Confirm email"
  | "Send code"
  | "Reset password";
export function Account({
  initial,
  onLogin,
  t,
}: {
  initial: Step;
  onLogin: () => Promise<void>;
  t: T;
}) {
  const [step, go] = useState(initial),
    [email, setEmail] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [note, setNote] = useState("");
  function move(s: Step) {
    go(s);
    setError("");
    setNote("");
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const username = email.trim(),
      password = String(data.get("password") || ""),
      confirmationCode = String(data.get("code") || "").trim();
    setError("");
    setNote("");
    setBusy(true);
    try {
      const sdk = await auth();
      if (step === "Create account") {
        const result = await sdk.signUp({
          username,
          password,
          options: { userAttributes: { email: username } },
        });
        move(result.isSignUpComplete ? "Sign in" : "Confirm email");
      } else if (step === "Confirm email") {
        await sdk.confirmSignUp({ username, confirmationCode });
        move("Sign in");
      } else if (step === "Send code") {
        await sdk.resetPassword({ username });
        move("Reset password");
      } else if (step === "Reset password") {
        await sdk.confirmResetPassword({
          username,
          confirmationCode,
          newPassword: password,
        });
        move("Sign in");
      } else {
        const result = await sdk.signIn({
          username,
          password,
          options: { authFlowType: "USER_SRP_AUTH" },
        });
        if (result.isSignedIn) await onLogin();
        else if (result.nextStep.signInStep === "CONFIRM_SIGN_UP")
          move("Confirm email");
        else if (result.nextStep.signInStep === "RESET_PASSWORD")
          move("Send code");
        else setError("Check your Cognito account settings.");
      }
    } catch (err) {
      if (err instanceof Error && err.name === "UserNotConfirmedException")
        move("Confirm email");
      else
        setError(
          err instanceof Error
            ? err.message
            : t("Something went wrong. Try again."),
        );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="panel form small" onSubmit={submit}>
      <LockKeyhole />
      <h1>{t(step)}</h1>
      <label>
        {t("Email")}
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
        />
      </label>
      {(step === "Confirm email" || step === "Reset password") && (
        <label>
          {t("Email code")}
          <input required name="code" autoComplete="one-time-code" />
        </label>
      )}
      {step !== "Confirm email" && step !== "Send code" && (
        <label>
          {t("Password")}
          <input
            key={step}
            name="password"
            type="password"
            minLength={8}
            required
            autoComplete={
              step === "Sign in" ? "current-password" : "new-password"
            }
          />
          {step !== "Sign in" && <small>8+ · A–Z · a–z · 0–9 · @#$</small>}
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      {note && <p role="status">{note}</p>}
      <button disabled={busy} className="primary">
        {busy ? "…" : t(step)}
        <ArrowRight />
      </button>
      <div className="line wrap">
        {step === "Sign in" ? (
          <>
            <button type="button" onClick={() => move("Create account")}>
              {t("Create account")}
            </button>
            <button type="button" onClick={() => move("Send code")}>
              {t("Forgot password?")}
            </button>
          </>
        ) : (
          <button type="button" onClick={() => move("Sign in")}>
            {t("Sign in")}
          </button>
        )}
        {step === "Confirm email" && (
          <button
            type="button"
            onClick={async () => {
              try {
                await (
                  await auth()
                ).resendSignUpCode({ username: email.trim() });
                setNote("✓ " + t("Email code"));
              } catch {
                setError(t("Something went wrong. Try again."));
              }
            }}
          >
            {t("Send code again")}
          </button>
        )}
      </div>
    </form>
  );
}
export function Registration({
  lang,
  save,
  t,
  initial,
  cancel,
}: {
  lang: Lang;
  save: (f: Farm) => Promise<void>;
  t: T;
  initial?: Farm;
  cancel?: () => void;
}) {
  const [items, select] = useState<string[]>([
      ...(initial?.crops ?? []),
      ...(initial?.livestock ?? []),
    ]),
    [lat, latitude] = useState(initial?.latitude ?? ""),
    [lon, longitude] = useState(initial?.longitude ?? ""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [locating, locate] = useState(false);
  const crops = [
      "tomato",
      "grape",
      "banana",
      "papaya",
      "nursery",
      "onion",
      "wheat",
    ],
    animals = ["goat", "cattle", "poultry", "sheep"];
  function location() {
    const failed = () => {
      locate(false);
      warn(t("Enter coordinates manually."));
    };
    warn("");
    locate(true);
    if (!navigator.geolocation) return failed();
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        latitude(coords.latitude.toFixed(6));
        longitude(coords.longitude.toFixed(6));
        locate(false);
      },
      failed,
      { timeout: 9000 },
    );
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    if (!coordinate(lat, 90) || !coordinate(lon, 180))
      return warn(t("Check coordinates. Use up to 6 decimal places."));
    const custom = (key: string) =>
      String(data.get(key) ?? "")
        .split(",")
        .map((v) => v.trim().toLowerCase())
        .filter(Boolean);
    const selectedCrops = Array.from(
      new Set([
        ...crops.filter((v) => items.includes(v)),
        ...custom("other_crops"),
      ]),
    );
    const selectedAnimals = Array.from(
      new Set([
        ...animals.filter((v) => items.includes(v)),
        ...custom("other_animals"),
      ]),
    );
    if (!selectedCrops.length && !selectedAnimals.length)
      return warn(t("Choose at least one crop or animal."));
    if (
      [selectedCrops, selectedAnimals].some(
        (list) => list.length > 20 || list.some((v) => v.length > 60),
      )
    )
      return warn(t("Use up to 20 entries of 60 characters per category."));
    wait(true);
    warn("");
    try {
      await save({
        name: String(data.get("name")).trim(),
        village: String(data.get("village")).trim(),
        latitude: lat.trim(),
        longitude: lon.trim(),
        crops: selectedCrops,
        livestock: selectedAnimals,
        alerts_enabled: data.has("alerts_enabled"),
        minimum_risk: data.get("minimum_risk") as "Medium" | "High",
        voice_alerts: data.has("voice_alerts"),
        ai_alerts: data.has("ai_alerts"),
        email_alerts: data.has("email_alerts"),
        language: data.get("language") as Lang,
        consent: data.has("consent"),
      });
    } catch {
      warn(t("Something went wrong. Try again."));
    } finally {
      wait(false);
    }
  }
  return (
    <form className="panel form" onSubmit={submit}>
      <div>
        <span className="kicker">{t("My farm")}</span>
        <h1>{t(initial ? "Edit farm and preferences" : "Create a farm")}</h1>
        <p>
          {t(
            "Save your farm location for accurate weather forecasts. You can update it anytime.",
          )}
        </p>
      </div>
      <div className="pair">
        {["Name", "Village"].map((k) => (
          <label key={k}>
            {t(k)}
            <input
              name={k.toLowerCase()}
              defaultValue={k === "Name" ? initial?.name : initial?.village}
              required
              pattern=".*\S.*"
              maxLength={60}
            />
          </label>
        ))}
      </div>
      <div className="pair">
        <label>
          {t("Latitude")}
          <input
            value={lat}
            onChange={(e) => latitude(e.target.value)}
            required
            inputMode="decimal"
            placeholder="18.5204"
          />
        </label>
        <label>
          {t("Longitude")}
          <input
            value={lon}
            onChange={(e) => longitude(e.target.value)}
            required
            inputMode="decimal"
            placeholder="73.8567"
          />
        </label>
      </div>
      <button type="button" disabled={locating} onClick={location}>
        <LocateFixed />
        {t("Use my location")}
      </button>
      {[crops, animals].map((list, i) => (
        <fieldset key={i}>
          <legend>{t(i ? "Livestock" : "Crops")}</legend>
          <div className="wrap line">
            {list.map((v) => (
              <button
                key={v}
                type="button"
                className="pill"
                aria-pressed={items.includes(v)}
                onClick={() =>
                  select(
                    items.includes(v)
                      ? items.filter((x) => x !== v)
                      : [...items, v],
                  )
                }
              >
                {items.includes(v) && <Check />}
                {t(v)}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="pair">
        <label>
          {t("Other crops (comma separated)")}
          <input
            name="other_crops"
            maxLength={500}
            defaultValue={initial?.crops
              .filter((v) => !crops.includes(v))
              .join(", ")}
          />
        </label>
        <label>
          {t("Other animals (comma separated)")}
          <input
            name="other_animals"
            maxLength={500}
            defaultValue={initial?.livestock
              .filter((v) => !animals.includes(v))
              .join(", ")}
          />
        </label>
      </div>
      <label>
        {t("Alert language")}
        <select name="language" defaultValue={initial?.language ?? lang}>
          {Object.entries(languages).map(([k, v]) => (
            <option value={k} key={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend>{t("Notification preferences")}</legend>
        <label className="check">
          <input
            name="alerts_enabled"
            type="checkbox"
            defaultChecked={initial?.alerts_enabled ?? true}
          />
          {t("Frost alerts")}
        </label>
        <label>
          {t("Minimum alert risk")}
          <select
            name="minimum_risk"
            defaultValue={initial?.minimum_risk ?? "Medium"}
          >
            <option value="Medium">{t("Medium")}</option>
            <option value="High">{t("High")}</option>
          </select>
        </label>
        <label className="check">
          <input
            name="voice_alerts"
            type="checkbox"
            defaultChecked={initial?.voice_alerts ?? true}
          />
          {t("Voice alerts")}
        </label>
        <label className="check">
          <input
            name="ai_alerts"
            type="checkbox"
            defaultChecked={initial?.ai_alerts ?? false}
          />
          {t("AI alert prioritization")}
        </label>
        <small>
          {t("AI can reorder trusted guidance. Personal details are excluded.")}
        </small>
        <label className="check">
          <input
            name="email_alerts"
            type="checkbox"
            defaultChecked={initial?.email_alerts ?? false}
          />
          {t("Email alerts")}
        </label>
        <small>
          {t(
            "Email delivery depends on the configured email service. Web inbox alerts remain available.",
          )}
        </small>
      </fieldset>
      <label className="check">
        <input
          name="consent"
          type="checkbox"
          required
          defaultChecked={initial?.consent ?? false}
        />
        {t("I agree to store this farm profile and receive web alerts.")}
      </label>
      {error && <p role="alert">{error}</p>}
      {cancel && (
        <button type="button" onClick={cancel} disabled={busy}>
          {t("Cancel")}
        </button>
      )}
      <button className="primary" disabled={busy || locating}>
        {busy ? "…" : t("Save farm")}
        <ArrowRight />
      </button>
    </form>
  );
}
