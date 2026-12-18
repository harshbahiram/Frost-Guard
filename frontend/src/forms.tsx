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
  sample,
}: {
  lang: Lang;
  save: (f: Farm) => Promise<void>;
  t: T;
  sample: boolean;
}) {
  const [items, select] = useState<string[]>([]),
    [lat, latitude] = useState(""),
    [lon, longitude] = useState(""),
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
    if (!items.length) return warn(t("Choose at least one crop or animal."));
    wait(true);
    warn("");
    try {
      await save({
        name: String(data.get("name")).trim(),
        village: String(data.get("village")).trim(),
        latitude: lat.trim(),
        longitude: lon.trim(),
        crops: crops.filter((v) => items.includes(v)),
        livestock: animals.filter((v) => items.includes(v)),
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
        <span className="kicker">{t(sample ? "Local demo" : "My farm")}</span>
        <h1>{t("Create a farm")}</h1>
        <p>
          {t(
            sample
              ? "Use sample details. This demo clears when you leave."
              : "You cannot edit this profile after saving.",
          )}
        </p>
      </div>
      <div className="pair">
        {["Name", "Village"].map((k) => (
          <label key={k}>
            {t(k)}
            <input
              name={k.toLowerCase()}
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
      <label>
        {t("Alert language")}
        <select name="language" defaultValue={lang}>
          {Object.entries(languages).map(([k, v]) => (
            <option value={k} key={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label className="check">
        <input name="consent" type="checkbox" required />
        {t("I agree to store this farm profile and receive web alerts.")}
      </label>
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={busy || locating}>
        {busy ? "…" : t("Save farm")}
        <ArrowRight />
      </button>
    </form>
  );
}
