import type { TFunction } from 'i18next';
import { Map as MapIcon, MapPin } from 'lucide-react';

export function mapPreview(tDash: TFunction<'dashboard'>) {
    return {
        label: tDash('map'),
        icon: MapIcon,
        description: tDash('mapHint'),
        preview: (
            <div className="relative overflow-hidden rounded-md bg-emerald-500/10">
                <svg viewBox="0 0 240 120" className="w-full" aria-hidden="true">
                    <path d="M-5 32 Q60 15 86 76 T250 88" fill="none" strokeWidth="14" className="stroke-sky-400/60" />
                    <path
                        d="M34 -5L68 125M-5 108L245 8M111 0L175 120M0 64L245 65"
                        fill="none"
                        strokeWidth="5"
                        className="stroke-background"
                    />
                </svg>
                <MapPin className="absolute left-[22%] top-[39%] size-6 fill-rose-500 text-white" />
                <MapPin className="absolute left-[55%] top-[12%] size-6 fill-rose-500 text-white" />
                <MapPin className="absolute left-[73%] top-[52%] size-6 fill-rose-500 text-white" />
            </div>
        ),
    };
}
