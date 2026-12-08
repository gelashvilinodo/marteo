"use client";

import { createProductThumbnail } from "./create-product-thumbnail";
import { extractDngPreview } from "./extract-dng-preview";

// marteoShop-ის ფოტო მყიდველს დიდად უჩანს, ამიტომ შეკვეთის ფოტოსავით (1000px, 200 KB) არ ვკუმშავთ.
// 2000px-მდე მაღალი ხარისხის WEBP, ~1.5 MB-მდე. სერვერის ლიმიტი 5 MB-ია (lib/purchases/product-images.ts).
// ორიგინალს უცვლელად არ ვტვირთავთ: ტელეფონის ფოტოში შეიძლება GPS მდებარეობა ეწეროს, გადახატვა კი მას შლის.
const MAX_SIDE = 2000;
const TARGET_BYTES = 1.5 * 1024 * 1024;
const QUALITIES = [0.95, 0.92, 0.88, 0.84];

export type PreparedShopPhoto = { file: File; thumbnail: File | null };

async function decode(blob: Blob) {
    const url = URL.createObjectURL(blob);
    const image = new Image();
    try {
        image.src = url;
        await image.decode();
        if (!image.naturalWidth || !image.naturalHeight) throw new Error("empty");
        return { image, release: () => { image.src = ""; URL.revokeObjectURL(url); } };
    } catch {
        URL.revokeObjectURL(url);
        throw new Error("ფოტოს წაკითხვა ვერ მოხერხდა.");
    }
}

const encode = (canvas: HTMLCanvasElement, quality: number) => new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("ფოტოს მომზადება ვერ მოხერხდა.")), "image/webp", quality));

async function decodeAny(original: File) {
    const isDng = /\.dng$/i.test(original.name) || /image\/(?:x-adobe-dng|dng)/i.test(original.type);
    const isHeic = /image\/hei[cf]/i.test(original.type) || /\.(heic|heif)$/i.test(original.name);
    try {
        return await decode(isDng ? await extractDngPreview(original) : original);
    } catch {
        if (isDng) throw new Error("ამ DNG ფოტოს პრევიუ ვერ დამუშავდა. აირჩიეთ სხვა ფოტო.");
        if (!isHeic) throw new Error("ფოტო ვერ გაიხსნა. ფაილი შესაძლოა დაზიანებულია ან მისი ფორმატი არ არის მხარდაჭერილი.");
        try {
            const { heicTo } = await import("heic-to/csp");
            const converted = await heicTo({ blob: original, type: "image/jpeg", quality: 0.95 });
            if (!(converted instanceof Blob)) throw new Error("bad");
            return await decode(converted);
        } catch {
            throw new Error("iPhone-ის ფოტოს დამუშავება ვერ მოხერხდა. სცადეთ ხელახლა ან აირჩიეთ სხვა ფოტო.");
        }
    }
}

// რამდენიმე ფოტოს ერთდროული გაშიფვრა ტელეფონის მეხსიერებას ზედმეტად არ უნდა ტვირთავდეს.
let queue: Promise<unknown> = Promise.resolve();

async function prepare(original: File): Promise<PreparedShopPhoto> {
    const looksLikeImage = original.type.startsWith("image/") || /\.(jpe?g|jfif|png|webp|heic|heif|avif|gif|bmp|tiff?|dng)$/i.test(original.name);
    if (!looksLikeImage) throw new Error("აირჩიეთ ფოტო და არა სხვა ტიპის ფაილი.");
    if (!original.size) throw new Error("ფოტოს ფაილი ცარიელია. აირჩიეთ ხელახლა.");

    const { image, release } = await decodeAny(original);
    const canvas = document.createElement("canvas");
    try {

        const context = canvas.getContext("2d");
        if (!context) throw new Error("ფოტოს მომზადება ვერ მოხერხდა.");
        const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        // გამჭვირვალე PNG-ს თეთრი ფონი, რომ მაღაზიაში შავი ფონი არ გამოჩნდეს.
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        let blob: Blob | null = null;
        for (const quality of QUALITIES) {
            blob = await encode(canvas, quality);
            if (blob.size <= TARGET_BYTES) break;
        }
        if (!blob) throw new Error("ფოტოს მომზადება ვერ მოხერხდა.");
        const file = new File([blob], "shop-photo.webp", { type: "image/webp" });
        return { file, thumbnail: await createProductThumbnail(file) };
    } finally {
        canvas.width = 0;
        canvas.height = 0;
        release();
    }
}

export function prepareShopPhoto(original: File): Promise<PreparedShopPhoto> {
    const next = queue.then(() => prepare(original));
    queue = next.catch(() => undefined);
    return next;
}
