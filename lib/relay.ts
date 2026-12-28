// Only a user-approved top-level Colab window can answer discovery requests.
// The discovery channel never carries profile data. Each request has a private reply channel.
const discovery = "aurum-colab-discovery-v1";
const enabled = "aurum-pair-on-refresh";
const unavailable =
  "Colab connection lost. Reopen the notebook tab and refresh Aurum.";
const ops = new Set([
  "session",
  "analyze",
  "task",
  "answer",
  "restart",
  "clear",
  "pdf",
]);
type Invoke = (op: string, data?: object) => Promise<unknown>;
export function serve(invoke: Invoke, onActivity: () => void) {
  const owner = crypto.randomUUID();
  const lobby = new BroadcastChannel(discovery);
  const requests = new BroadcastChannel(owner);
  lobby.onmessage = ({ data }) => {
    if (data?.type === "discover")
      lobby.postMessage({ type: "offer", nonce: data.nonce, owner });
    if (data?.type === "replace" && data.owner !== owner) stop();
  };
  requests.onmessage = async ({ data }) => {
    if (
      !ops.has(data?.op) ||
      typeof data.reply !== "string" ||
      !/^aurum-response-[0-9a-f-]{36}$/.test(data.reply)
    )
      return;
    const response = new BroadcastChannel(data.reply);
    response.postMessage({ accepted: true });
    onActivity();
    try {
      response.postMessage({ value: await invoke(data.op, data.input) });
    } catch (error) {
      response.postMessage({
        error: error instanceof Error ? error.message : unavailable,
      });
    } finally {
      response.close();
    }
  };
  function stop() {
    lobby.close();
    requests.close();
  }
  lobby.postMessage({ type: "replace", owner });
  return stop;
}
export function discover(ms = 550): Promise<string | null> {
  if (typeof BroadcastChannel === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const lobby = new BroadcastChannel(discovery);
    const nonce = crypto.randomUUID();
    const timeout = setTimeout(() => finish(null), ms);
    function finish(id: string | null) {
      clearTimeout(timeout);
      lobby.close();
      resolve(id);
    }
    lobby.onmessage = ({ data }) => {
      if (
        data?.type === "offer" &&
        data.nonce === nonce &&
        typeof data.owner === "string"
      )
        finish(data.owner);
    };
    lobby.postMessage({ type: "discover", nonce });
  });
}
export function forward<T>(
  owner: string,
  op: string,
  input?: object,
  signal?: AbortSignal,
  ackMs = 3500,
): Promise<T> {
  if (!ops.has(op) || signal?.aborted)
    return Promise.reject(Error("Cancelled"));
  return new Promise((resolve, reject) => {
    const response = new BroadcastChannel(
      "aurum-response-" + crypto.randomUUID(),
    );
    const request = new BroadcastChannel(owner);
    function finish() {
      clearTimeout(timeout);
      request.close();
      response.close();
      signal?.removeEventListener("abort", abort);
    }
    function abort() {
      finish();
      reject(Error("Cancelled"));
    }
    function lost() {
      finish();
      reject(Error(unavailable));
    }
    let timeout = setTimeout(lost, ackMs);
    response.onmessage = ({ data }) => {
      if (data?.accepted) {
        clearTimeout(timeout);
        timeout = setTimeout(lost, op === "session" ? 32000 : 245000);
        return;
      }
      finish();
      if (data?.error) reject(Error(data.error));
      else resolve(data.value);
    };
    signal?.addEventListener("abort", abort, { once: true });
    try {
      request.postMessage({ op, input, reply: response.name });
    } catch {
      lost();
    }
  });
}
// Remember consent only in this tab. Never persist a CV, answer, or access token.
export function pairing(value?: boolean) {
  try {
    if (value === true) sessionStorage.setItem(enabled, "yes");
    if (value === false) sessionStorage.removeItem(enabled);
    return sessionStorage.getItem(enabled) === "yes";
  } catch {
    return false;
  }
}
