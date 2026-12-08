// პროდუქტის გვერდის ჩონჩხი: იგივე განლაგება, რაც ჩატვირთულ გვერდს აქვს, რომ არაფერი გადახტეს.
// მხოლოდ ნაცრისფერი ბლოკები, წარწერების გარეშე: ჩონჩხი 404 გვერდის კოდშიც ხვდება და მაღაზიაზე არაფერი უნდა მიანიშნოს.
const block = "rounded-xl bg-border/60";

export default function ShopProductLoading() {
    return <div className="min-h-dvh bg-background text-text-primary">
        <div className="border-b border-border bg-surface"><div className="mx-auto flex h-[69px] max-w-7xl items-center px-4 sm:px-6"><div className={`${block} h-6 w-32 animate-pulse`} /></div></div>
        <main className="mx-auto max-w-7xl animate-pulse px-4 pb-16 pt-5 motion-reduce:animate-none sm:px-6" aria-busy="true">
            <p role="status" className="sr-only">იტვირთება…</p>
            <div className={`${block} h-4 w-64 max-w-full`} />
            <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-10">
                <div className="space-y-3">
                    <div className="aspect-square w-full rounded-2xl bg-border/60" />
                    <div className="grid grid-cols-5 gap-2 sm:gap-3">
                        {Array.from({ length: 4 }, (_, index) => <div key={index} className={`${block} aspect-square`} />)}
                    </div>
                </div>
                <div className="flex flex-col gap-6">
                    <div className="flex items-center gap-3"><div className={`${block} h-10 w-10`} /><div className={`${block} h-4 w-32`} /></div>
                    <div className="space-y-3"><div className={`${block} h-8 w-3/4`} /><div className={`${block} h-7 w-24`} /></div>
                    <div className="flex gap-2.5">{Array.from({ length: 3 }, (_, index) => <div key={index} className="h-11 w-11 rounded-full bg-border/60" />)}</div>
                    <div className="flex gap-2">{Array.from({ length: 4 }, (_, index) => <div key={index} className={`${block} h-11 w-14`} />)}</div>
                    <div className="flex gap-3"><div className={`${block} h-12 w-32`} /><div className={`${block} h-12 flex-1`} /></div>
                </div>
            </div>
        </main>
    </div>;
}
