/**
 * Requests to this site's own server that must not hang on a dead connection.
 *
 * Measured 15 Dec 2026 in Chrome on the owner's network, with Chrome's own network log: the
 * open connection to the site goes silently dead every few minutes (requests leave, nothing
 * comes back, no error), and Chrome keeps using it for a fixed 20 seconds before it notices
 * (10 s without data, a ping, 10 s for the ping) and opens a new one. During those 20 seconds
 * every request to the site waits: a reply's speech did not arrive and the reply was heard
 * in the other voice, and "Connecting" could hang at the start of a call.
 *
 * The cause is outside this code. Nine minutes of one request a second, same computer, same
 * minutes: through the addresses that www.eurodigi.ai and every *.vercel.app name resolve to
 * (64.29.17.x and 216.198.79.x), 27 of 436 requests were lost and two browsers could not
 * load the page at all for 30 s; through Vercel's other addresses (76.76.21.21, 66.33.60.35,
 * 216.150.1.1) 0 of about 510 each. The cure is to point the host name at the stable
 * addresses (see the voice report, eleventh pass). What is here only softens it.
 *
 * A page cannot ask the browser for a new connection, but the browser keeps requests that
 * carry no credentials (cookies) on a connection of their own. So when the usual connection
 * has stopped answering, the request is sent again that second way. Measured during two
 * stalls: that second connection answered in 0.17 s when it was new, and not at all when it
 * was itself two minutes old; a brand-new connection from a sandboxed frame did the same. So
 * this saves some replies, not all. When neither way answers, the request fails quickly so
 * the caller can do the next best thing instead of waiting. Nothing here needs cookies: the
 * passes travel in the request body.
 */

export type RouteName = "main" | "second";

interface Route {
  name: RouteName;
  credentials: RequestCredentials;
}

const ROUTES: Route[] = [
  { name: "main", credentials: "same-origin" },
  { name: "second", credentials: "omit" },
];

/** How long a connection that did not answer is tried last instead of first: until the browser has replaced it. */
const SUSPECT_MS = 25_000;

const suspectUntil = new Map<RouteName, number>();
let hedgeCount = 0;

function clock(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

/** A connection did not answer in time: for a while the other one is tried first. */
export function suspectRoute(name: RouteName): void {
  suspectUntil.set(name, clock() + SUSPECT_MS);
}

function routeOrder(): Route[] {
  const now = clock();
  const suspect = (route: Route): number => ((suspectUntil.get(route.name) ?? 0) > now ? 1 : 0);
  return [...ROUTES].sort((a, b) => suspect(a) - suspect(b));
}

/** How many requests were sent a second time since the page loaded. */
export function hedgesSent(): number {
  return hedgeCount;
}

/** For tests: forget which connection was slow. */
export function resetRoutes(): void {
  suspectUntil.clear();
  hedgeCount = 0;
}

export interface HedgeOptions {
  /** With no answer after this long, the request is sent again on the other connection (or, with `alive`, the connection is checked first). */
  hedgeAfterMs: number;
  /**
   * Tells a dead connection from a slow answer: a quick request of its own on the same
   * connection, true when it was answered. With it, a request is only sent again when the
   * connection itself has stopped answering, so a slow server is never asked twice.
   */
  alive?(credentials: RequestCredentials): Promise<boolean>;
  /** With no usable answer from either after this long, the request fails. */
  timeoutMs: number;
  /** Cancels everything. */
  signal?: AbortSignal;
  /**
   * What to do with an answer. "take": use it. "refuse": fail now, the other connection would
   * be told the same. "retry": this one failed, try the other. Default: take whatever comes.
   */
  judge?(response: Response): "take" | "refuse" | "retry";
  /** Wait before the other connection is tried after a "retry" answer. */
  retryAfterMs?: number;
}

/**
 * fetch() for this site's own endpoints, sent a second way when the first is slow to answer.
 * The request may reach the server twice, so it is only for endpoints that do not mind:
 * speech is simply made twice and one copy dropped. Never for the WhatsApp send.
 */
export function hedgedFetch(url: string, init: RequestInit, options: HedgeOptions): Promise<Response> {
  return new Promise<Response>((resolve, reject) => {
    const order = routeOrder();
    const controllers: AbortController[] = [];
    const timers: ReturnType<typeof setTimeout>[] = [];
    let settled = false;
    let started = 0;
    let failed = 0;
    let lastError = "unreachable";

    const settle = (done: () => void, keep?: AbortController): void => {
      if (settled) return;
      settled = true;
      for (const timer of timers) clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
      for (const controller of controllers) if (controller !== keep) controller.abort();
      done();
    };
    const onAbort = (): void => settle(() => reject(new DOMException("The request was cancelled.", "AbortError")));

    const failedOne = (wait = 0): void => {
      failed += 1;
      if (started < order.length) {
        const next = started;
        if (wait > 0) timers.push(setTimeout(() => start(next), wait));
        else start(next);
      } else if (failed >= started) settle(() => reject(new Error(lastError)));
    };

    const start = (index: number): void => {
      if (settled || index !== started || index >= order.length) return;
      started = index + 1;
      const route = order[index]!;
      const controller = new AbortController();
      controllers.push(controller);
      if (index > 0) hedgeCount += 1;
      fetch(url, { ...init, credentials: route.credentials, signal: controller.signal })
        .then((response) => {
          if (settled) return;
          const verdict = options.judge?.(response) ?? "take";
          if (verdict === "take") {
            // The connections tried before this one did not answer: try them last for a while.
            for (const earlier of order.slice(0, index)) suspectRoute(earlier.name);
            suspectUntil.delete(route.name);
            settle(() => resolve(response), controller);
            return;
          }
          lastError = `HTTP ${response.status}`;
          if (verdict === "refuse") settle(() => reject(new Error(lastError)));
          else failedOne(options.retryAfterMs ?? 0);
        })
        .catch(() => {
          if (!settled) failedOne();
        });
      if (index + 1 < order.length || options.alive) check(index, options.hedgeAfterMs);
    };

    /** No answer yet from connection `index` after `wait`: send on the next one, unless this one proves to be alive and merely slow. */
    const check = (index: number, wait: number): void => {
      timers.push(
        setTimeout(() => {
          if (settled || started !== index + 1) return;
          const last = index + 1 >= order.length;
          if (!options.alive) {
            if (!last) start(index + 1);
            return;
          }
          void options.alive(order[index]!.credentials).then(
            (alive) => {
              if (settled || started !== index + 1) return;
              if (alive) return check(index, options.hedgeAfterMs * 2);
              suspectRoute(order[index]!.name);
              // No connection left that answers: fail now, not after the full wait.
              if (last) settle(() => reject(new Error(lastError)));
              else start(index + 1);
            },
            () => undefined,
          );
        }, wait),
      );
    };

    if (options.signal?.aborted) {
      onAbort();
      return;
    }
    options.signal?.addEventListener("abort", onAbort, { once: true });
    timers.push(setTimeout(() => settle(() => reject(new Error(lastError))), options.timeoutMs));
    start(0);
  });
}
