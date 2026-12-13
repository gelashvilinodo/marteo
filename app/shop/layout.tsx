import type { Metadata, Viewport } from "next";
import { Suspense, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { getAdminUser } from "@/lib/admin/authorization";
import ShopHeader, { ShopHeaderView } from "@/components/shop/ShopHeader";
import ShopScrollArea from "@/components/shop/ShopScrollArea";
import ShopFooter from "@/components/shop/ShopFooter";
import { ShopLineBar } from "@/components/shop/ShopLine";
import { ShopAuthProvider } from "@/components/shop/ShopAuth";
import { ShopBagProvider } from "@/components/shop/ShopBag";
import { getShopCustomer } from "@/lib/marteoshop/customer-auth";
import { createPgReader } from "@/lib/database/pg-reader";
import { EMPTY_BAG, getShopBag } from "@/lib/marteoshop/bag";
import "./shop-theme.css";

// ჯერ მხოლოდ ადმინისთვის. შემოწმება layout-შია, რომ ჩატვირთვის ჩონჩხიც (loading.tsx) სხვებს არ გამოუჩნდეს
// და გვერდმა ნამდვილი 404 დააბრუნოს. გვერდებიც თავად ამოწმებენ.
// სათაური მხოლოდ ადმინს: სხვებისთვის 404 გვერდზე „marteoShop“ არსად უნდა ეწეროს.
export async function generateMetadata(): Promise<Metadata> {
    const robots = { index: false, follow: false };
    if (!await getAdminUser()) return { robots };
    // ტელეფონის მთავარ ეკრანზე ცალკე აპლიკაციად: მართეოს მანიფესტის ნაცვლად საკუთარი (ბმული ქვემოთ, layout-ში),
    // iPhone-ისთვის — საკუთარი სახელი და ხატულა.
    return {
        title: "marteoShop", robots, manifest: null,
        appleWebApp: { capable: true, title: "marteoShop", statusBarStyle: "black-translucent" },
        icons: { apple: "/icons/marteoshop-180.png" },
    };
}

// ბრაუზერის / აპლიკაციის ზედა ზოლი მაღაზიის მუქ ლურჯ ჰედერს ემთხვევა.
export const viewport: Viewport = { themeColor: "#0f1c2e" };

export default async function MarteoShopLayout({ children }: { children: ReactNode }) {
    if (!await getAdminUser()) notFound();
    // მყიდველის შესვლა (ელფოსტა / Google): ჰედერი და შენახვის / კალათის ღილაკები ამას კითხულობს.
    const customer = await getShopCustomer();
    // შენახულები და კალათა: ჰედერის ციფრები და ქარდების გულები ამით იწყება, შემდეგ ბრაუზერში მაშინვე იცვლება.
    const bag = customer ? await (async () => {
        const reader = createPgReader();
        return getShopBag(reader, customer.id).finally(() => reader.$disconnect());
    })() : EMPTY_BAG;
    // marteoShop-ს საკუთარი ფერები აქვს (მუქი ლურჯი + ლაიმი); ისინი მხოლოდ ამ ბლოკის შიგნით მოქმედებს.
    // ჰედერი აქაა, რომ გვერდებს შორის გადასვლისას ადგილზე დარჩეს და თავიდან არ ჩაიტვირთოს (ჩონჩხი მხოლოდ გვერდზეა).
    // სქროლავს მხოლოდ ჰედერის ქვემოთა ზოლი: ბოლოში „ზამბარისებრი“ მოძრაობა გვერდს ეხება, ჰედერი არ ინძრევა.
    return <div className="shop-theme fixed inset-0 flex flex-col overflow-clip bg-background text-text-primary">
        {/* React ამ ბმულს head-ში გადაიტანს. use-credentials: მანიფესტი ადმინის ქუქის გარეშე 404-ს აბრუნებს. */}
        <link rel="manifest" href="/shop/manifest.webmanifest" crossOrigin="use-credentials" />
        <ShopAuthProvider initialCustomer={customer && { email: customer.email, name: customer.name, avatarUrl: customer.avatarUrl }}>
            <ShopBagProvider initialBag={bag}>
                <Suspense fallback={<ShopHeaderView />}><ShopHeader /></Suspense>
                {/* ლაიმისფერი ზოლი ჰედერს ეკვრის და სქროლის გარეთაა — ყველა გვერდზე ერთ ადგილას დგას; შიგთავსს გვერდები სვამს (ShopLine). */}
                <ShopLineBar />
                {/* ფუტერი ყველა გვერდზე ერთნაირია და სქროლის ზოლის ბოლოშია (გვერდებს შორის გადასვლისას ადგილზე რჩება). */}
                <ShopScrollArea footer={<ShopFooter />}>{children}</ShopScrollArea>
            </ShopBagProvider>
        </ShopAuthProvider>
    </div>;
}
