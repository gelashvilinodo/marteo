"use client";

import { useEffect, useRef, useState } from "react";
import { useNewYear } from "./NewYearContext";

const BULB_COLORS = ["#E9B949", "#D9475B", "#2F9E6E", "#7AA7FF"];

// ნათურების გირლანდა ჰედერის ქვედა კიდეზე. ჰედერი sticky-ა, ამიტომ absolute მასზე ჯდება.
export function NewYearGarland() {
    const { season } = useNewYear();
    const ref = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(0);

    useEffect(() => {
        const element = ref.current;
        if (!element) return;
        const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
        observer.observe(element);
        return () => observer.disconnect();
    }, [season]);

    if (!season) return null;

    const step = width < 640 ? 34 : 44;
    const count = width ? Math.ceil(width / step) + 1 : 0;
    let wire = "M0 2";
    for (let index = 0; index < count; index++) {
        const x = index * step;
        wire += ` Q${x + step / 2} 12 ${x + step} 2`;
    }

    return (
        <div ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-x-0 -bottom-[15px] z-10 h-[26px]">
            <style>{`
                @keyframes ny-twinkle { 0%,100% { opacity: 1; filter: drop-shadow(0 0 4px currentColor); } 50% { opacity: .45; filter: none; } }
                .ny-bulb { animation: ny-twinkle 2.8s ease-in-out infinite; }
                @media (prefers-reduced-motion: reduce) { .ny-bulb { animation: none; } }
            `}</style>
            {width > 0 && (
                <svg width={width} height={26} viewBox={`0 0 ${width} 26`} className="block overflow-visible">
                    <path d={wire} stroke="#25395a" strokeWidth="1.4" fill="none" />
                    {Array.from({ length: count }, (_, index) => {
                        const x = index * step + step / 2;
                        const color = BULB_COLORS[index % BULB_COLORS.length];
                        return (
                            <g key={index} className="ny-bulb" style={{ color, animationDelay: `${(index % 5) * 0.55}s` }}>
                                <rect x={x - 2.2} y={6} width={4.4} height={3.6} rx={1} fill="#3a4a63" />
                                <ellipse cx={x} cy={14} rx={3.6} ry={5.2} fill={color} />
                                <ellipse cx={x - 1.2} cy={12.4} rx={1} ry={1.6} fill="#fff" opacity={0.6} />
                            </g>
                        );
                    })}
                </svg>
            )}
        </div>
    );
}

// ჰედერის ღილაკი, რომლითაც მომხმარებელი თოვლს რთავს და თიშავს.
export function NewYearSnowButton() {
    const { season, snowOn, toggleSnow } = useNewYear();
    if (!season) return null;
    const label = snowOn ? "თოვლის გამორთვა" : "თოვლის ჩართვა";

    return (
        <button
            type="button"
            onClick={toggleSnow}
            aria-pressed={snowOn}
            aria-label={label}
            title={label}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-xl transition hover:bg-white/10 hover:text-white ${snowOn ? "text-slate-200" : "text-slate-500"}`}
        >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
                <path d="M12 2v20M4.2 6.5l15.6 9M4.2 17.5l15.6-9M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5M3 9.7l3.4.9-.9 3.4M21 14.3l-3.4-.9.9-3.4M3 14.3l3.4-.9-.9-3.4M21 9.7l-3.4.9.9 3.4" />
                {!snowOn && <path d="M3 3l18 18" />}
            </svg>
        </button>
    );
}

// პატარა ნაძვი და თოვლის ნამქერი მენიუს ბოლოში.
export function NewYearSidebarScene() {
    const { season } = useNewYear();
    if (!season) return null;

    return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[150px]">
            <svg viewBox="0 0 84 110" className="absolute bottom-[14px] right-[-4px] w-[72px] opacity-80">
                <path d="M42 6 62 38H52l16 24H55l18 26H11l18-26H16l16-24H22z" fill="#1d5b55" />
                <path d="M42 6 62 38H52l16 24H55l18 26H42z" fill="#174a46" />
                <path d="M29 36c6 3 14 3 20 0M22 60c11 5 29 5 40 0M14 84c15 6 41 6 56 0" stroke="#fff" strokeOpacity=".55" strokeWidth="2.4" fill="none" strokeLinecap="round" />
                <rect x="37" y="88" width="10" height="12" rx="2" fill="#6b4a2b" />
                <path d="M42 0l2.4 4.8 5.3.8-3.8 3.7.9 5.3L42 12.1l-4.8 2.5.9-5.3-3.8-3.7 5.3-.8z" fill="#E9B949" />
                <circle cx="33" cy="47" r="2.6" fill="#D9475B" />
                <circle cx="52" cy="70" r="2.6" fill="#E9B949" />
                <circle cx="30" cy="74" r="2.6" fill="#5a8dee" />
                <circle cx="48" cy="30" r="2.2" fill="#E9B949" />
            </svg>
            <svg viewBox="0 0 260 90" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[90px] w-full">
                <path d="M0 52c40-16 70-10 104-2s70 10 96-6 46-16 60-8v54H0z" fill="#fff" opacity=".1" />
                <path d="M0 68c34-10 66-8 98 0s76 8 106-4 44-8 56-4v30H0z" fill="#fff" opacity=".16" />
            </svg>
        </div>
    );
}

