import type { BaseComponentProps } from '@json-render/react';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const tones = {
    outline: 'border border-neutral-300 bg-background dark:border-neutral-700',
    neutral: 'bg-neutral-100 dark:bg-neutral-800',
    sky: 'bg-sky-50 dark:bg-sky-950/40',
    violet: 'bg-violet-50 dark:bg-violet-950/40',
    emerald: 'bg-emerald-50 dark:bg-emerald-950/40',
    amber: 'bg-amber-50 dark:bg-amber-950/40',
} as const;

type FlowStepProps = {
    title: string;
    description?: string;
    tone?: keyof typeof tones;
    align?: 'left' | 'center';
};

export function InteractiveFlowStep({ props }: BaseComponentProps<FlowStepProps>) {
    return (
        <div
            className={`rounded-lg px-4 py-4 ${tones[props.tone ?? 'outline']} ${props.align === 'left' ? 'text-left' : 'text-center'}`}
        >
            <p className="font-semibold">{props.title}</p>
            {props.description && <p className="mt-1 text-sm text-muted-foreground">{props.description}</p>}
        </div>
    );
}

export function InteractiveFlowArrow({ props }: BaseComponentProps<{ direction?: 'down' | 'right' }>) {
    const { t: tEditor } = useTranslation('editor');

    const Icon = props.direction === 'right' ? ArrowRight : ArrowDown;
    return (
        <div
            className="flex justify-center text-muted-foreground"
            role="img"
            aria-label={props.direction === 'right' ? tEditor('continueToTheRight') : tEditor('continueDown')}
        >
            <Icon aria-hidden="true" className="size-4" />
        </div>
    );
}
