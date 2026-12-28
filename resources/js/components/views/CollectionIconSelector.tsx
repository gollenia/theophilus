import { router } from '@inertiajs/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IconSelectorDialog } from '@/components/iconSelector/IconSelectorDialog';
import { Button } from '@/components/ui/button';
import { show, update } from '@/routes/collections/icon';
import { CollectionIcon } from './CollectionIcon';

type Props = {
    workspace: { slug: string };
    collection: { id: number; icon?: string | null; icon_type?: string | null; icon_color?: string | null };
    canEdit: boolean;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
};

export function CollectionIconSelector({ workspace, collection, canEdit, open, onOpenChange }: Props) {
    const { t: tView } = useTranslation('collections');

    const [internalOpen, setInternalOpen] = useState(false);
    const setOpen = onOpenChange ?? setInternalOpen;
    const [error, setError] = useState('');
    const icon = (
        <CollectionIcon
            icon={collection.icon}
            iconType={collection.icon_type}
            iconColor={collection.icon_color}
            uploadUrl={show.url({ workspace, collection })}
            className="size-10 shrink-0 text-3xl text-foreground"
        />
    );
    if (!canEdit) return <div className="flex size-16 shrink-0 items-center justify-center">{icon}</div>;
    function save(data: {
        icon_type: 'emoji' | 'lucide' | 'upload';
        icon?: string;
        icon_file?: File;
        icon_color?: string | null;
    }) {
        setError('');
        router.post(
            update.url({ workspace, collection }),
            { ...data, _method: 'PUT' },
            {
                forceFormData: data.icon_type === 'upload',
                preserveScroll: true,
                onSuccess: () => setOpen(false),
                onError: (errors) => setError(errors.icon_file ?? errors.icon ?? tView('iconFailed')),
            },
        );
    }
    return (
        <IconSelectorDialog
            open={open ?? internalOpen}
            enableColor
            currentIcon={collection.icon_type === 'lucide' ? collection.icon : null}
            initialColor={collection.icon_color}
            onOpenChange={setOpen}
            title={tView('collectionIcon')}
            description={tView('iconHelp')}
            error={error}
            onSelectIcon={(iconType, value, color) =>
                save({ icon_type: iconType, icon: value, icon_color: color ?? null })
            }
            onUploadIcon={(file) => save({ icon_type: 'upload', icon_file: file })}
            trigger={
                open !== undefined ? undefined : (
                    <Button
                        type="button"
                        aria-label={tView('editIcon')}
                        className="size-16 rounded-xl"
                        size="icon"
                        variant="ghost"
                    >
                        {icon}
                    </Button>
                )
            }
        />
    );
}
