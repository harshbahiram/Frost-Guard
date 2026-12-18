// Mount in a signed-in page using watchInbox({ getAccessToken, onChange, onError }).
// The page must serve the API on the same origin or proxy these relative requests.
export async function readInbox(url, token, signal) {
  const target = new URL(url, location.origin);
  if (target.origin !== location.origin) throw new Error("Use a same-origin API.");
  const response = await fetch(target, {
    headers: token ? { Authorization: "Bearer " + token } : {},
    cache: "no-store", redirect: "error", signal
  });
  if (!response.ok) throw new Error("Inbox request failed (" + response.status + ")");
  return (await response.json()).alerts;
}

export function notify(alert) {
  if (!("Notification" in window) || Notification.permission !== "granted") return false;
  try {
    new Notification(alert.title, { body: alert.message, tag: alert.id });
    return true;
  } catch { return false; }
}

export function watchInbox({getAccessToken, onChange, onError, desktop = false}) {
  const controller = new AbortController();
  let timer, last;
  async function update() {
    try {
      const token = await getAccessToken();
      if (!token) throw new Error("Sign in to read alerts.");
      const alerts = await readInbox("/farmers/me/alerts", token, controller.signal);
      if (controller.signal.aborted) return;
      onChange(alerts);
      const top = alerts[0];
      if (desktop && top && top.id !== last && Date.parse(top.end) > Date.now()) notify(top);
      last = top?.id;
    } catch (error) {
      if (!controller.signal.aborted) onError(error);
    } finally {
      if (!controller.signal.aborted) timer = setTimeout(update, 60000);
    }
  }
  update();
  return () => { clearTimeout(timer); controller.abort(); };
}
