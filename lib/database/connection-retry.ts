import "server-only";
import type { Pool } from "pg";

// ბაზასთან კავშირი (Cloudflare Hyperdrive → Supabase) ზოგჯერ წამიერად წყდება ("error 58000",
// "Connection terminated"). ასეთ დროს ერთხელ, მცირე პაუზის შემდეგ, ვცდით ხელახლა, ოღონდ მხოლოდ იქ,
// სადაც ეს უსაფრთხოა: კავშირის აღება (ჯერ არაფერი გაგზავნილა) და მხოლოდ წამკითხველი მოთხოვნები.
// ჩაწერას ხელახლა არ ვცდით: შეიძლება უკვე შესრულდა და მეორედ შესრულება ორმაგ ჩანაწერს გააჩენს.

const RETRY_DELAY_MS = 300;

// Postgres-ის კავშირის კლასის კოდები (08xxx), სერვერის გათიშვა (57P0x), Hyperdrive-ის 58000 და ქსელის შეცდომები.
const CONNECTION_CODES = new Set([
    "58000", "08000", "08001", "08003", "08004", "08006", "57P01", "57P02", "57P03",
    "ECONNRESET", "ECONNREFUSED", "ETIMEDOUT", "EPIPE", "ENOTCONN",
]);
// Workers-ის სოკეტის შეცდომები ("Network connection lost", Hyperdrive-ის "Egress connection severed") და
// query_timeout-ით შეწყვეტილი მოთხოვნა ("Query read timeout") ასევე გაწყვეტილ კავშირს ნიშნავს.
const CONNECTION_MESSAGE = /Connection terminated|Connection ended unexpectedly|timeout exceeded when trying to connect|Client has encountered a connection error|Network connection lost|connection severed|Query read timeout|Code: `(58000|08\d{3}|57P0[123])`/i;

export function isConnectionError(error: unknown, depth = 0): boolean {
    if (!error || typeof error !== "object" || depth > 4) return false;
    const value = error as { code?: unknown; originalCode?: unknown; message?: unknown; cause?: unknown; meta?: { driverAdapterError?: unknown } };
    if (typeof value.code === "string" && CONNECTION_CODES.has(value.code)) return true;
    if (typeof value.originalCode === "string" && CONNECTION_CODES.has(value.originalCode)) return true;
    if (typeof value.message === "string" && CONNECTION_MESSAGE.test(value.message)) return true;
    return isConnectionError(value.cause, depth + 1) || isConnectionError(value.meta?.driverAdapterError, depth + 1);
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function retryOnConnectionError<T>(run: () => Promise<T>): Promise<T> {
    try {
        return await run();
    } catch (error) {
        if (!isConnectionError(error)) throw error;
        console.warn("Database connection retried");
        await wait(RETRY_DELAY_MS);
        return run();
    }
}

// მხოლოდ SELECT (ან WITH ... SELECT ჩაწერის გარეშე) ითვლება წამკითხველად.
export function isReadOnlySql(text: string) {
    return /^\s*(SELECT|WITH)\b/i.test(text) && !/\b(INSERT|UPDATE|DELETE|MERGE|CREATE|ALTER|DROP|TRUNCATE)\b/i.test(text);
}

function sqlText(config: unknown) {
    if (typeof config === "string") return config;
    if (config && typeof config === "object" && typeof (config as { text?: unknown }).text === "string") return (config as { text: string }).text;
    return "";
}

// pg.Pool-ს ამატებს ხელახალ ცდას: connect() ყოველთვის, pool.query() მხოლოდ წამკითხველ SQL-ზე.
// ტრანზაქციები pool.connect()-ით მიღებულ კლიენტზე მიდის, მათ შიგნით მოთხოვნებს არ ვიმეორებთ.
export function withConnectionRetry<P extends Pool>(pool: P): P {
    const connect = pool.connect.bind(pool);
    const query = pool.query.bind(pool);

    pool.connect = ((...args: unknown[]) => {
        if (args.length) return (connect as (...a: unknown[]) => unknown)(...args);
        return retryOnConnectionError(() => connect());
    }) as P["connect"];

    pool.query = ((...args: unknown[]) => {
        const callback = args.some(arg => typeof arg === "function");
        if (callback || !isReadOnlySql(sqlText(args[0]))) return (query as (...a: unknown[]) => unknown)(...args);
        return retryOnConnectionError(() => (query as (...a: unknown[]) => Promise<unknown>)(...args));
    }) as P["query"];

    return pool;
}
