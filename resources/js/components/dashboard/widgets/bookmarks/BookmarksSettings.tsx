import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { IconSelectorDialog } from '@/components/iconSelector/IconSelectorDialog';
import ArticleIcon from '@/components/tree/ArticleIcon';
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
import type { Bookmark, Widget } from '../../dashboardTypes';
import { bookmarkLabel, bookmarkUrl } from './bookmarks';

export function BookmarksSettings({
    widget,
    change,
}: {
    widget: Widget;
    change: (id: string, updates: Partial<Widget>) => void;
}) {
    const titleId = useId();
    const urlId = useId();
    const [draft, setDraft] = useState<Bookmark | null>(null);
    const [newItem, setNewItem] = useState(false);
    const [iconOpen, setIconOpen] = useState(false);
    const [error, setError] = useState('');
    const bookmarks = widget.bookmarks ?? [];
    function save() {
        if (!draft) return;
        const url = bookmarkUrl(draft.url);
        if (!url || url.length > 2048) {
            setError('Bitte gib eine gültige HTTP- oder HTTPS-Adresse ein.');
            return;
        }
        if (draft.icon_type !== 'favicon' && !draft.icon) {
            setError('Bitte wähle ein Icon aus.');
            return;
        }
        const bookmark = { ...draft, url, title: draft.title?.trim() || null };
        change(widget.id, {
            bookmarks: newItem
                ? [...bookmarks, bookmark]
                : bookmarks.map((item) => (item.id === draft.id ? bookmark : item)),
        });
        setDraft(null);
    }
    function move(index: number, offset: number) {
        const target = index + offset;
        if (target < 0 || target >= bookmarks.length) return;
        const next = [...bookmarks];
        [next[index], next[target]] = [next[target], next[index]];
        change(widget.id, { bookmarks: next });
    }
    return (
        <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">Lesezeichen</p>
            {bookmarks.map((item, index) => (
                <div key={item.id} className="flex items-center gap-1">
                    <span className="min-w-0 flex-1 truncate text-sm">{bookmarkLabel(item.url, item.title)}</span>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`${bookmarkLabel(item.url, item.title)} nach oben`}
                        disabled={index === 0}
                        onClick={() => move(index, -1)}
                    >
                        <ArrowUp />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`${bookmarkLabel(item.url, item.title)} nach unten`}
                        disabled={index === bookmarks.length - 1}
                        onClick={() => move(index, 1)}
                    >
                        <ArrowDown />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`${bookmarkLabel(item.url, item.title)} bearbeiten`}
                        onClick={() => {
                            setNewItem(false);
                            setDraft({ ...item });
                            setError('');
                        }}
                    >
                        <Pencil />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`${bookmarkLabel(item.url, item.title)} entfernen`}
                        onClick={() =>
                            change(widget.id, { bookmarks: bookmarks.filter((bookmark) => bookmark.id !== item.id) })
                        }
                    >
                        <Trash2 />
                    </Button>
                </div>
            ))}
            {bookmarks.length < 50 && (
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                        setNewItem(true);
                        setError('');
                        setDraft({ id: crypto.randomUUID(), url: '', title: '', icon_type: 'favicon', icon: null });
                    }}
                >
                    <Plus /> Lesezeichen hinzufügen
                </Button>
            )}
            <Dialog
                open={draft !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setDraft(null);
                        setIconOpen(false);
                    }
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{newItem ? 'Lesezeichen hinzufügen' : 'Lesezeichen bearbeiten'}</DialogTitle>
                        <DialogDescription>Gib eine Adresse ein und wähle das passende Icon.</DialogDescription>
                    </DialogHeader>
                    {draft && (
                        <form
                            className="flex flex-col gap-4"
                            onSubmit={(event) => {
                                event.preventDefault();
                                save();
                            }}
                        >
                            <label htmlFor={urlId} className="flex flex-col gap-1.5 text-sm">
                                Adresse
                                <Input
                                    id={urlId}
                                    type="text"
                                    inputMode="url"
                                    autoFocus
                                    maxLength={2048}
                                    placeholder="https://beispiel.de"
                                    value={draft.url}
                                    onChange={(event) => {
                                        setError('');
                                        setDraft({ ...draft, url: event.target.value });
                                    }}
                                    aria-invalid={Boolean(error)}
                                />
                            </label>
                            <label htmlFor={titleId} className="flex flex-col gap-1.5 text-sm">
                                Name{' '}
                                <span className="text-muted-foreground">
                                    Optional – sonst wird die Domain angezeigt.
                                </span>
                                <Input
                                    id={titleId}
                                    maxLength={255}
                                    value={draft.title ?? ''}
                                    onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                                />
                            </label>
                            <fieldset className="flex flex-col gap-2">
                                <legend className="text-sm font-medium">Icon</legend>
                                <div className="flex flex-wrap gap-2">
                                    <Button
                                        type="button"
                                        variant={draft.icon_type === 'favicon' ? 'default' : 'outline'}
                                        aria-pressed={draft.icon_type === 'favicon'}
                                        onClick={() => setDraft({ ...draft, icon_type: 'favicon', icon: null })}
                                    >
                                        Favicon
                                    </Button>
                                    <Button
                                        type="button"
                                        variant={draft.icon_type !== 'favicon' ? 'default' : 'outline'}
                                        aria-pressed={draft.icon_type !== 'favicon'}
                                        onClick={() => setIconOpen(true)}
                                    >
                                        {draft.icon_type !== 'favicon' && draft.icon && (
                                            <ArticleIcon
                                                article={{ icon: draft.icon, icon_type: draft.icon_type }}
                                                className="size-4"
                                            />
                                        )}
                                        {draft.icon_type !== 'favicon' ? 'Icon ändern' : 'Icon auswählen'}
                                    </Button>
                                </div>
                            </fieldset>
                            {error && (
                                <p role="alert" className="text-sm text-destructive">
                                    {error}
                                </p>
                            )}
                            <DialogFooter>
                                <Button type="button" variant="outline" onClick={() => setDraft(null)}>
                                    Abbrechen
                                </Button>
                                <Button type="submit">Speichern</Button>
                            </DialogFooter>
                        </form>
                    )}
                    <IconSelectorDialog
                        open={iconOpen}
                        onOpenChange={setIconOpen}
                        title="Lesezeichen-Icon"
                        description="Wähle ein Emoji oder Lucide-Icon."
                        onSelectIcon={(icon_type, icon) => {
                            setDraft((current) => (current ? { ...current, icon_type, icon } : null));
                            setIconOpen(false);
                        }}
                    />
                </DialogContent>
            </Dialog>
        </div>
    );
}
