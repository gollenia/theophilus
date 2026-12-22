import { useTranslation } from 'react-i18next';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { PropertyOptionBadge } from '../PropertyOptionBadge';
import type { PropertyOption } from '../types';

export function SelectEditor({
    options,
    selectedId,
    onSave,
    onClose,
    status = false,
}: {
    options: PropertyOption[];
    selectedId?: number;
    onSave: (optionId: number | null) => void;
    onClose: (save?: boolean) => void;
    status?: boolean;
}) {
    const { t: tView } = useTranslation('collections');

    return (
        <Select
            items={{
                none: tView('noSelection'),
                ...Object.fromEntries(options.map((option) => [String(option.id), option.label])),
            }}
            defaultOpen
            value={selectedId?.toString() ?? 'none'}
            onValueChange={(value) => {
                if (value === null) return;
                onSave(value === 'none' ? null : Number(value));
                onClose();
            }}
        >
            <SelectTrigger className="h-full w-full rounded-none border-0 shadow-none">
                <SelectValue placeholder={tView('choose')} />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value="none">{tView('noSelection')}</SelectItem>
                {status
                    ? (['todo', 'in_progress', 'done'] as const).map((group) => (
                          <SelectGroup key={group}>
                              <SelectLabel>
                                  {group === 'todo'
                                      ? tView('todo')
                                      : group === 'in_progress'
                                        ? tView('inProgress')
                                        : tView('completed')}
                              </SelectLabel>
                              {options
                                  .filter((option) => option.status_group === group)
                                  .map((option) => (
                                      <SelectItem key={option.id} value={option.id.toString()}>
                                          <PropertyOptionBadge option={option} />
                                      </SelectItem>
                                  ))}
                          </SelectGroup>
                      ))
                    : options.map((option) => (
                          <SelectItem key={option.id} value={option.id.toString()}>
                              <PropertyOptionBadge option={option} />
                          </SelectItem>
                      ))}
            </SelectContent>
        </Select>
    );
}
