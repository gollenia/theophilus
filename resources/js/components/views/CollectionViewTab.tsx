import { icons, Image, Pencil, Trash2, type LucideIcon } from 'lucide-react';
import { ContextMenu, ContextMenuTrigger, ContextMenuContent, ContextMenuItem } from '@/components/ui/context-menu';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { IconSelectorDialog } from '@/components/iconSelector/IconSelectorDialog';
import type { ViewPresentation } from './viewPresentation';

interface Props {
    presentation: ViewPresentation;
    name: string;
    icon: LucideIcon;
    customIcon?: { icon: string | null; icon_type: 'emoji' | 'lucide' | null };
    active: boolean;
    canEdit: boolean;
    onSelect: () => void;
    onRename: (name: string) => Promise<void>;
    onIconChange: (iconType: 'emoji' | 'lucide', icon: string) => Promise<void>;
    onDelete: () => Promise<void>;
}

export function CollectionViewTab({
    presentation,
    name,
    icon: DefaultIcon,
    customIcon,
    active,
    canEdit,
    onSelect,
    onRename,
    onIconChange,
    onDelete,
}: Props) {
    const [dialog, setDialog] = useState<'rename' | 'delete' | null>(null);
    const [newName, setNewName] = useState(name);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const [iconOpen, setIconOpen] = useState(false);
    const [iconError, setIconError] = useState('');
    const [savingIcon, setSavingIcon] = useState(false);

    function openDialog(next: 'rename' | 'delete') {
        setNewName(name);
        setError('');
        setDialog(next);
    }
    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (pending || (dialog === 'rename' && !newName.trim())) return;
        setPending(true);
        setError('');
        try {
            if (dialog === 'rename') await onRename(newName.trim());
            else await onDelete();
            setDialog(null);
        } catch {
            setError(
                dialog === 'rename'
                    ? 'Die Ansicht konnte nicht umbenannt werden.'
                    : 'Die Ansicht konnte nicht gelöscht werden.',
            );
        } finally {
            setPending(false);
        }
    }
    async function selectIcon(iconType: 'emoji' | 'lucide', icon: string) {
        if (savingIcon) return;
        setSavingIcon(true);
        setIconError('');
        try {
            await onIconChange(iconType, icon);
            setIconOpen(false);
        } catch {
            setIconError('Das Icon konnte nicht gespeichert werden.');
        } finally {
            setSavingIcon(false);
        }
    }
    const Icon =
        customIcon?.icon_type === 'lucide' && customIcon.icon && customIcon.icon in icons
            ? icons[customIcon.icon as keyof typeof icons]
            : DefaultIcon;
    const tab = (
        <Button
            type="button"
            size="sm"
            variant={active ? 'secondary' : 'ghost'}
            aria-pressed={active}
            onClick={onSelect}
        >
            {customIcon?.icon_type === 'emoji' && customIcon.icon ? (
                <span aria-hidden="true">{customIcon.icon}</span>
            ) : (
                <Icon aria-hidden="true" />
            )}
            {name}
        </Button>
    );

    return (
        <>
            {canEdit ? (
                <ContextMenu>
                    <ContextMenuTrigger render={tab} />
                    <ContextMenuContent>
                        <ContextMenuItem onClick={() => openDialog('rename')}>
                            <Pencil aria-hidden="true" className="size-4" />
                            Umbenennen
                        </ContextMenuItem>
                        <ContextMenuItem
                            onClick={() => {
                                setIconError('');
                                setIconOpen(true);
                            }}
                        >
                            <Image aria-hidden="true" className="size-4" />
                            Icon ändern
                        </ContextMenuItem>
                        {presentation !== 'table' && (
                            <ContextMenuItem variant="destructive" onClick={() => openDialog('delete')}>
                                <Trash2 aria-hidden="true" className="size-4" />
                                Löschen
                            </ContextMenuItem>
                        )}
                    </ContextMenuContent>
                </ContextMenu>
            ) : (
                tab
            )}
            <IconSelectorDialog
                open={iconOpen}
                onOpenChange={(open) => {
                    if (!savingIcon) setIconOpen(open);
                }}
                onSelectIcon={(type, icon) => void selectIcon(type, icon)}
                title="Ansichts-Icon"
                description="Wähle ein Emoji oder ein Lucide-Icon für diese Ansicht."
                error={iconError}
            />
            <Dialog
                open={dialog !== null}
                onOpenChange={(open) => {
                    if (!open && !pending) setDialog(null);
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{dialog === 'rename' ? 'Ansicht umbenennen' : 'Ansicht löschen?'}</DialogTitle>
                        <DialogDescription>
                            {dialog === 'rename'
                                ? 'Gib einen neuen Namen für die Ansicht ein.'
                                : `„${name}“ wird aus dieser Collection entfernt. Einträge und Properties bleiben erhalten. Du kannst die Ansicht später wieder hinzufügen.`}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submit} className="grid gap-4">
                        {dialog === 'rename' && (
                            <Input
                                autoFocus
                                aria-label="Name der Ansicht"
                                maxLength={255}
                                value={newName}
                                onChange={(event) => setNewName(event.target.value)}
                            />
                        )}
                        {error && (
                            <p role="alert" className="text-sm text-destructive">
                                {error}
                            </p>
                        )}
                        <DialogFooter>
                            <Button type="button" variant="outline" disabled={pending} onClick={() => setDialog(null)}>
                                Abbrechen
                            </Button>
                            <Button
                                type="submit"
                                variant={dialog === 'delete' ? 'destructive' : 'default'}
                                disabled={pending || (dialog === 'rename' && !newName.trim())}
                            >
                                {pending
                                    ? 'Wird gespeichert …'
                                    : dialog === 'rename'
                                      ? 'Umbenennen'
                                      : 'Ansicht löschen'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
