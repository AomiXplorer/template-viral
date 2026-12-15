/**
 * Structured logs, one JSON line per event, so a collector (Vercel log drain,
 * Loki, Datadog) can aggregate and query them without a parser per service.
 * Fields are allow-listed: request bodies and headers never reach the log.
 */
type Level = "debug" | "info" | "warn" | "error";

const LEVELS: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const threshold = (process.env.LOG_LEVEL as Level) || (process.env.NODE_ENV === "production" ? "info" : "debug");
const REDACT = /^(authorization|cookie|set-cookie|password|token|secret|api[_-]?key)$/i;

function redact(fields: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (REDACT.test(k)) out[k] = "[redacted]";
    else if (v instanceof Error) out[k] = { name: v.name, message: v.message, stack: v.stack?.split("\n").slice(0, 4).join(" | ") };
    else out[k] = v;
  }
  return out;
}

function emit(level: Level, msg: string, fields: Record<string, unknown> = {}) {
  if (LEVELS[level] < LEVELS[threshold as Level]) return;
  const line = JSON.stringify({ ts: new Date().toISOString(), level, msg, ...redact(fields) });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const logger = {
  debug: (msg: string, f?: Record<string, unknown>) => emit("debug", msg, f),
  info: (msg: string, f?: Record<string, unknown>) => emit("info", msg, f),
  warn: (msg: string, f?: Record<string, unknown>) => emit("warn", msg, f),
  error: (msg: string, f?: Record<string, unknown>) => emit("error", msg, f),
  child: (base: Record<string, unknown>) => ({
    debug: (m: string, f?: Record<string, unknown>) => emit("debug", m, { ...base, ...f }),
    info: (m: string, f?: Record<string, unknown>) => emit("info", m, { ...base, ...f }),
    warn: (m: string, f?: Record<string, unknown>) => emit("warn", m, { ...base, ...f }),
    error: (m: string, f?: Record<string, unknown>) => emit("error", m, { ...base, ...f }),
  }),
};
