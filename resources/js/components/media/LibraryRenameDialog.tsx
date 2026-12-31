import { useForm } from '@inertiajs/react';
import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function LibraryRenameDialog({ name, url, onClose }: { name: string; url: string; onClose: () => void }) {
    const { t } = useTranslation(['library', 'navigation', 'common']);
    const id = useId();
    const input = useRef<HTMLInputElement>(null);
    const dot = name.lastIndexOf('.');
    const extension = dot > 0 ? name.slice(dot) : '';
    const form = useForm({ name: extension ? name.slice(0, dot) : name });
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !form.processing) onClose();
            }}
        >
            <DialogContent initialFocus={input} showCloseButton={!form.processing}>
                <DialogHeader>
                    <DialogTitle>{t('navigation:actions.rename')}</DialogTitle>
                </DialogHeader>
                <form
                    className="grid gap-6"
                    onSubmit={(event) => {
                        event.preventDefault();
                        form.transform((data) => ({ name: data.name.trim() + extension }));
                        form.patch(url, { preserveScroll: true, onSuccess: onClose });
                    }}
                >
                    <div className="grid gap-2">
                        <Label htmlFor={id}>{t('name')}</Label>
                        <div className="flex items-center gap-2">
                            <Input
                                id={id}
                                ref={input}
                                value={form.data.name}
                                disabled={form.processing}
                                onFocus={(event) => event.currentTarget.select()}
                                aria-invalid={!!form.errors.name}
                                onChange={(event) => {
                                    form.setData('name', event.target.value);
                                    form.clearErrors('name');
                                }}
                            />
                            {extension && (
                                <span className="max-w-32 truncate text-sm text-muted-foreground">{extension}</span>
                            )}
                        </div>
                        {form.errors.name && (
                            <p role="alert" className="text-sm text-destructive">
                                {form.errors.name}
                            </p>
                        )}
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" disabled={form.processing} onClick={onClose}>
                            {t('common:cancel')}
                        </Button>
                        <Button type="submit" disabled={form.processing || !form.data.name.trim()}>
                            {t('common:save')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
