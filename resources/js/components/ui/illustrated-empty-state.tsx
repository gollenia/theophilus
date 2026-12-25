const sizes = {
    compact: { container: 'gap-4 py-4 text-base', image: 'w-4/5 md:max-w-44' },
    standard: { container: 'gap-5 py-12 text-lg', image: 'max-w-[70%] w-56 sm:w-64' },
    large: { container: 'w-full min-w-0 gap-6 py-12 text-xl md:text-2xl', image: 'w-4/5 md:max-w-sm' },
};

export function IllustratedEmptyState({
    image,
    width,
    height,
    label,
    size = 'standard',
}: {
    image: string;
    width: number;
    height: number;
    label: string;
    size?: keyof typeof sizes;
}) {
    const styles = sizes[size];
    return (
        <div role="status" className={`flex flex-col items-center text-center font-medium ${styles.container}`}>
            <img
                src={image}
                alt=""
                width={width}
                height={height}
                className={`h-auto dark:brightness-90 ${styles.image}`}
            />
            <p>{label}</p>
        </div>
    );
}
