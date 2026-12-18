"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Icon } from "@iconify/react";

export type ShopCustomerInfo = { email: string; name: string | null; avatarUrl: string | null };
/** რატომ გაიხსნა შესვლის ფანჯარა: ჰედერის ღილაკიდან (null) ტექსტი არ ჩანს, შენახვაზე / კალათაზე — ახსნა. */
export type ShopLoginReason = "favorite" | "cart" | "buy" | "orders" | null;

type ShopAuthValue = {
    customer: ShopCustomerInfo | null;
    openLogin: (reason?: ShopLoginReason) => void;
    /** შესულს პირდაპირ აგრძელებს, შეუსვლელს შესვლის ფანჯარას უხსნის. აბრუნებს, შესულია თუ არა. */
    requireLogin: (reason: Exclude<ShopLoginReason, null>) => boolean;
    logout: () => Promise<void>;
};

const ShopAuthContext = createContext<ShopAuthValue | null>(null);

export function useShopAuth() {
    const value = useContext(ShopAuthContext);
    if (!value) throw new Error("useShopAuth must be used inside ShopAuthProvider");
    return value;
}

const REASONS = {
    favorite: { icon: "solar:heart-bold", title: "შესანახად შედით ანგარიშზე" },
    cart: { icon: "solar:cart-large-2-bold", title: "კალათაში დასამატებლად შედით ანგარიშზე" },
    buy: { icon: "solar:bag-check-bold", title: "საყიდლად შედით ანგარიშზე" },
    orders: { icon: "solar:bag-check-bold", title: "შეკვეთების სანახავად შედით ანგარიშზე" },
} as const;

const GOOGLE_FAILED = "Google-ით შესვლა ვერ მოხერხდა. სცადეთ ხელახლა ან გამოიყენეთ ელფოსტა.";

async function postJson(url: string, body: object): Promise<{ ok: boolean; data: Record<string, unknown> }> {
    try {
        const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        const data = await response.json().catch(() => ({})) as Record<string, unknown>;
        return { ok: response.ok, data };
    } catch {
        return { ok: false, data: { error: "ინტერნეტთან კავშირი ვერ დამყარდა. სცადეთ ხელახლა." } };
    }
}

/** მყიდველის შესვლის მდგომარეობა მთელ მაღაზიაში + შესვლის ფანჯარა (ელფოსტის კოდი ან Google). */
export function ShopAuthProvider({ initialCustomer, children }: { initialCustomer: ShopCustomerInfo | null; children: ReactNode }) {
    const router = useRouter();
    const [customer, setCustomer] = useState(initialCustomer);
    const [dialog, setDialog] = useState<{ reason: ShopLoginReason; error: string } | null>(null);

    // სერვერიდან ახალი მონაცემი (router.refresh, სხვა ჩანართში გასვლა) — ის არის სწორი.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- სერვერის მნიშვნელობასთან სინქრონი
    useEffect(() => { setCustomer(initialCustomer); }, [initialCustomer]);

    // Google-იდან შეცდომით დაბრუნება (?shopLogin=failed): ფანჯარა შეცდომის ტექსტით იხსნება, პარამეტრი კი მისამართიდან ქრება.
    useEffect(() => {
        const url = new URL(window.location.href);
        if (url.searchParams.get("shopLogin") !== "failed") return;
        url.searchParams.delete("shopLogin");
        window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
        // eslint-disable-next-line react-hooks/set-state-in-effect -- ერთჯერადი, მისამართიდან
        setDialog({ reason: null, error: GOOGLE_FAILED });
    }, []);

    const openLogin = useCallback((reason: ShopLoginReason = null) => setDialog({ reason, error: "" }), []);
    const requireLogin = useCallback((reason: Exclude<ShopLoginReason, null>) => {
        if (customer) return true;
        setDialog({ reason, error: "" });
        return false;
    }, [customer]);
    const logout = useCallback(async () => {
        await fetch("/api/shop/auth/logout", { method: "POST" }).catch(() => undefined);
        setCustomer(null);
        router.refresh();
    }, [router]);

    const value = useMemo(() => ({ customer, openLogin, requireLogin, logout }), [customer, openLogin, requireLogin, logout]);

    return <ShopAuthContext.Provider value={value}>
        {children}
        {dialog && <ShopLoginDialog reason={dialog.reason} initialError={dialog.error} onClose={() => setDialog(null)}
            onSignedIn={signedIn => { setCustomer(signedIn); setDialog(null); router.refresh(); }} />}
    </ShopAuthContext.Provider>;
}

function GoogleMark() {
    return <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
        <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>;
}

const field = "h-12 w-full rounded-xl border border-border bg-background px-4 text-[16px] outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/40";
const primaryButton = "flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-[var(--shop-on-primary,#fff)] transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60";
const linkButton = "text-sm font-medium text-accent underline-offset-4 hover:underline disabled:cursor-not-allowed disabled:text-text-secondary disabled:no-underline";

/** შესვლის ფანჯარა: 1) Google ან ელფოსტა → 2) ელფოსტაზე მოსული 6-ნიშნა კოდი. */
function ShopLoginDialog({ reason, initialError, onClose, onSignedIn }: {
    reason: ShopLoginReason; initialError: string; onClose: () => void; onSignedIn: (customer: ShopCustomerInfo) => void;
}) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const codeRef = useRef<HTMLInputElement>(null);
    const [step, setStep] = useState<"email" | "code">("email");
    const [email, setEmail] = useState("");
    const [code, setCode] = useState("");
    const [error, setError] = useState(initialError);
    const [busy, setBusy] = useState<"send" | "verify" | "google" | null>(null);
    const [wait, setWait] = useState(0);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        dialog.showModal();
        // ფანჯრის უკან გვერდი არ სქროლავს (გვერდი ჰედერის ქვემოთ, #shop-scroll-ში სქროლავს).
        const root = document.getElementById("shop-scroll") ?? document.documentElement;
        const previous = root.style.overflow;
        root.style.overflow = "hidden";
        return () => { root.style.overflow = previous; };
    }, []);

    useEffect(() => {
        if (wait <= 0) return;
        const timer = window.setTimeout(() => setWait(value => value - 1), 1000);
        return () => window.clearTimeout(timer);
    }, [wait]);

    useEffect(() => { if (step === "code") codeRef.current?.focus(); }, [step]);

    async function sendCode(event?: FormEvent) {
        event?.preventDefault();
        if (busy) return;
        setBusy("send");
        setError("");
        const { ok, data } = await postJson("/api/shop/auth/email-code", { email });
        setBusy(null);
        if (typeof data.retryAfter === "number") setWait(data.retryAfter);
        if (!ok) {
            setError(typeof data.error === "string" ? data.error : "კოდის გაგზავნა ვერ მოხერხდა.");
            // ახლახან უკვე გაიგზავნა: წინა კოდი ისევ მოქმედებს, ამიტომ კოდის ველზე გადავდივართ.
            if (data.retryAfter && step === "email") setStep("code");
            return;
        }
        setCode("");
        setStep("code");
    }

    async function verify(value: string) {
        if (busy || !/^\d{6}$/.test(value)) return;
        setBusy("verify");
        setError("");
        const { ok, data } = await postJson("/api/shop/auth/verify-code", { email, code: value });
        setBusy(null);
        const signedIn = data.customer as ShopCustomerInfo | undefined;
        if (ok && signedIn) return onSignedIn(signedIn);
        setError(typeof data.error === "string" ? data.error : "შესვლა ვერ მოხერხდა.");
        setCode("");
        codeRef.current?.focus();
    }

    function continueWithGoogle() {
        setBusy("google");
        const next = window.location.pathname + window.location.search;
        window.location.assign(new URL(`/api/shop/auth/google?next=${encodeURIComponent(next)}`, window.location.origin).href);
    }

    const shown = reason ? REASONS[reason] : null;

    return <dialog ref={dialogRef} onClose={onClose} aria-labelledby="shop-login-title"
        onClick={event => { if (event.target === dialogRef.current) dialogRef.current?.close(); }}
        className="shop-login-dialog m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-border bg-surface p-0 text-text-primary shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm">
        <div className="relative px-6 pb-6 pt-7 sm:px-8 sm:pb-8">
            <button type="button" onClick={() => dialogRef.current?.close()} aria-label="დახურვა"
                className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-xl text-text-secondary transition hover:bg-primary hover:text-[var(--shop-on-primary,#fff)]">
                <Icon icon="solar:close-circle-linear" className="h-6 w-6" aria-hidden="true" />
            </button>

            {shown && <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-[var(--shop-on-primary,#fff)]">
                <Icon icon={shown.icon} className="h-6 w-6" aria-hidden="true" />
            </span>}
            <h2 id="shop-login-title" className={`pr-10 font-bold ${shown ? "text-xl leading-snug" : "text-2xl"}`}>
                {step === "code" ? "შეიყვანეთ კოდი" : shown?.title ?? "შესვლა"}
            </h2>

            {step === "email" ? <>
                <button type="button" onClick={continueWithGoogle} disabled={busy !== null}
                    className="mt-6 flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-border bg-background font-semibold transition hover:border-text-secondary disabled:opacity-60">
                    {busy === "google" ? <Icon icon="svg-spinners:180-ring" className="h-5 w-5" aria-hidden="true" /> : <GoogleMark />}
                    Google-ით გაგრძელება
                </button>

                <div className="my-5 flex items-center gap-3 text-sm text-text-secondary" aria-hidden="true">
                    <span className="h-px flex-1 bg-border" />ან<span className="h-px flex-1 bg-border" />
                </div>

                <form onSubmit={sendCode} noValidate>
                    <label htmlFor="shop-login-email" className="mb-2 block text-sm font-medium">ელფოსტა</label>
                    <input id="shop-login-email" type="email" inputMode="email" autoComplete="email" required autoFocus
                        value={email} onChange={event => setEmail(event.target.value)} placeholder="name@example.com" className={field} />
                    {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
                    <button type="submit" disabled={busy !== null || !email.trim()} className={`${primaryButton} mt-4`}>
                        {busy === "send" && <Icon icon="svg-spinners:180-ring" className="h-5 w-5" aria-hidden="true" />}
                        გაგრძელება
                    </button>
                </form>
            </> : <form onSubmit={event => { event.preventDefault(); void verify(code); }} noValidate className="mt-2">
                <p className="text-sm text-text-secondary">6-ნიშნა კოდი გამოგიგზავნეთ: <span className="break-all font-semibold text-text-primary">{email}</span></p>
                <label htmlFor="shop-login-code" className="sr-only">შესვლის კოდი</label>
                <input ref={codeRef} id="shop-login-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="\d{6}"
                    value={code} placeholder="••••••"
                    onChange={event => {
                        const value = event.target.value.replace(/\D/g, "").slice(0, 6);
                        setCode(value);
                        if (value.length === 6) void verify(value);
                    }}
                    className={`${field} mt-5 text-center text-2xl font-semibold tracking-[0.5em]`} />
                {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
                <button type="submit" disabled={busy !== null || code.length !== 6} className={`${primaryButton} mt-4`}>
                    {busy === "verify" && <Icon icon="svg-spinners:180-ring" className="h-5 w-5" aria-hidden="true" />}
                    შესვლა
                </button>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <button type="button" className={linkButton} onClick={() => { setStep("email"); setError(""); setCode(""); }}>ელფოსტის შეცვლა</button>
                    <button type="button" className={linkButton} disabled={wait > 0 || busy !== null} onClick={() => void sendCode()}>
                        {wait > 0 ? `ხელახლა გაგზავნა ${wait} წამში` : "კოდის ხელახლა გაგზავნა"}
                    </button>
                </div>
                <p className="mt-4 text-xs text-text-secondary">ვერ პოულობთ წერილს? შეამოწმეთ „სპამის“ საქაღალდეც.</p>
            </form>}
        </div>
    </dialog>;
}

/** სახელისა და გვარის პირველი ასოები („ნოდო გელაშვილი“ → „ნგ“); სახელის გარეშე — ელფოსტის პირველი ასო. */
function initials(customer: ShopCustomerInfo) {
    const words = (customer.name ?? "").trim().split(/\s+/).filter(Boolean);
    const letters = words.length ? words.slice(0, 2).map(word => Array.from(word)[0]).join("") : Array.from(customer.email)[0];
    // მხოლოდ ლათინური დიდდება: ქართულის toUpperCase მთავრულს იძლევა, რომელიც ფონტში შეიძლება არ იყოს.
    return letters.replace(/[a-z]/g, letter => letter.toUpperCase());
}

/** ჰედერის ღილაკი: შეუსვლელს — „შესვლა“ (ფანჯარა ტექსტის გარეშე), შესულს — Google-ის ფოტო (მრგვალი) ან ინიციალები და ანგარიშის მენიუ. */
export function ShopAccountButton() {
    const { customer, openLogin, logout } = useShopAuth();
    const [open, setOpen] = useState(false);
    // ფოტო ვერ ჩაიტვირთა (მაგ. Google-მა წაშალა): ინიციალებს ვაჩვენებთ.
    const [photoFailed, setPhotoFailed] = useState(false);
    const wrapRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const close = (event: Event) => {
            if (event instanceof KeyboardEvent ? event.key === "Escape" : !wrapRef.current?.contains(event.target as Node)) setOpen(false);
        };
        document.addEventListener("pointerdown", close);
        document.addEventListener("keydown", close);
        return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", close); };
    }, [open]);

    const base = "ml-1 flex h-10 w-10 max-[359px]:ml-0.5 shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--shop-logo)] text-sm font-semibold text-[var(--shop-on-primary)] transition hover:brightness-95 motion-reduce:transition-none sm:ml-2 sm:h-11";

    if (!customer) return <button type="button" onClick={() => openLogin(null)} aria-label="შესვლა" className={`${base} sm:w-auto sm:px-4`}>
        <Icon icon="solar:user-rounded-linear" className="h-5 w-5" aria-hidden="true" />
        <span className="hidden sm:inline">შესვლა</span>
    </button>;

    return <div ref={wrapRef} className="relative">
        <button type="button" onClick={() => setOpen(value => !value)} aria-label="ჩემი ანგარიში" aria-expanded={open} aria-haspopup="menu"
            className={customer.avatarUrl && !photoFailed
                // Google-ის ფოტო: მრგვალი, ლაიმისფერი ჩარჩოთი.
                ? "ml-1 flex h-10 w-10 max-[359px]:ml-0.5 shrink-0 overflow-hidden rounded-full border-2 border-[var(--shop-logo)] transition hover:brightness-110 motion-reduce:transition-none sm:ml-2 sm:h-11 sm:w-11"
                : `${base} sm:w-11 text-sm`}>
            {customer.avatarUrl && !photoFailed
                // eslint-disable-next-line @next/next/no-img-element -- Google-ის პატარა ფოტო, next/image-ის ოპტიმიზაცია აქ არ სჭირდება
                ? <img src={customer.avatarUrl} alt="" referrerPolicy="no-referrer" onError={() => setPhotoFailed(true)} className="h-full w-full object-cover" />
                : initials(customer)}
        </button>
        {open && <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-xl border border-border bg-surface text-text-primary shadow-xl">
            <div className="border-b border-border px-4 py-3">
                {customer.name && <p className="truncate font-semibold">{customer.name}</p>}
                <p className="truncate text-sm text-text-secondary">{customer.email}</p>
            </div>
            <Link href="/shop/orders" role="menuitem" onClick={() => setOpen(false)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium transition hover:bg-primary hover:text-[var(--shop-on-primary,#fff)]">
                <Icon icon="solar:bag-check-linear" className="h-5 w-5" aria-hidden="true" />ჩემი შეკვეთები
            </Link>
            <button type="button" role="menuitem" onClick={() => { setOpen(false); void logout(); }}
                className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium transition hover:bg-primary hover:text-[var(--shop-on-primary,#fff)]">
                <Icon icon="solar:logout-2-linear" className="h-5 w-5" aria-hidden="true" />გასვლა
            </button>
        </div>}
    </div>;
}
