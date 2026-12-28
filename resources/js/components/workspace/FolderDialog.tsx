import { router, useForm } from '@inertiajs/react';
import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MediaFolder } from '@/components/media/FolderTree';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import * as files from '@/routes/files/folders';
import * as media from '@/routes/media/folders';

type FolderAction = { action: 'create'; folder?: MediaFolder } | { action: 'rename' | 'delete'; folder: MediaFolder };

export function useFolderDialog(
    kind: 'files' | 'media',
    workspace: string | undefined,
    onSuccess: (request: FolderAction) => void,
    clearError: () => void,
) {
    const [request, setRequest] = useState<FolderAction | null>(null);
    function open(next: FolderAction) {
        clearError();
        setRequest(next);
    }
    return {
        createRoot: () => open({ action: 'create' }),
        folderAction: (action: FolderAction['action'], folder: MediaFolder) => open({ action, folder }),
        dialog: request && workspace && (
            <FolderDialog
                kind={kind}
                workspace={workspace}
                request={request}
                onClose={() => setRequest(null)}
                onSuccess={() => {
                    setRequest(null);
                    onSuccess(request);
                }}
            />
        ),
    };
}

function FolderDialog({
    kind,
    workspace,
    request,
    onClose,
    onSuccess,
}: {
    kind: 'files' | 'media';
    workspace: string;
    request: FolderAction;
    onClose: () => void;
    onSuccess: () => void;
}) {
    const { t } = useTranslation(['navigation', 'common']);
    const { action, folder } = request;
    const routes = kind === 'media' ? media : files;
    const id = useId();
    const input = useRef<HTMLInputElement>(null);
    const form = useForm({ name: action === 'rename' ? folder.name : '' });
    const [error, setError] = useState('');

    if (action === 'delete') {
        return (
            <ConfirmDialog
                title={t('folders.delete')}
                description={
                    <>
                        {t('folders.confirm', { name: folder.name })}
                        {error && (
                            <span className="block text-destructive" role="alert">
                                {error}
                            </span>
                        )}
                    </>
                }
                confirmLabel={t('common:delete')}
                onCancel={onClose}
                onConfirm={() =>
                    new Promise<void>((resolve) => {
                        router.delete(routes.destroy.url([workspace, folder.id]), {
                            preserveScroll: true,
                            onSuccess,
                            onError: () => setError(t('folders.notEmpty')),
                            onFinish: () => resolve(),
                        });
                    })
                }
            />
        );
    }

    function submit() {
        if (form.processing || !form.data.name.trim()) return;
        const options = {
            preserveScroll: true,
            onSuccess,
            onError: () => setError(t(action === 'create' ? 'folders.createFailed' : 'folders.saveFailed')),
        };
        const name = form.data.name.trim();
        if (action === 'create') {
            form.transform(() => ({ name, parent_id: folder?.id ?? null }));
            form.post(routes.store.url({ workspace }), options);
        } else {
            form.transform(() => ({ name }));
            form.patch(routes.update.url([workspace, folder.id]), options);
        }
    }

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !form.processing) onClose();
            }}
        >
            <DialogContent initialFocus={input} showCloseButton={!form.processing}>
                <DialogHeader>
                    <DialogTitle>
                        {t(action === 'rename' ? 'actions.rename' : folder ? 'folders.subfolder' : 'folders.create')}
                    </DialogTitle>
                </DialogHeader>
                <form
                    className="grid gap-6"
                    onSubmit={(event) => {
                        event.preventDefault();
                        submit();
                    }}
                >
                    <div className="grid gap-2">
                        <Label htmlFor={id}>{t('folders.name')}</Label>
                        <Input
                            id={id}
                            ref={input}
                            value={form.data.name}
                            disabled={form.processing}
                            onFocus={(event) => event.currentTarget.select()}
                            aria-invalid={!!error}
                            aria-describedby={error ? `${id}-error` : undefined}
                            onChange={(event) => {
                                form.setData('name', event.target.value);
                                setError('');
                            }}
                        />
                        {error && (
                            <p id={`${id}-error`} className="text-sm text-destructive" role="alert">
                                {form.errors.name || error}
                            </p>
                        )}
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" disabled={form.processing} onClick={onClose}>
                            {t('common:cancel')}
                        </Button>
                        <Button type="submit" disabled={form.processing || !form.data.name.trim()}>
                            {action === 'create' ? t('folders.create') : t('common:save')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
