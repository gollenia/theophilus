import { Star } from 'lucide-react';

export function RatingCell({
    value,
    onChange,
}: {
    value: number | string | null | undefined;
    onChange?: (value: number | null) => void;
}) {
    const rating = value == null ? 0 : Number(value);
    if (!onChange) {
        return (
            <span
                role="img"
                aria-label={rating ? `${rating} von 5 Sternen` : 'Keine Bewertung'}
                className="inline-flex text-amber-500"
            >
                {[1, 2, 3, 4, 5].map((star) => (
                    <Star key={star} aria-hidden="true" className={`size-4 ${star <= rating ? 'fill-current' : ''}`} />
                ))}
            </span>
        );
    }
    return (
        <fieldset className="inline-flex items-center text-amber-500" aria-label="Bewertung">
            {[1, 2, 3, 4, 5].map((star) => (
                <button
                    key={star}
                    type="button"
                    aria-label={`${star} von 5 Sternen${star === rating ? ' – Bewertung entfernen' : ''}`}
                    aria-pressed={star === rating}
                    className="rounded-sm p-0.5 focus-visible:outline-2 focus-visible:outline-ring"
                    onClick={(event) => {
                        event.stopPropagation();
                        onChange(star === rating ? null : star);
                    }}
                >
                    <Star aria-hidden="true" className={`size-4 ${star <= rating ? 'fill-current' : ''}`} />
                </button>
            ))}
        </fieldset>
    );
}
