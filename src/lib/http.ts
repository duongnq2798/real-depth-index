/** HTTP helpers: JSON fetch with retries/backoff, a concurrency limiter. Copied from Thin Ice's data module. */

export function limiter(concurrency: number) {
  let active = 0;
  const queue: Array<() => void> = [];
  const next = () => {
    if (active >= concurrency) return;
    const run = queue.shift();
    if (run) {
      active++;
      run();
    }
  };
  return function limit<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      queue.push(() => {
        fn()
          .then(resolve, reject)
          .finally(() => {
            active--;
            next();
          });
      });
      next();
    });
  };
}

export class HttpError extends Error {
  status: number;
  url: string;
  body: string;
  constructor(status: number, url: string, body: string) {
    super(`HTTP ${status} from ${url}`);
    this.status = status;
    this.url = url;
    this.body = body;
  }
}

export async function getJson<T>(
  url: string,
  init: RequestInit & { timeoutMs?: number; retries?: number } = {},
): Promise<T> {
  const { timeoutMs = 12_000, retries = 2, ...rest } = init;
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...rest, signal: ctrl.signal, cache: "no-store" });
      if (res.status === 429 || res.status >= 500) {
        lastErr = new HttpError(res.status, redact(url), await res.text().catch(() => ""));
        await sleep(400 * 2 ** attempt + Math.random() * 200);
        continue;
      }
      if (!res.ok) throw new HttpError(res.status, redact(url), await res.text().catch(() => ""));
      return (await res.json()) as T;
    } catch (e) {
      lastErr = e;
      if (e instanceof HttpError && e.status < 500 && e.status !== 429) throw e;
      if (attempt < retries) await sleep(300 * 2 ** attempt);
    } finally {
      clearTimeout(t);
    }
  }
  throw lastErr;
}

function redact(url: string) {
  return url.replace(/(x_cg_(pro|demo)_api_key|api-key|apikey)=[^&]+/gi, "$1=REDACTED");
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
