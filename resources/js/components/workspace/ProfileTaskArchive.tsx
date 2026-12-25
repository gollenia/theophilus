import { router } from '@inertiajs/react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useFormatters } from '@/i18n';
import { request } from '@/lib/json-request';
import { clear, preferences } from '@/routes/tasks/archive';

export function ProfileTaskArchive({ days }: { days: number }) {
    const { t } = useTranslation('planning');
    const format = useFormatters();
    const id = useId();
    const [value, setValue] = useState(days);
    const [saving, setSaving] = useState(false);
    const [confirm, setConfirm] = useState(false);
    function label(n: number) {
        return n === 0 ? t('archiveNever') : t('archiveAfter', { days: format.number(n) });
    }
    async function save(n: number) {
        setSaving(true);
        try {
            await request(preferences(), { task_archive_days: n });
            setValue(n);
            router.reload({ only: ['auth'] });
        } catch {
            toast.error(t('changeFailed'));
        } finally {
            setSaving(false);
        }
    }
    async function empty() {
        try {
            await request(clear(), { confirmed: true });
            setConfirm(false);
            toast.success(t('archiveCleared'));
        } catch {
            toast.error(t('changeFailed'));
        }
    }
    return (
        <section className="grid min-w-0 gap-4 border-t border-neutral-300 pt-6 dark:border-neutral-700">
            <h2 className="font-semibold">{t('myTasks')}</h2>
            <div className="grid gap-2">
                <Label htmlFor={id}>{t('archivePreference')}</Label>
                <Select
                    value={String(value)}
                    disabled={saving}
                    onValueChange={(v) => {
                        if (v !== null && Number(v) !== value) void save(Number(v));
                    }}
                >
                    <SelectTrigger id={id} className="w-full sm:w-64">
                        <SelectValue>{label(value)}</SelectValue>
                    </SelectTrigger>
                    <SelectContent alignItemWithTrigger={false}>
                        {[7, 14, 30, 90, 0].map((n) => (
                            <SelectItem key={n} value={String(n)}>
                                {label(n)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">{t('archiveHint')}</p>
            </div>
            <Button
                variant="outline"
                className="justify-self-start text-destructive"
                disabled={saving}
                onClick={() => setConfirm(true)}
            >
                {t('emptyArchive')}
            </Button>
            {confirm && (
                <ConfirmDialog
                    title={t('emptyArchive')}
                    description={t('archiveWarning')}
                    confirmLabel={t('permanentlyDelete')}
                    onConfirm={empty}
                    onCancel={() => setConfirm(false)}
                />
            )}
        </section>
    );
}
