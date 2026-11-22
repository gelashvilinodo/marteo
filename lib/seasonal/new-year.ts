// საახალწლო თემა დაშბორდისთვის (ლენდინგზე არ ჩანს). თავისით არასდროს ირთვება:
// ჩასართავად გარემოს ცვლადი MARTEO_NEW_YEAR_THEME=on უნდა დაემატოს, გამოსართავად წაიშალოს.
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
export function getNewYearSeason(now: Date, flag?: string): NewYearSeason | null {
    if (flag !== "on") return null;

    const local = new Date(now.getTime() + TBILISI_OFFSET_MS);
    const year = local.getUTCMonth() >= 6 ? local.getUTCFullYear() + 1 : local.getUTCFullYear();

    return { year, startsAt: newYearStart(year) };
}

// ქუქი, რომლითაც მთავარი გვერდის საახალწლო ბარათი იმალება (მნიშვნელობა: წელი).
export const NEW_YEAR_HERO_COOKIE = "marteo_ny_hero";
