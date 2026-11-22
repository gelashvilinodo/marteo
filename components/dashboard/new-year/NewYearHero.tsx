"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { NEW_YEAR_HERO_COOKIE } from "@/lib/seasonal/new-year";
import type { YearRecap } from "@/lib/seasonal/get-year-recap";
import { useNewYear } from "./NewYearContext";

const MONTHS = ["იანვარი", "თებერვალი", "მარტი", "აპრილი", "მაისი", "ივნისი", "ივლისი", "აგვისტო", "სექტემბერი", "ოქტომბერი", "ნოემბერი", "დეკემბერი"];

// ფიქსირებული ვარსკვლავები ბარათის ფონზე (შემთხვევითი რიცხვები hydration-ს დაარღვევდა).
const STARS = [
    [6, 18, 1.1, 0.5], [14, 72, 0.8, 0.4], [22, 34, 1.3, 0.6], [31, 88, 0.7, 0.3], [38, 12, 0.9, 0.5],
    [47, 64, 1.2, 0.35], [55, 26, 0.7, 0.55], [63, 82, 1, 0.4], [71, 8, 0.8, 0.6], [78, 46, 1.3, 0.3],
    [84, 90, 0.9, 0.5], [91, 30, 1.1, 0.45], [96, 70, 0.7, 0.6], [18, 52, 0.6, 0.35], [42, 40, 0.8, 0.25],
    [67, 58, 0.6, 0.4], [88, 14, 0.9, 0.5], [9, 92, 0.8, 0.3], [59, 94, 0.7, 0.35], [26, 6, 0.6, 0.45],
] as const;

function formatCount(value: number) {
    return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

function useCountdown(target: number) {
    const [left, setLeft] = useState<number | null>(null);

    useEffect(() => {
        const update = () => setLeft(Math.max(0, target - Date.now()));
        update();
        const timer = setInterval(update, 1000);
        return () => clearInterval(timer);
    }, [target]);

    return left;
}

export default function NewYearHero({ recap }: { recap: YearRecap | null }) {
    const { season } = useNewYear();
    const [hidden, setHidden] = useState(false);
    const left = useCountdown(season?.startsAt ?? 0);

    if (!season || hidden) return null;

    const arrived = left === 0;
    const pad = (value: number) => String(value).padStart(2, "0");
    const parts = left === null
        ? null
        : [
            { value: String(Math.floor(left / 86_400_000)), label: "დღე" },
            { value: pad(Math.floor(left / 3_600_000) % 24), label: "საათი" },
            { value: pad(Math.floor(left / 60_000) % 60), label: "წუთი" },
            { value: pad(Math.floor(left / 1000) % 60), label: "წამი" },
        ];
    const showRecap = recap !== null && recap.orders > 0;

    function dismiss() {
        document.cookie = `${NEW_YEAR_HERO_COOKIE}=${season!.year}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`;
        setHidden(true);
    }

    return (
        <section
            aria-label="საახალწლო მილოცვა"
            className="relative overflow-hidden rounded-3xl bg-[radial-gradient(120%_140%_at_100%_0%,#1d4f9c_0%,#0A244B_55%,#071a38_100%)] p-5 text-white sm:p-6"
        >
            <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
                {STARS.map(([x, y, r, opacity], index) => (
                    <circle key={index} cx={`${x}%`} cy={`${y}%`} r={r} fill="#fff" opacity={opacity} />
                ))}
            </svg>
            <svg aria-hidden="true" viewBox="-8 -8 16 16" className="pointer-events-none absolute right-[14%] top-[14%] h-3 w-3 text-[#E9B949]">
                <path d="M0-8 2.2-2.2 8 0 2.2 2.2 0 8-2.2 2.2-8 0-2.2-2.2Z" fill="currentColor" />
            </svg>
            <svg aria-hidden="true" viewBox="-8 -8 16 16" className="pointer-events-none absolute bottom-[18%] right-[4%] h-2.5 w-2.5 text-[#E9B949]">
                <path d="M0-8 2.2-2.2 8 0 2.2 2.2 0 8-2.2 2.2-8 0-2.2-2.2Z" fill="currentColor" />
            </svg>

            <button
                type="button"
                onClick={dismiss}
                aria-label="მილოცვის დახურვა"
                className="absolute right-3 top-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-slate-300 transition hover:bg-white/20 hover:text-white"
            >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6 6 18" />
                </svg>
            </button>

            <div className={`relative grid items-center gap-5 ${showRecap ? "xl:grid-cols-[1.15fr_1fr] xl:gap-7" : ""}`}>
                <div className="min-w-0 pr-8">
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#E9B949]/30 bg-[#E9B949]/10 px-2.5 py-1 text-xs text-[#E9B949]">
                        ✦ ბედნიერ {season.year} წელს
                    </span>
                    <h2 className="mt-3 text-xl font-semibold leading-snug sm:text-2xl">
                        {arrived
                            ? `გილოცავთ ${season.year} წლის დადგომას!`
                            : `მადლობა, რომ ${season.year - 1} წელი მართეოსთან ერთად გაატარეთ`}
                    </h2>
                    <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#c7d4ea]">
                        გისურვებთ წარმატებულ, მრავალშეკვეთიან ახალ წელს. ჩვენ ყოველთვის აქ ვართ, რომ თქვენი ბიზნესის მართვა გაგიმარტივოთ.
                    </p>

                    {!arrived && (
                        <div className="mt-4 flex gap-2" aria-label="ახალ წლამდე დარჩენილი დრო">
                            {(parts ?? [{ value: "–", label: "დღე" }, { value: "–", label: "საათი" }, { value: "–", label: "წუთი" }, { value: "–", label: "წამი" }]).map(part => (
                                <div key={part.label} className="w-[62px] rounded-2xl border border-white/10 bg-white/[0.08] py-2 text-center">
                                    <b className="block text-xl font-semibold tabular-nums">{part.value}</b>
                                    <small className="text-[11px] text-[#9fb3d3]">{part.label}</small>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {showRecap && (
                    <div className="min-w-0 rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                        <h3 className="text-sm font-semibold text-[#dbe6f7]">თქვენი {recap.year} წელი ციფრებში</h3>
                        <div className="mt-3 grid grid-cols-3 gap-2.5">
                            <div className="min-w-0 rounded-xl bg-white/[0.06] p-2.5">
                                <b className="block text-lg font-semibold tabular-nums">{formatCount(recap.orders)}</b>
                                <small className="text-[11px] text-[#9fb3d3]">შეკვეთა</small>
                            </div>
                            <div className="min-w-0 rounded-xl bg-white/[0.06] p-2.5">
                                <b className="block text-lg font-semibold tabular-nums">{formatCount(recap.newCustomers)}</b>
                                <small className="text-[11px] text-[#9fb3d3]">ახალი მომხმარებელი</small>
                            </div>
                            <div className="min-w-0 rounded-xl bg-white/[0.06] p-2.5">
                                <b className="block truncate text-lg font-semibold">{recap.bestMonth ? MONTHS[recap.bestMonth - 1] : "–"}</b>
                                <small className="text-[11px] text-[#9fb3d3]">საუკეთესო თვე</small>
                            </div>
                        </div>
                        <Link
                            href={`/dashboard/statistics?period=custom&from=${recap.year}-01-01&to=${recap.year}-12-31`}
                            prefetch={false}
                            className="mt-3 flex h-11 w-full items-center justify-center rounded-xl bg-[#E9B949] text-sm font-semibold text-[#2a1d00] transition hover:bg-[#f0c75f]"
                        >
                            წლის შეჯამების ნახვა
                        </Link>
                    </div>
                )}
            </div>
        </section>
    );
}
