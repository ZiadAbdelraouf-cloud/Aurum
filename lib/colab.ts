// A notebook hands the dedicated Aurum window a fresh port. No CV or credentials in URLs.
export const inColab = () =>
  typeof window !== "undefined" && location.pathname === "/colab";
const source = () => (window.parent !== window ? window.parent : window.opener);
let transport: Promise<MessagePort> | undefined;
const offline = "Colab is disconnected. Run the last Aurum cell again.";
function connect() {
  return (transport ??= new Promise<MessagePort>((resolve, reject) => {
    const peer = source();
    function hello(e: MessageEvent) {
      if (
        !peer ||
        e.source !== peer ||
        !/^https:\/\/(?:[a-z0-9-]+-colab\.googleusercontent\.com|[a-z0-9-]+\.colab\.googleusercontent\.com|colab\.research\.google\.com)$/.test(
          e.origin,
        ) ||
        e.data !== "aurum-port-v1" ||
        e.ports.length !== 1
      )
        return;
      finish();
      const port = e.ports[0];
      port.start();
      resolve(port);
    }
    function finish() {
      clearTimeout(timer);
      window.removeEventListener("message", hello);
    }
    const timer = setTimeout(() => {
      finish();
      transport = undefined;
      reject(Error(offline));
    }, 15000);
    window.addEventListener("message", hello);
    // This is a constant readiness notification. Only the validated port carries data.
    peer?.postMessage("aurum-ready-v1", "*");
  }));
}
export async function notebook<T>(
  op: string,
  data?: object,
  signal?: AbortSignal,
): Promise<T> {
  const port = await connect();
  if (signal?.aborted) throw Error("Cancelled");
  if (data instanceof File) {
    if (data.size > 4000000) throw Error("Choose a PDF under 4 MB.");
    const bytes = new Uint8Array(await data.arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i += 16384)
      binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
    data = { pdf: btoa(binary) };
  }
  const id = crypto.randomUUID();
  return new Promise<T>((resolve, reject) => {
    const timeout = setTimeout(
      () => {
        stop();
        reject(Error(offline));
      },
      op === "session" ? 30000 : 240000,
    );
    function stop() {
      clearTimeout(timeout);
      port.removeEventListener("message", receive);
      signal?.removeEventListener("abort", abort);
    }
    function abort() {
      stop();
      reject(Error("Cancelled"));
    }
    function receive(event: MessageEvent) {
      if (event.data?.id !== id) return;
      stop();
      const result = event.data.result;
      if (result?.ok === true) resolve(result.value);
      else reject(Error(result?.error || offline));
    }
    port.addEventListener("message", receive);
    signal?.addEventListener("abort", abort, { once: true });
    port.postMessage({ id, op, data: data ?? {} });
  });
}
