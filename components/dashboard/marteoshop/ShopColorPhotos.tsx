"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import { prepareShopPhoto } from "@/lib/images/prepare-shop-photo";
import { PHOTOS_MAX, PHOTOS_MIN, type DraftPhoto } from "@/lib/marteoshop/draft";

type Pending = { key: string; name: string };

let counter = 0;
const nextKey = () => `p${Date.now().toString(36)}${(counter++).toString(36)}`;

/**
 * ერთი ფერის ფოტოები: პირველი — მთავარი (დიდი, ქარდზე ჩანს), დანარჩენი — ერთი ზომის.
 * ატვირთვა მიმდინარეობს რიგ-რიგობით; ფანჯრის დახურვისას მიმდინარე ატვირთვები წყდება.
 */
export default function ShopColorPhotos({ id, photos, onChange, onBusyChange, error }: {
    id: string;
    photos: DraftPhoto[];
    onChange: (update: (photos: DraftPhoto[]) => DraftPhoto[]) => void;
    onBusyChange: (busy: boolean) => void;
    error?: string;
}) {
    const input = useRef<HTMLInputElement>(null);
    const mounted = useRef(true);
    const controllers = useRef(new Set<AbortController>());
    const [pending, setPending] = useState<Pending[]>([]);
    const [uploadError, setUploadError] = useState("");

    useEffect(() => {
        mounted.current = true;
        const active = controllers.current;
        return () => { mounted.current = false; for (const controller of active) controller.abort(); };
    }, []);
    useEffect(() => { onBusyChange(pending.length > 0); }, [pending.length, onBusyChange]);

    const room = PHOTOS_MAX - photos.length - pending.length;

    async function uploadOne(file: File, slot: Pending) {
        const controller = new AbortController();
        controllers.current.add(controller);
        try {
            const prepared = await prepareShopPhoto(file);
            if (controller.signal.aborted) return;
            const form = new FormData();
            form.set("file", prepared.file);
            if (prepared.thumbnail) form.set("thumbnail", prepared.thumbnail);
            const response = await fetch("/api/marteoshop/photos", { method: "POST", body: form, signal: controller.signal });
            const result = await response.json() as { success?: boolean; url?: string; message?: string };
            if (!response.ok || !result.success || !result.url) throw new Error(result.message || "ფოტო ვერ აიტვირთა. სცადეთ ხელახლა.");
            const url = result.url;
            if (mounted.current) onChange(list => list.length >= PHOTOS_MAX ? list : [...list, { key: slot.key, url }]);
        } catch (cause: unknown) {
            if (mounted.current && !controller.signal.aborted) setUploadError(`${slot.name}: ${cause instanceof Error ? cause.message : "ფოტო ვერ აიტვირთა."}`);
        } finally {
            controllers.current.delete(controller);
            if (mounted.current) setPending(list => list.filter(item => item.key !== slot.key));
        }
    }

    function addFiles(files: File[]) {
        setUploadError("");
        const accepted = files.slice(0, Math.max(0, room));
        if (files.length > accepted.length) setUploadError(`ერთ ფერზე მაქსიმუმ ${PHOTOS_MAX} ფოტოა. ზედმეტი ${files.length - accepted.length} ფოტო არ დაემატა.`);
        const slots = accepted.map(file => ({ key: nextKey(), name: file.name || "ფოტო" }));
        setPending(list => [...list, ...slots]);
        accepted.forEach((file, index) => void uploadOne(file, slots[index]));
    }

    const makeMain = (key: string) => onChange(list => {
        const photo = list.find(item => item.key === key);
        return photo ? [photo, ...list.filter(item => item.key !== key)] : list;
    });
    const move = (key: string, step: -1 | 1) => onChange(list => {
        const index = list.findIndex(item => item.key === key);
        const target = index + step;
        if (index < 0 || target < 0 || target >= list.length) return list;
        const next = [...list];
        [next[index], next[target]] = [next[target], next[index]];
        return next;
    });
    const remove = (key: string) => onChange(list => list.filter(item => item.key !== key));

    const tile = "relative overflow-hidden rounded-xl border border-border bg-background";
    const action = "flex h-8 w-8 items-center justify-center rounded-lg bg-surface/95 text-text-primary shadow-sm hover:bg-surface";

    return <div>
        <p id={`${id}-label`} className="text-sm font-medium">ფოტოები <span className="font-normal text-text-secondary">· {photos.length}/{PHOTOS_MAX}, მინიმუმ {PHOTOS_MIN}. პირველი მთავარია და ქარდზე ჩანს.</span></p>
        <input ref={input} id={`${id}-input`} type="file" multiple accept="image/*,.heic,.heif,.dng" className="sr-only" aria-labelledby={`${id}-label`}
            onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ""; if (files.length) addFiles(files); }} />
        <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5" aria-describedby={`${id}-error`}>
            {photos.map((photo, index) => <li key={photo.key} className={`${tile} aspect-square ${index === 0 ? "col-span-2 row-span-2 border-2 border-accent" : ""}`}>
                {/* სრული ფოტო და არა 192px მინიატურა: დიდ უჯრაში მინიატურა ბუნდოვანია. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt={index === 0 ? "მთავარი ფოტო" : `ფოტო ${index + 1}`} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
                {index === 0 && <span className="absolute left-2 top-2 rounded-lg bg-accent px-2 py-0.5 text-xs font-semibold text-white">მთავარი</span>}
                <div className="absolute bottom-1.5 right-1.5 flex gap-1">
                    {index > 0 && <button type="button" onClick={() => makeMain(photo.key)} aria-label={`ფოტო ${index + 1} მთავარად`} title="მთავარად" className={action}><Icon icon="solar:star-linear" className="h-4 w-4" /></button>}
                    {index > 1 && <button type="button" onClick={() => move(photo.key, -1)} aria-label={`ფოტო ${index + 1} წინ`} title="წინ" className={action}><Icon icon="solar:alt-arrow-left-linear" className="h-4 w-4" /></button>}
                    {index > 0 && index < photos.length - 1 && <button type="button" onClick={() => move(photo.key, 1)} aria-label={`ფოტო ${index + 1} უკან`} title="უკან" className={action}><Icon icon="solar:alt-arrow-right-linear" className="h-4 w-4" /></button>}
                    <button type="button" onClick={() => remove(photo.key)} aria-label={`ფოტო ${index + 1} წაშლა`} title="წაშლა" className="delete-button flex h-8 w-8 items-center justify-center rounded-lg border shadow-sm"><Icon icon="solar:trash-bin-minimalistic-linear" className="h-4 w-4" /></button>
                </div>
            </li>)}
            {pending.map(item => <li key={item.key} className={`${tile} flex aspect-square items-center justify-center ${photos.length === 0 && item === pending[0] ? "col-span-2 row-span-2" : ""}`}>
                <span role="status" className="flex flex-col items-center gap-1 text-xs text-text-secondary"><Icon icon="solar:refresh-linear" className="h-6 w-6 animate-spin text-accent" aria-hidden="true" />იტვირთება…</span>
            </li>)}
            {room > 0 && <li className={`aspect-square ${photos.length + pending.length === 0 ? "col-span-2 row-span-2" : ""}`}>
                <button type="button" onClick={() => input.current?.click()}
                    className={`flex h-full w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed text-center text-xs font-medium transition hover:bg-accent/5 ${error ? "border-danger text-danger" : "border-accent/40 text-accent"}`}>
                    <Icon icon="solar:gallery-add-linear" className="h-7 w-7" aria-hidden="true" />
                    {photos.length + pending.length === 0 ? "მთავარი ფოტოს დამატება" : "ფოტოს დამატება"}
                </button>
            </li>}
        </ul>
        {uploadError && <p role="alert" className="mt-2 text-xs text-danger">{uploadError}</p>}
        {error && <p id={`${id}-error`} className="mt-1 text-xs text-danger">{error}</p>}
    </div>;
}
