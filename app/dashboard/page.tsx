import { requireDashboardSection } from "@/lib/business/access";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/session";
import { getCurrentBusiness } from "@/lib/auth/current-business";

import {
    getHomeSummary,
    type HomeSearchParams,
} from "@/lib/dashboard/get-home-summary";
import { getHomeLists } from "@/lib/dashboard/get-home-lists";
import { getHomeTrend } from "@/lib/dashboard/get-home-trend";

import HomeView from "@/components/dashboard/home/HomeView";
import { getHomeExpenses } from "@/lib/dashboard/get-home-expenses";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { NEW_YEAR_HERO_COOKIE } from "@/lib/seasonal/new-year";
import { getCurrentNewYearSeason } from "@/lib/seasonal/new-year-setting";
import { getYearRecap } from "@/lib/seasonal/get-year-recap";
import { meetsNeed } from "@/lib/business/permissions";
import HomeSkeleton from "@/components/dashboard/home/HomeSkeleton";

export const metadata = { title: "მთავარი - MARTEO" };

async function DashboardContent({
    searchParams,
}: {
    searchParams: Promise<HomeSearchParams>;
}) {
    const user = await getCurrentUser();

    if (!user) redirect("/login");

    const membership = await getCurrentBusiness();

    if (!membership) redirect("/business/onboarding");

    // საახალწლო ბარათი: ჩანს, თუ ამ წლისთვის არ დაუხურავთ. ციფრები შეკვეთების უფლებით.
    const season = await getCurrentNewYearSeason();
    const heroDismissed = season !== null &&
        (await cookies()).get(NEW_YEAR_HERO_COOKIE)?.value === String(season.year);
    const showHero = season !== null && !heroDismissed;
    const recapPromise = showHero && meetsNeed(membership.access, "ORDERS")
        ? getYearRecap(membership.businessId, season.year - 1).catch(() => null)
        : Promise.resolve(null);

    const summary = await getHomeSummary(
        membership.businessId,
        await searchParams,
    );

    const [lists, trend, expenses] = summary.isNewBusiness
        ? [null, null, null]
        : await Promise.all([
            getHomeLists(
                membership.businessId,
                summary.from,
                summary.to,
            ),
            getHomeTrend(
                membership.businessId,
                summary.from,
                summary.to,
                summary.profit !== null,
            ),
            getHomeExpenses(
                membership.businessId,
                summary.from,
                summary.to,
            ),
        ]);

    return (
        <HomeView
            key={membership.businessId}
            firstName={user.firstName}
            businessId={membership.businessId}
            initialData={{ summary, lists, trend, expenses }}
            showTour={!user.seenTours.includes("home")}
            newYearHero={showHero ? { recap: await recapPromise } : null}
        />
    );
}

export default async function DashboardPage(props: {
    searchParams: Promise<HomeSearchParams>;
}) {
    await requireDashboardSection("/dashboard");
    return (
        <Suspense fallback={<HomeSkeleton />}>
            <DashboardContent {...props} />
        </Suspense>
    );
}