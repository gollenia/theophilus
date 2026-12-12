import { router } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SETTINGS_FRAME_NAME } from '@/components/workspace/settingsNavigationItems';
import { update } from '@/routes/user-profile-information';

type Profile = { name: string; email: string };
type ProfileErrors = Partial<Record<keyof Profile, string[]>>;

export function ProfileInformation({ user }: { user: Profile }) {
    const [values, setValues] = useState<Profile>({ name: user.name, email: user.email });
    const [errors, setErrors] = useState<ProfileErrors>({});
    const [status, setStatus] = useState('');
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
        if (mounted.current) setStatus('Wird gespeichert …');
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
                    setStatus('Änderungen konnten nicht gespeichert werden.');
                }
                return;
            }
            saved.current = snapshot;
            if (mounted.current) {
                setErrors({});
                setStatus(JSON.stringify(latest.current) === JSON.stringify(snapshot) ? 'Gespeichert' : '');
            }
            if (window.parent !== window && window.name === SETTINGS_FRAME_NAME) {
                window.parent.postMessage({ type: 'theophilus:settings-user-updated' }, window.location.origin);
            } else if (mounted.current) {
                router.reload({ only: ['auth'] });
            }
        } catch {
            if (mounted.current) setStatus('Änderungen konnten nicht gespeichert werden.');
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
        setStatus('');
        setErrors((previous) => ({ ...previous, [field]: undefined }));
        if (timer.current) clearTimeout(timer.current);
        if (field === 'name' && next.email === saved.current.email) {
            timer.current = setTimeout(() => void save(), 1000);
        }
    }

    return (
        <section className="grid gap-4 border-t border-neutral-300 pt-6 dark:border-neutral-700">
            <div className="grid gap-1">
                <h2 className="font-semibold">Profil</h2>
                <p className="text-sm text-muted-foreground">Aktualisiere deinen Namen und deine E-Mail-Adresse.</p>
            </div>
            <div className="grid gap-5">
                {(['name', 'email'] as const).map((field) => (
                    <div className="grid gap-2" key={field}>
                        <Label htmlFor={field}>{field === 'name' ? 'Name' : 'E-Mail-Adresse'}</Label>
                        <Input
                            id={field}
                            type={field === 'email' ? 'email' : 'text'}
                            required
                            value={values[field]}
                            onChange={(event) => change(field, event.target.value)}
                            onBlur={() => void save()}
                        />
                        {errors[field]?.[0] && <p className="text-sm text-destructive">{errors[field][0]}</p>}
                    </div>
                ))}
                <p aria-live="polite" className="min-h-5 text-sm text-muted-foreground">
                    {status}
                </p>
            </div>
        </section>
    );
}
