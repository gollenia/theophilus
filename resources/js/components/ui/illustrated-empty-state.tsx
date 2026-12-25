export function IllustratedEmptyState({
    image,
    width,
    height,
    label,
    compact = false,
}: {
    image: string;
    width: number;
    height: number;
    label: string;
    compact?: boolean;
}) {
    return (
        <div
            role="status"
            className={`flex flex-col items-center text-center font-medium ${compact ? 'gap-3 py-4 text-sm' : 'gap-5 py-12 text-lg'}`}
        >
            <img
                src={image}
                alt=""
                width={width}
                height={height}
                className={`h-auto max-w-[70%] dark:brightness-90 ${compact ? 'w-32' : 'w-56 sm:w-64'}`}
            />
            <p>{label}</p>
        </div>
    );
}
