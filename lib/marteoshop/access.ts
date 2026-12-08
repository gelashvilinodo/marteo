import "server-only";

// მართეოშოპი ჯერ მზადდება: დაშბორდში მხოლოდ ამ ანგარიშებს უჩანს.
// სია მხოლოდ სერვერზეა, ბრაუზერში მხოლოდ true/false მიდის.
const MARTEOSHOP_PREVIEW_EMAILS = ["nodogelashvili99@gmail.com"];

export function canSeeMarteoShop(email: string | null | undefined) {
    const value = email?.trim().toLowerCase();
    return Boolean(value && MARTEOSHOP_PREVIEW_EMAILS.includes(value));
}
