import { Input } from '@/components/ui/input';

function selectTitle(node: HTMLInputElement | null) {
    node?.select();
}

export function TaskTitleInput({
    title,
    label,
    className,
    finish,
}: {
    title: string;
    label: string;
    className?: string;
    finish: (title: string) => void;
}) {
    return (
        <Input
            ref={selectTitle}
            aria-label={label}
            defaultValue={title}
            maxLength={255}
            className={`-my-[3px] -ml-[7px] h-auto flex-1 select-text border-neutral-300 px-[6px] py-[2px] text-[length:inherit] leading-[inherit] shadow-none focus-visible:border-neutral-400 focus-visible:ring-1 focus-visible:ring-ring/40 md:text-[length:inherit] dark:border-neutral-700 ${className ?? ''}`}
            onBlur={(event) => finish(event.currentTarget.value.trim() || title)}
            onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key !== 'Escape' && event.key !== 'Enter') return;
                event.stopPropagation();
                event.preventDefault();
                if (event.key === 'Escape') event.currentTarget.value = title;
                event.currentTarget.blur();
            }}
        />
    );
}
