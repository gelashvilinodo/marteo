import Link from "next/link";
import type { StorefrontCard as Card } from "@/lib/marteoshop/storefront";

const money = (value: string) => `${Number(value).toLocaleString("ka-GE", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ₾`;

export default function StorefrontCard({ product }: { product: Card }) {
    // ყველა ქარდი ერთი ზომისაა: ფოტოს უჯრა ყოველთვის კვადრატია (ფოტოს ზომა მას ვერ ცვლის), სახელს 2 ხაზი აქვს.
    return <Link href={`/shop/p/${product.id}`} className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface transition hover:border-accent hover:shadow-md">
        <div className="relative aspect-square w-full shrink-0 overflow-hidden bg-white">
            {/* სრული ფოტო: მინიატურა დიდ ქარდზე ბუნდოვანია. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {product.photoUrl && <img src={product.photoUrl} alt={product.name} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />}
        </div>
        <div className="flex flex-1 flex-col gap-2 p-3">
            <p className="flex min-w-0 items-center gap-2 text-xs text-text-secondary">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {product.businessLogoUrl && <img src={product.businessLogoUrl} alt="" className="h-5 w-5 shrink-0 rounded-md object-cover" />}
                <span className="truncate">{product.businessName}</span>
            </p>
            <h3 className="line-clamp-2 min-h-[2.75em] break-words font-medium leading-snug text-text-primary">{product.name}</h3>
            <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                <p className="text-lg font-bold text-text-primary">{product.minPrice === product.maxPrice ? money(product.minPrice) : `${money(product.minPrice)}-დან`}</p>
                <ul className="flex flex-wrap gap-1" aria-label="ფერები">
                    {product.colors.map(color => <li key={color.name}>
                        <span title={color.inStock ? color.name : `${color.name} — მარაგში არ არის`}
                            className={`block h-4 w-4 rounded-full border border-border ${color.inStock ? "" : "opacity-30"}`}
                            style={{ backgroundColor: color.hex }} />
                        <span className="sr-only">{color.inStock ? color.name : `${color.name} (მარაგში არ არის)`}</span>
                    </li>)}
                </ul>
            </div>
        </div>
    </Link>;
}
