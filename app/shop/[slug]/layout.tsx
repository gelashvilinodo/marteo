import { Suspense, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { isShopSlug } from "@/lib/marteoshop/shop-slug";
import ShopShell, { ShopShellInfo, ShopShellSkeleton } from "@/components/shop/ShopShell";

// ადმინის შემოწმება app/shop/layout.tsx-შია (და გვერდიც ამოწმებს).
// ქავერი, ზოლი, კატეგორიები და ბოლოში „მაღაზიის შესახებ“ აქაა, რომ ამავე მაღაზიის შიგნით გადასვლისას ადგილზე დარჩეს; loading.tsx მხოლოდ პროდუქტებს ფარავს.
export default async function ShopPageLayout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    if (!isShopSlug(slug)) notFound();
    return <>
        <Suspense fallback={<ShopShellSkeleton />}><ShopShell slug={slug} /></Suspense>
        {children}
        <Suspense fallback={null}><ShopShellInfo slug={slug} /></Suspense>
    </>;
}
