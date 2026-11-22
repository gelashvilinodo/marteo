// დაგეგმილი გაგზავნის თარიღი: მხოლოდ დღე ("2026-11-25"), თბილისის დროით.
// ბაზაში DATE სვეტია; Prisma მას UTC შუაღამის Date-ად აბრუნებს, ამიტომ დღე ყოველთვის ISO-ს პირველი 10 სიმბოლოა.
// ფაილი კლიენტზეც და სერვერზეც გამოიყენება.

const tbilisiDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tbilisi" });

export const SHIP_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** დღევანდელი დღე თბილისში, "YYYY-MM-DD". */
export function tbilisiToday(now = new Date()) {
    return tbilisiDay.format(now);
}

/** დღეს days დღის დამატება ("YYYY-MM-DD" → "YYYY-MM-DD"). */
export function addShipDays(day: string, days: number) {
    const date = new Date(`${day}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

/** ბაზის DATE მნიშვნელობა → "YYYY-MM-DD" ან null. */
export function shipDayFromDb(value: Date | string | null | undefined) {
    if (!value) return null;
    return (typeof value === "string" ? value : value.toISOString()).slice(0, 10);
}

/** "YYYY-MM-DD" → Date, რომელსაც Prisma DATE სვეტში ზუსტად იმ დღედ ჩაწერს. */
export function shipDayToDb(day: string | null) {
    return day ? new Date(`${day}T00:00:00Z`) : null;
}

export function isValidShipDay(day: string) {
    if (!SHIP_DAY_PATTERN.test(day)) return false;
    const date = new Date(`${day}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

const months = ["იან", "თებ", "მარ", "აპრ", "მაი", "ივნ", "ივლ", "აგვ", "სექ", "ოქტ", "ნოე", "დეკ"];
const monthsFull = ["იანვარს", "თებერვალს", "მარტს", "აპრილს", "მაისს", "ივნისს", "ივლისს", "აგვისტოს", "სექტემბერს", "ოქტომბერს", "ნოემბერს", "დეკემბერს"];

/** "2026-11-25" → "25 ნოე". */
export function formatShipDay(day: string) {
    const [, month, date] = day.split("-").map(Number);
    return `${date} ${months[month - 1]}`;
}

/** "2026-11-25" → "25 ნოემბერს" (წინადადებაში). */
export function formatShipDayLong(day: string) {
    const [, month, date] = day.split("-").map(Number);
    return `${date} ${monthsFull[month - 1]}`;
}

export type ShipSchedule = "none" | "future" | "today" | "overdue";

/** შეკვეთის დაგეგმვის მდგომარეობა: მხოლოდ „მუშავდება“ სტატუსზე აქვს მნიშვნელობა. */
export function shipSchedule(day: string | null, status: string, today = tbilisiToday()): ShipSchedule {
    if (!day || status !== "PROCESSING") return "none";
    if (day > today) return "future";
    return day === today ? "today" : "overdue";
}

/** დაგეგმილ თარიღამდე გაგზავნის კითხვა (ერთი ან რამდენიმე შეკვეთა). */
export function earlyShipQuestion(days: string[]) {
    if (days.length === 1) {
        return `ეს შეკვეთა ${formatShipDayLong(days[0])} არის დაგეგმილი. ნამდვილად გინდათ მისი დღეს გაგზავნა?`;
    }
    return `${days.length} შეკვეთა მოგვიანებით არის დაგეგმილი (უახლოესი ${formatShipDayLong([...days].sort()[0])}). ნამდვილად გინდათ მათი დღეს გაგზავნა?`;
}
