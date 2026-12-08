import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { getAdminUser } from "@/lib/admin/authorization";

// ჯერ მხოლოდ ადმინისთვის. შემოწმება layout-შია, რომ ჩატვირთვის ჩონჩხიც (loading.tsx) სხვებს არ გამოუჩნდეს
// და გვერდმა ნამდვილი 404 დააბრუნოს. გვერდებიც თავად ამოწმებენ.
// სათაური მხოლოდ ადმინს: სხვებისთვის 404 გვერდზე „marteoShop“ არსად უნდა ეწეროს.
export async function generateMetadata(): Promise<Metadata> {
    const robots = { index: false, follow: false };
    return await getAdminUser() ? { title: "marteoShop", robots } : { robots };
}

export default async function MarteoShopLayout({ children }: { children: ReactNode }) {
    if (!await getAdminUser()) notFound();
    return children;
}
