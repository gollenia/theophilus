import { router } from '@inertiajs/react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { applyLocalization, type Preferences, useFormatters, useLocalization } from '@/i18n';
import { update } from '@/routes/profile/localization';
import { settingsRequest } from './settings-request';

const sample = new Date(2027, 0, 12, 14, 30);

export function ProfileLocalization() {
    const { t } = useTranslation(['settings', 'common']);
    const current = useLocalization();
    const format = useFormatters();
    const [status, setStatus] = useState<'saving' | 'saved' | 'saveFailed'>();
    const id = useId();
    async function save(change: Partial<Preferences>) {
        const next = { ...current, ...change };
        setStatus('saving');
        try {
            await settingsRequest(update.url(), 'PATCH', {
                locale: next.locale,
                regional_format: next.regional_format,
            });
            applyLocalization(next);
            setStatus('saved');
            router.reload({ only: ['auth', 'localization'] });
        } catch {
            setStatus('saveFailed');
        }
    }

    return (
        <section className="grid min-w-0 gap-4 border-t border-neutral-300 pt-6 dark:border-neutral-700">
            <h2 className="font-semibold">{t('localization.title')}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
                {(['locale', 'regional_format'] as const).map((field) => {
                    const language = field === 'locale';
                    const options = language ? current.languages : current.formats;
                    const displayName = (code: string) => {
                        const name =
                            new Intl.DisplayNames([language ? code : current.locale], {
                                type: 'language',
                                languageDisplay: 'standard',
                            }).of(code) ?? code;
                        return name.charAt(0).toUpperCase() + name.slice(1);
                    };
                    return (
                        <div key={field} className="grid min-w-0 gap-2">
                            <Label htmlFor={id + field}>
                                {language ? t('localization.language') : t('localization.format')}
                            </Label>
                            <Select
                                value={current[field]}
                                disabled={status === 'saving'}
                                onValueChange={(value) => {
                                    if (value && value !== current[field]) void save({ [field]: value });
                                }}
                            >
                                <SelectTrigger id={id + field} className="w-full min-w-0">
                                    <SelectValue className="min-w-0">
                                        <span className="truncate">{displayName(current[field])}</span>
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent alignItemWithTrigger={false}>
                                    {options.map((code) => (
                                        <SelectItem key={code} value={code}>
                                            {displayName(code)}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    );
                })}
            </div>
            <div className="grid gap-1 rounded-lg bg-muted p-3 text-sm">
                <h3 className="font-medium">{t('localization.preview')}</h3>
                <p>{format.date(sample)}</p>
                <p>{format.time(sample)}</p>
                <p>{format.number(1234.56)}</p>
            </div>
            {current.locale === 'en' && <p className="text-sm text-muted-foreground">{t('localization.partial')}</p>}
            <p aria-live="polite" className="min-h-5 text-sm text-muted-foreground">
                {status && t(status, { ns: 'common' })}
            </p>
        </section>
    );
}
