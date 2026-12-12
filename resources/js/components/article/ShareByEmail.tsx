import { Mail } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ShareRequestError, shareRequest } from '@/lib/share-request';
import { store } from '@/routes/articles/share-mail';

export function ShareByEmail({
    workspace,
    article,
    publicLinkEnabled,
}: {
    workspace: string;
    article: number;
    publicLinkEnabled: boolean;
}) {
    const [recipient, setRecipient] = useState('');
    const [format, setFormat] = useState<'link' | 'pdf'>('link');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function send() {
        setBusy(true);
        setError('');
        try {
            await shareRequest(store.url({ workspace, article }), 'POST', { recipient, format });
            setRecipient('');
            toast.success('E-Mail für den Versand vorgemerkt');
        } catch (exception) {
            setError(
                exception instanceof ShareRequestError && exception.message
                    ? exception.message
                    : 'Die E-Mail konnte nicht vorgemerkt werden.',
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <section className="space-y-3 border-t border-neutral-300 py-5 dark:border-neutral-700">
            <div className="flex items-center gap-3">
                <Mail aria-hidden="true" className="size-5 text-muted-foreground" />
                <h3 className="font-medium">Per E-Mail senden</h3>
            </div>
            <form
                className="space-y-3 sm:pl-8"
                onSubmit={(event) => {
                    event.preventDefault();
                    void send();
                }}
            >
                <Input
                    type="email"
                    value={recipient}
                    onChange={(event) => setRecipient(event.target.value)}
                    placeholder="E-Mail-Adresse"
                    aria-label="E-Mail-Adresse des Empfängers"
                    required
                    maxLength={255}
                />
                <div className="flex flex-wrap gap-2">
                    <Select
                        items={{ link: 'Leselink', pdf: 'PDF-Anhang' }}
                        value={format}
                        onValueChange={(value) => {
                            if (value === 'link' || value === 'pdf') setFormat(value);
                        }}
                    >
                        <SelectTrigger aria-label="Versandart" className="min-w-0 flex-1">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="link">Leselink</SelectItem>
                            <SelectItem value="pdf">PDF-Anhang</SelectItem>
                        </SelectContent>
                    </Select>
                    <Button
                        type="submit"
                        disabled={busy || !recipient.trim() || (format === 'link' && !publicLinkEnabled)}
                    >
                        Senden
                    </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                    {format === 'pdf'
                        ? 'Das PDF enthält den zuletzt gespeicherten Stand des Dokuments.'
                        : publicLinkEnabled
                          ? 'Ein Passwort wird nicht mitgesendet.'
                          : 'Gib zuerst den öffentlichen Link frei oder wähle PDF-Anhang.'}
                </p>
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
            </form>
        </section>
    );
}
