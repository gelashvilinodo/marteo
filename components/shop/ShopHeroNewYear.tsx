"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";

/**
 * ჰეროს საახალწლო სლაიდი: ღამის ცა, მოციმციმე გირლიანდა ზემოთ, თოვლი, მორთული ნაძვის ხე საჩუქრებით და
 * ახალ წლამდე დარჩენილი დრო (დღე / საათი / წუთი). 1 იანვრის შემდეგ (7 იანვრამდე) — მილოცვა, უკუთვლის გარეშე.
 * ანიმაციები CSS-შია (shop-theme.css, .ny-*), prefers-reduced-motion-ზე ჩერდება.
 */
export default function ShopHeroNewYear({ year, startsAt, serverNow }: { year: number; startsAt: number; serverNow: number }) {
    // პირველი რენდერი სერვერის დროით (hydration ერთნაირი), მერე ყოველ 20 წამში ბრაუზერის დროით.
    const [now, setNow] = useState(serverNow);
    useEffect(() => {
        const tick = () => setNow(Date.now());
        const first = window.setTimeout(tick, 0);
        const timer = window.setInterval(tick, 20_000);
        return () => { window.clearTimeout(first); window.clearInterval(timer); };
    }, []);

    const left = Math.max(0, startsAt - now);
    const arrived = left === 0;
    const days = Math.floor(left / 86_400_000);
    const hours = Math.floor(left / 3_600_000) % 24;
    const minutes = Math.floor(left / 60_000) % 60;

    return <div className="ny-slide relative flex h-[264px] items-center overflow-hidden pb-10 pt-9 text-white sm:h-[280px] sm:pb-8 sm:pt-8 lg:h-[320px] lg:pb-6 lg:pt-8">
        <Snow />
        <Garland />

        {/* ნაძვის ხე და საჩუქრები მარჯვნივ (ტელეფონზე პატარა, კუთხეში). */}
        <div aria-hidden="true" className="absolute -bottom-2 -right-6 h-[170px] w-[150px] sm:bottom-0 sm:right-20 sm:h-[240px] sm:w-[210px] lg:right-28 lg:h-[290px] lg:w-[250px]">
            <div className="absolute inset-x-0 bottom-0 h-10 rounded-[50%] bg-white/90 blur-[1px] sm:h-12" />
            <Tree />
        </div>

        <div className="relative z-[1] max-w-[62%] px-5 sm:max-w-[58%] sm:px-20 lg:px-24">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#f4c542] sm:text-sm">
                <Icon icon="solar:star-shine-bold" className="h-4 w-4" aria-hidden="true" />ახალი წელი {year}
            </p>
            <h2 className="mt-1.5 text-xl font-bold leading-tight sm:text-2xl lg:text-4xl">
                {arrived ? <>გილოცავთ ახალ წელს!</> : <>საახალწლო საჩუქრები</>}
            </h2>
            <p className="mt-2 hidden text-sm text-white/75 sm:block sm:text-base">
                {arrived ? "აარჩიეთ საჩუქრები ქართული ბიზნესებისგან." : "აარჩიეთ საჩუქრები ქართული ბიზნესებისგან — ახალ წლამდე:"}
            </p>

            {!arrived && <div className="mt-3 flex items-center gap-1.5 sm:gap-2" role="timer" aria-label={`ახალ წლამდე ${days} დღე, ${hours} საათი, ${minutes} წუთი`}>
                <TimeBox value={days} label="დღე" />
                <TimeBox value={hours} label="საათი" />
                <TimeBox value={minutes} label="წუთი" />
            </div>}

            <Link href="#shop-products" className="mt-4 inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#c4f000] px-4 text-sm font-semibold text-[#0f1c2e] shadow-[0_0_24px_-4px_rgba(196,240,0,0.6)] transition hover:brightness-95 sm:h-11 sm:px-5">
                <Icon icon="solar:gift-bold" className="h-4 w-4" aria-hidden="true" />საჩუქრის არჩევა
            </Link>
        </div>
    </div>;
}

function TimeBox({ value, label }: { value: number; label: string }) {
    return <span aria-hidden="true" className="flex w-12 flex-col items-center rounded-xl bg-white/10 py-1 ring-1 ring-white/15 backdrop-blur-sm sm:w-14 sm:py-1.5">
        <span className="text-lg font-bold leading-tight tabular-nums sm:text-xl">{String(value).padStart(2, "0")}</span>
        <span className="text-[10px] leading-tight text-white/65 sm:text-[11px]">{label}</span>
    </span>;
}

/** თოვლი: ფიქსირებული (არა შემთხვევითი) პოზიციები, რომ სერვერი და ბრაუზერი ერთნაირად დახატოს. */
const FLAKES = Array.from({ length: 34 }, (_, i) => ({
    left: (i * 37) % 100,
    size: 2 + (i % 3),
    delay: -((i * 7) % 12),
    duration: 8 + (i % 5) * 2,
    drift: i % 2 ? 14 : -14,
}));

function Snow() {
    return <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {FLAKES.map((flake, i) => <span key={i} className="ny-flake"
            style={{ left: `${flake.left}%`, width: flake.size, height: flake.size, animationDelay: `${flake.delay}s`, animationDuration: `${flake.duration}s`, ["--ny-drift" as string]: `${flake.drift}px` }} />)}
    </div>;
}

const BULB_COLORS = ["#ff4d5e", "#f4c542", "#c4f000", "#5ab4ff"];

/** გირლიანდა სლაიდის ზედა კიდეზე: ჩამოკიდებული მავთული და მოციმციმე ნათურები. */
function Garland() {
    const bulbs = Array.from({ length: 24 }, (_, i) => {
        const x = (i + 0.5) * (1000 / 24);
        // ტალღის ფორმა: ყოველ 250px-ზე ჩამოკიდება
        const y = 6 + Math.sin(((x % 250) / 250) * Math.PI) * 21;
        return { x, y, color: BULB_COLORS[i % BULB_COLORS.length], delay: (i % 4) * 0.4 };
    });
    // მავთული SVG-ით (სიგანეზე იჭიმება), ნათურები HTML-ით, რომ განიერ ეკრანზე არ გაიწელონ.
    return <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-11">
        <svg viewBox="0 0 1000 44" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
            <path d="M0 6 Q125 50 250 6 T500 6 T750 6 T1000 6" fill="none" stroke="#3b4c63" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
        {bulbs.map((bulb, i) => <span key={i} className="ny-bulb absolute h-3 w-2 -translate-x-1/2 rounded-full sm:h-3.5 sm:w-2.5"
            style={{ left: `${bulb.x / 10}%`, top: bulb.y + 1, background: bulb.color, color: bulb.color, animationDelay: `${bulb.delay}s` }} />)}
    </div>;
}

/** ნაძვის ხის იარუსები: [ზედა y, ქვედა y, ნახევარი სიგანე, ტოტების რაოდენობა ქვედა კიდეზე]. */
const TIERS: [number, number, number, number][] = [
    [26, 72, 28, 3], [48, 106, 44, 4], [76, 144, 58, 5], [108, 184, 72, 6], [142, 222, 86, 7],
];

/** ერთი იარუსი: ოდნავ მოხრილი გვერდები და ქვემოთ ჩამოკიდებული მომრგვალებული ტოტები. */
function tierPath([top, bottom, hw, n]: (typeof TIERS)[number]) {
    const left = 100 - hw;
    let d = `M100 ${top} Q${100 - hw * 0.42} ${(top + bottom) / 2} ${left} ${bottom}`;
    for (let i = 0; i < n; i++) {
        const x0 = left + (2 * hw * i) / n;
        const x1 = left + (2 * hw * (i + 1)) / n;
        d += ` Q${(x0 + x1) / 2} ${bottom + 8} ${x1} ${bottom}`;
    }
    return d + ` Q${100 + hw * 0.42} ${(top + bottom) / 2} 100 ${top} Z`;
}

/** ტოტების წვერები (თოვლისთვის). */
function tierTips([, bottom, hw, n]: (typeof TIERS)[number]) {
    return Array.from({ length: n - 1 }, (_, i) => [100 - hw + (2 * hw * (i + 1)) / n, bottom] as const);
}

/** ნათურების მწკრივი იარუსზე: მრუდი მარცხნიდან მარჯვნივ, ქვემოთ მოხრილი; ნათურები მრუდის გასწვრივ. */
function lightString([top, bottom, hw]: (typeof TIERS)[number]) {
    const p0 = [100 - hw * 0.72, top + (bottom - top) * 0.58];
    const c = [100, bottom + 4];
    const p2 = [100 + hw * 0.78, top + (bottom - top) * 0.42];
    const at = (t: number) => [0, 1].map(k => (1 - t) ** 2 * p0[k] + 2 * (1 - t) * t * c[k] + t ** 2 * p2[k]);
    return { d: `M${p0[0]} ${p0[1]} Q${c[0]} ${c[1]} ${p2[0]} ${p2[1]}`, bulbs: [0.08, 0.26, 0.44, 0.62, 0.8, 0.96].map(at) };
}

const BAUBLES: [number, number, "red" | "gold" | "blue" | "lime"][] = [
    [86, 62, "red"], [118, 92, "gold"], [74, 98, "blue"],
    [104, 124, "lime"], [62, 136, "red"], [140, 134, "blue"],
    [88, 166, "gold"], [124, 172, "red"], [50, 176, "lime"],
    [108, 206, "blue"], [70, 212, "gold"], [150, 210, "lime"],
];
const BAUBLE_COLORS = { red: ["#ff8a95", "#e01e37"], gold: ["#ffe29a", "#d99a1e"], blue: ["#a8d8ff", "#2f7fd6"], lime: ["#eaff8a", "#8fb300"] };
const SPARKLES: [number, number, number][] = [[34, 58, 6], [168, 78, 5], [22, 128, 4], [182, 150, 6], [156, 34, 4], [44, 196, 4]];

/** მორთული ნაძვის ხე: ანთებული ვარსკვლავი, ხუთი იარუსი ჩრდილით, თოვლიანი წვერები, მოციმციმე ნათურების მწკრივები,
 *  ბრჭყვიალა სათამაშოები, ირგვლივ ნაპერწკლები და ქვემოთ საჩუქრები. */
function Tree() {
    return <svg viewBox="0 0 200 250" className="relative h-full w-full drop-shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
        <defs>
            <linearGradient id="ny-leaf" gradientUnits="userSpaceOnUse" x1="30" y1="40" x2="175" y2="120">
                <stop offset="0" stopColor="#5fe09a" />
                <stop offset=".45" stopColor="#23955a" />
                <stop offset="1" stopColor="#0d5232" />
            </linearGradient>
            <radialGradient id="ny-star-glow">
                <stop offset="0" stopColor="#fff3c4" stopOpacity=".9" />
                <stop offset=".4" stopColor="#f4c542" stopOpacity=".45" />
                <stop offset="1" stopColor="#f4c542" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="ny-star-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#fff1a8" />
                <stop offset="1" stopColor="#f0a90f" />
            </linearGradient>
            {Object.entries(BAUBLE_COLORS).map(([name, [light, dark]]) => <radialGradient key={name} id={`ny-bauble-${name}`} cx=".35" cy=".3" r=".75">
                <stop offset="0" stopColor="#ffffff" />
                <stop offset=".2" stopColor={light} />
                <stop offset="1" stopColor={dark} />
            </radialGradient>)}
        </defs>

        {/* ღერო */}
        <rect x="91" y="218" width="18" height="20" rx="2" fill="#6b3f22" />
        <rect x="100" y="218" width="9" height="20" rx="2" fill="#4e2c17" />

        {/* იარუსები ქვემოდან ზემოთ: ზედა იარუსის ტოტები ქვედას ეფარება; თითოეულს ქვეშ რბილი ჩრდილი აქვს. */}
        {[...TIERS].reverse().map((tier, i) => <g key={i}>
            <path d={tierPath(tier)} fill="#04210f" opacity=".45" transform="translate(0 5)" />
            <path d={tierPath(tier)} fill="url(#ny-leaf)" />
            {tierTips(tier).map(([x, y], k) => <ellipse key={k} cx={x} cy={y + 0.5} rx={k % 2 ? 2.6 : 3.4} ry={k % 2 ? 1.5 : 2} fill="#ffffff" opacity=".88" />)}
        </g>)}

        {/* ნათურების მწკრივები */}
        {TIERS.slice(1).map((tier, i) => {
            const line = lightString(tier);
            return <g key={i}>
                <path d={line.d} fill="none" stroke="#f4c542" strokeWidth="1.2" opacity=".7" />
                {line.bulbs.map(([x, y], k) => <circle key={k} className="ny-bulb" cx={x} cy={y} r="2.6"
                    fill={BULB_COLORS[(i + k) % BULB_COLORS.length]}
                    style={{ color: BULB_COLORS[(i + k) % BULB_COLORS.length], animationDelay: `${((i + k) % 4) * 0.4}s` }} />)}
            </g>;
        })}

        {/* სათამაშოები: ბრჭყვიალა ბურთები თეთრი ანარეკლით */}
        {BAUBLES.map(([cx, cy, color], i) => <g key={i}>
            <rect x={cx - 1.5} y={cy - 8.5} width="3" height="3" rx=".6" fill="#d9b14a" />
            <circle cx={cx} cy={cy} r="6" fill={`url(#ny-bauble-${color})`} />
        </g>)}

        {/* ნაპერწკლები ხის ირგვლივ */}
        {SPARKLES.map(([x, y, r], i) => <path key={i} className="ny-bulb" fill="#fff6d6"
            d={`M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z`}
            style={{ color: "#fff6d6", animationDelay: `${i * 0.35}s` }} />)}

        {/* ვარსკვლავი სხივებით */}
        <circle className="ny-star" cx="100" cy="24" r="22" fill="url(#ny-star-glow)" />
        <path className="ny-star" d="M100 6 L105.6 19.2 L120 20.2 L109 29.6 L112.4 43.6 L100 36 L87.6 43.6 L91 29.6 L80 20.2 L94.4 19.2 Z"
            fill="url(#ny-star-fill)" stroke="#fff3c4" strokeWidth=".8" strokeLinejoin="round" />

        {/* საჩუქრები */}
        <g>
            <rect x="38" y="220" width="36" height="26" rx="2.5" fill="#e01e37" />
            <rect x="56" y="220" width="18" height="26" rx="2.5" fill="#b3122a" />
            <rect x="36" y="215" width="40" height="8" rx="2" fill="#ff4d5e" />
            <rect x="53" y="215" width="6" height="31" fill="#f4c542" />
            <path d="M56 215 c-4 -9 -15 -9 -12 -2 c2 3 8 3 12 2 c4 1 10 1 12 -2 c3 -7 -8 -7 -12 2" fill="#f4c542" />
        </g>
        <g>
            <rect x="124" y="226" width="38" height="20" rx="2.5" fill="#a8cc00" />
            <rect x="143" y="226" width="19" height="20" rx="2.5" fill="#8fb300" />
            <rect x="122" y="221" width="42" height="7" rx="2" fill="#c4f000" />
            <rect x="140" y="221" width="6" height="25" fill="#0f1c2e" />
            <path d="M143 221 c-4 -8 -13 -8 -10 -2 c2 3 7 3 10 2 c3 1 8 1 10 -2 c3 -6 -6 -6 -10 2" fill="#0f1c2e" />
        </g>
        <g>
            <rect x="84" y="232" width="28" height="15" rx="2" fill="#2f7fd6" />
            <rect x="82" y="228" width="32" height="6" rx="1.5" fill="#5ab4ff" />
            <rect x="95" y="228" width="5" height="19" fill="#ffffff" />
        </g>
    </svg>;
}
