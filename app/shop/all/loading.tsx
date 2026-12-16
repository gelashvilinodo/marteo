import { ChipsSkeleton } from "@/components/shop/home/ShopHomeParts";

// „ყველა პროდუქტის“ გვერდის ჩონჩხი: იგივე განლაგება, რაც StorefrontBrowser-ს (infinite) აქვს — კატეგორიების ზოლი,
// სათაური + რაოდენობა და StorefrontCard-ების ბადე (ტელეფონზე 2 სვეტი კიდიდან კიდემდე, md-ზე 3, lg-ზე 4).
// ჰედერი, ლაიმისფერი ზოლი და ფუტერი layout-შია და ადგილზე რჩება.
// კატეგორიების სახელები ბაზაზე არ არის დამოკიდებული, ამიტომ მაშინვე ჩანს (ციფრების გარეშე), როგორც მთავარ გვერდზე.
const block = "rounded-full bg-border/60";

export default function ShopAllLoading() {
    return <div>
        <ChipsSkeleton />
        <main className="mx-auto max-w-7xl animate-pulse px-4 pb-16 motion-reduce:animate-none sm:px-6" aria-busy="true">
            <p role="status" className="sr-only">იტვირთება…</p>
            <div className="mb-4 mt-6 flex items-baseline justify-between gap-2">
                <div className="h-7 w-44 rounded-xl bg-border/60" />
                <div className={`${block} h-4 w-24`} />
            </div>
            {/* 12 ქარდი: md-ზე (3 სვეტი) და lg-ზე (4 სვეტი) რიგები ზუსტად ივსება. */}
            <div className="-mx-4 grid grid-cols-2 gap-1.5 sm:mx-0 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
                {Array.from({ length: 12 }, (_, index) => <div key={index}
                    className="flex flex-col rounded-[20px] bg-surface shadow-[0_12px_32px_-14px_rgba(15,28,46,0.22)] sm:rounded-[30px] sm:p-2.5">
                    <div className="aspect-square w-full rounded-t-[19px] bg-border/60 sm:rounded-[24px]" />
                    <div className="flex flex-1 flex-col px-2.5 pb-2.5 pt-2 sm:pb-1 sm:pt-4">
                        <div className={`${block} h-4 w-4/5 sm:h-5`} />
                        <div className={`${block} mt-2 h-4 w-1/2 sm:hidden`} />
                        <div className={`${block} mt-3 hidden h-3.5 w-full sm:block`} />
                        <div className={`${block} mt-2 hidden h-3.5 w-2/3 sm:block`} />
                        <div className="mt-auto flex items-center justify-between gap-1.5 pt-2.5 sm:gap-2 sm:pt-4">
                            <div className={`${block} h-5 w-14 sm:h-11 sm:w-20`} />
                            <div className="flex gap-1 sm:gap-2">
                                <div className={`${block} h-8 w-8 sm:h-11 sm:w-11`} />
                                <div className={`${block} h-8 w-8 sm:h-11 sm:w-11`} />
                            </div>
                        </div>
                    </div>
                </div>)}
            </div>
        </main>
    </div>;
}
