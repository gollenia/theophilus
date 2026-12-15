import { type BaseComponentProps, useBoundProp } from '@json-render/react';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type TextQuestion = { question: string; suffix?: string; value: string; correct: string };
const normalized = (value: string) => value.trim().normalize('NFC').toLocaleLowerCase('de');
export function InteractiveTextQuiz({ props, bindings }: BaseComponentProps<TextQuestion>) {
    const id = useId();
    const [value, setValue] = useBoundProp(props.value, bindings?.value);
    const [checked, setChecked] = useState(false);
    return (
        <div className="space-y-3">
            <Label htmlFor={id}>{props.question}</Label>
            <div className="flex flex-wrap items-center gap-2">
                <Input
                    id={id}
                    className="w-48"
                    value={value ?? ''}
                    maxLength={200}
                    onChange={(event) => {
                        setValue(event.target.value);
                        setChecked(false);
                    }}
                />
                {props.suffix && <span className="text-sm">{props.suffix}</span>}
            </div>
            <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!value?.trim()}
                onClick={() => setChecked(true)}
            >
                Prüfen
            </Button>
            {checked && (
                <p role="status" className="text-sm">
                    {normalized(value ?? '') === normalized(props.correct)
                        ? 'Richtig!'
                        : 'Noch nicht richtig. Versuch es noch einmal.'}
                </p>
            )}
        </div>
    );
}

type Option = { value: string; label: string };
export function InteractiveMultiQuiz({
    props,
    bindings,
}: BaseComponentProps<{ question: string; value: string[]; options: Option[]; correct: string[] }>) {
    const id = useId();
    const [value, setValue] = useBoundProp(props.value, bindings?.value);
    const [checked, setChecked] = useState(false);
    const selected = value ?? [];
    const correct = selected.length === props.correct.length && props.correct.every((item) => selected.includes(item));
    return (
        <fieldset className="space-y-3">
            <legend className="text-sm font-medium">{props.question}</legend>
            <div className="space-y-2">
                {props.options.map((option, index) => (
                    <div key={option.value} className="flex items-center gap-2">
                        <Checkbox
                            id={`${id}-${index}`}
                            checked={selected.includes(option.value)}
                            onCheckedChange={(next) => {
                                setValue(
                                    next
                                        ? [...selected, option.value]
                                        : selected.filter((item) => item !== option.value),
                                );
                                setChecked(false);
                            }}
                        />
                        <Label htmlFor={`${id}-${index}`}>{option.label}</Label>
                    </div>
                ))}
            </div>
            <div className="flex gap-2">
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!selected.length}
                    onClick={() => setChecked(true)}
                >
                    Prüfen
                </Button>
                <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                        setValue([]);
                        setChecked(false);
                    }}
                >
                    Zurücksetzen
                </Button>
            </div>
            {checked && (
                <p role="status" className="text-sm">
                    {correct ? 'Richtig!' : 'Noch nicht richtig. Versuch es noch einmal.'}
                </p>
            )}
        </fieldset>
    );
}
