import { router } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { update } from '@/routes/user-profile-information';

type Profile = { name: string; first_name: string; last_name: string; email: string };
type ProfileErrors = Partial<Record<keyof Profile, string[]>>;

export function ProfileInformation({
    user,
}: {
    user: { name: string; first_name?: string | null; last_name?: string | null; email: string };
}) {
    const { t } = useTranslation(['settings', 'common']);
    const [values, setValues] = useState<Profile>({
        name: user.name,
        first_name: user.first_name ?? '',
        last_name: user.last_name ?? '',
        email: user.email,
    });
    const [errors, setErrors] = useState<ProfileErrors>({});
    const [status, setStatus] = useState<'saving' | 'saved' | 'saveFailed' | null>(null);
    const latest = useRef(values);
    const saved = useRef(values);
    const saving = useRef(false);
    const queued = useRef(false);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const mounted = useRef(true);

    const save = useCallback(async function persist() {
        if (timer.current) clearTimeout(timer.current);
        timer.current = null;
        if (saving.current) {
            queued.current = true;
            return;
        }
        if (JSON.stringify(latest.current) === JSON.stringify(saved.current)) return;
        const snapshot = { ...latest.current };
        saving.current = true;
        if (mounted.current) setStatus('saving');
        try {
            const response = await fetch(update.url(), {
                method: 'PUT',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '',
                },
                body: JSON.stringify(snapshot),
                keepalive: true,
            });
            if (!response.ok) {
                const body = response.status === 422 ? await response.json() : null;
                if (mounted.current) {
                    setErrors(body?.errors ?? {});
                    setStatus('saveFailed');
                }
                return;
            }
            saved.current = snapshot;
            if (mounted.current) {
                setErrors({});
                setStatus(JSON.stringify(latest.current) === JSON.stringify(snapshot) ? 'saved' : null);
            }
            if (mounted.current) {
                router.reload({ only: ['auth'] });
            }
        } catch {
            if (mounted.current) setStatus('saveFailed');
            return;
        } finally {
            saving.current = false;
        }
        if (queued.current) {
            queued.current = false;
            void persist();
        }
    }, []);

    useEffect(() => {
        mounted.current = true;
        const flush = () => void save();
        window.addEventListener('pagehide', flush);
        return () => {
            window.removeEventListener('pagehide', flush);
            mounted.current = false;
            void save();
        };
    }, [save]);

    function change(field: keyof Profile, value: string) {
        const next = { ...latest.current, [field]: value };
        latest.current = next;
        setValues(next);
        setStatus(null);
        setErrors((previous) => ({ ...previous, [field]: undefined }));
        if (timer.current) clearTimeout(timer.current);
        if (field !== 'email' && next.email === saved.current.email) {
            timer.current = setTimeout(() => void save(), 1000);
        }
    }

    return (
        <section className="grid min-w-0 gap-4">
            <div className="grid gap-1">
                <h2 className="text-base font-semibold">{t('account.title')}</h2>
                <p className="text-sm text-muted-foreground">{t('account.hint')}</p>
            </div>
            <FieldGroup className="grid gap-4 @md:grid-cols-2">
                {(['first_name', 'last_name', 'name', 'email'] as const).map((field) => (
                    <Field className="min-w-0 gap-2" key={field} data-invalid={!!errors[field]?.length}>
                        <FieldLabel htmlFor={field} className="font-normal text-muted-foreground">
                            {field === 'name'
                                ? t('account.display')
                                : field === 'first_name'
                                  ? t('account.first')
                                  : field === 'last_name'
                                    ? t('account.last')
                                    : t('account.email')}
                        </FieldLabel>
                        <Input
                            id={field}
                            aria-invalid={!!errors[field]?.length}
                            aria-describedby={errors[field]?.length ? `${field}-error` : undefined}
                            type={field === 'email' ? 'email' : 'text'}
                            required={field === 'name' || field === 'email'}
                            value={values[field]}
                            onChange={(event) => change(field, event.target.value)}
                            onBlur={() => void save()}
                        />
                        {errors[field]?.[0] && <FieldError id={`${field}-error`}>{errors[field][0]}</FieldError>}
                    </Field>
                ))}
            </FieldGroup>
            <p aria-live="polite" className="text-sm text-muted-foreground empty:hidden">
                {status && t(status, { ns: 'common' })}
            </p>
        </section>
    );
}
