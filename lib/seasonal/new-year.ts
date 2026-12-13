// საახალწლო თემა დაშბორდისთვის (ლენდინგზე არ ჩანს). თავისით არასდროს ირთვება:
// ადმინი რთავს და თიშავს (ადმინ პანელი → სისტემა), იხ. new-year-setting.ts.
// ფაილი კლიენტზეც გამოიყენება, ამიტომ აქ მხოლოდ სუფთა ლოგიკაა.

const TBILISI_OFFSET_MS = 4 * 60 * 60 * 1000;

export type NewYearSeason = {
    // ახალი წელი, რომელსაც ვხვდებით (მაგ. 2027).
    year: number;
    // 1 იანვრის 00:00 თბილისის დროით, მილიწამებში.
    startsAt: number;
};

export function newYearStart(year: number) {
    return Date.UTC(year, 0, 1) - TBILISI_OFFSET_MS;
}

// წლის მეორე ნახევარში ვხვდებით მომავალ წელს, პირველში (იანვარში) უკვე დამდგარს.
export function getNewYearSeason(now: Date, enabled: boolean): NewYearSeason | null {
    if (!enabled) return null;

    const local = new Date(now.getTime() + TBILISI_OFFSET_MS);
    const year = local.getUTCMonth() >= 6 ? local.getUTCFullYear() + 1 : local.getUTCFullYear();

    return { year, startsAt: newYearStart(year) };
}

// ქუქი, რომლითაც მთავარი გვერდის საახალწლო ბარათი იმალება (მნიშვნელობა: წელი).
export const NEW_YEAR_HERO_COOKIE = "marteo_ny_hero";

// marteoShop-ის ჰეროს საახალწლო სლაიდი: თარიღით, ადმინის გადამრთველის გარეშე — 1 დეკემბრიდან 7 იანვრის ჩათვლით (თბილისის დროით).
export function getShopNewYearSeason(now: Date): NewYearSeason | null {
    const local = new Date(now.getTime() + TBILISI_OFFSET_MS);
    const month = local.getUTCMonth();
    const year = local.getUTCFullYear();
    if (month === 11) return { year: year + 1, startsAt: newYearStart(year + 1) };
    if (month === 0 && local.getUTCDate() <= 7) return { year, startsAt: newYearStart(year) };
    return null;
}
