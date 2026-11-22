import "server-only";

import { createPgReader } from "@/lib/database/pg-reader";
import { getNewYearSeason } from "./new-year";

export const NEW_YEAR_THEME_KEY = "new-year-theme";

// ჩართულია თუ არა საახალწლო დიზაინი. შეცდომისას (მაგ. ცხრილი ჯერ არ არსებობს) გამორთულად ითვლება,
// რომ დაშბორდი არ გაფუჭდეს.
export async function isNewYearThemeOn(): Promise<boolean> {
    const db = createPgReader();
    try {
        const [row] = await db.$queryRaw<{ on: boolean }[]>`
            SELECT ("value" = 'true'::jsonb) AS on FROM "SystemSetting" WHERE "key" = ${NEW_YEAR_THEME_KEY}
        `;
        return row?.on === true;
    } catch {
        console.error("New Year theme setting read failed");
        return false;
    } finally {
        await db.$disconnect();
    }
}

export async function getCurrentNewYearSeason() {
    return getNewYearSeason(new Date(), await isNewYearThemeOn());
}
