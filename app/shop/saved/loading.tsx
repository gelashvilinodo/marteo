// შენახულების გვერდის ჩონჩხი: იგივე განლაგება, რაც SavedList-ს აქვს, რომ ჩატვირთვისას არაფერი გადახტეს.
// ტელეფონზე (md-მდე) — სრული სიგანის ჰორიზონტალური რიგები, დესკტოპზე — ქარდების ბადე (3 / lg-ზე 4 სვეტი).
// მხოლოდ ნაცრისფერი ბლოკები, წარწერების გარეშე: ჩონჩხი 404 გვერდის კოდშიც ხვდება და მაღაზიაზე არაფერი უნდა მიანიშნოს.
const block = "rounded-full bg-border/60";
const card = "bg-surface shadow-[0_12px_32px_-14px_rgba(15,28,46,0.22)] ring-1 ring-black/[0.04] dark:ring-white/[0.06]";

export default function ShopSavedLoading() {
    // ჰედერი layout-შია და ჩატვირთვისას ადგილზე რჩება; ჩონჩხი მხოლოდ გვერდის შიგთავსია.
    return <div>
        {/* ლაიმისფერი ზოლის ადგილი (SavedInfoLine), რომ ჩატვირთვისას გვერდი არ ჩამოიწიოს. */}
        <div className="h-8 bg-[var(--shop-logo,var(--color-border))]" />
        <main className="mx-auto max-w-7xl animate-pulse px-4 pb-16 pt-8 motion-reduce:animate-none sm:px-6" aria-busy="true">
            <p role="status" className="sr-only">იტვირთება…</p>
            <div className="mb-6 flex items-center justify-between gap-2">
                <div className="h-8 w-40 rounded-xl bg-border/60 sm:h-9 sm:w-52" />
                <div className={`${block} h-4 w-20`} />
            </div>

            {/* ტელეფონი: SavedSwipeRow */}
            <div className="md:hidden">
                {Array.from({ length: 5 }, (_, index) => <div key={index} className="pb-3">
                    <div className={`flex gap-3 rounded-[20px] p-1.5 ${card}`}>
                        <div className="aspect-square w-28 shrink-0 rounded-[15px] bg-border/60" />
                        <div className="flex min-w-0 flex-1 flex-col py-1 pr-2">
                            <div className={`${block} mt-0.5 h-4 w-4/5`} />
                            <div className={`${block} mt-2 h-3 w-3/5`} />
                            <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                                <div className={`${block} h-4 w-14`} />
                                <div className="flex gap-1 p-0.5">{Array.from({ length: 3 }, (_, dot) => <div key={dot} className="h-3 w-3 rounded-full bg-border/60" />)}</div>
                            </div>
                        </div>
                    </div>
                </div>)}
            </div>

            {/* დესკტოპი: StorefrontCard. md-ზე 3 სვეტია, ამიტომ 2 სრული რიგი = 6; lg-ზე 4 სვეტი = 8. */}
            <div className="hidden grid-cols-3 gap-5 md:grid lg:grid-cols-4">
                {Array.from({ length: 8 }, (_, index) => <div key={index} className={`flex-col rounded-[30px] p-2.5 ${card} ${index >= 6 ? "hidden lg:flex" : "flex"}`}>
                    <div className="aspect-square w-full rounded-[24px] bg-border/60" />
                    <div className="flex flex-1 flex-col px-2.5 pb-1 pt-4">
                        <div className={`${block} h-5 w-3/4`} />
                        <div className={`${block} mt-3 h-3.5 w-full`} />
                        <div className={`${block} mt-2 h-3.5 w-2/3`} />
                        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                            <div className={`${block} h-11 w-20`} />
                            <div className="flex gap-2"><div className={`${block} h-11 w-11`} /><div className={`${block} h-11 w-11`} /></div>
                        </div>
                    </div>
                </div>)}
            </div>
        </main>
    </div>;
}
