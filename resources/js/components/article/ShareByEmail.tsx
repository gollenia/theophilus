import i18n from 'i18next';
import { Mail } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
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
    const { t: tEditor } = useTranslation('editor');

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
            toast.success(tEditor('emailQueued'));
        } catch (exception) {
            setError(
                exception instanceof ShareRequestError && exception.message
                    ? exception.message
                    : i18n.t('editor:emailFailed'),
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <section className="space-y-3 border-t border-neutral-300 py-5 dark:border-neutral-700">
            <div className="flex items-center gap-3">
                <Mail aria-hidden="true" className="size-5 text-muted-foreground" />
                <h3 className="font-medium">{tEditor('sendByEmail')}</h3>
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
                    placeholder={tEditor('emailAddress')}
                    aria-label={tEditor('recipientEmailAddress')}
                    required
                    maxLength={255}
                />
                <div className="flex flex-wrap gap-2">
                    <Select
                        items={{ link: tEditor('readOnlyLink'), pdf: tEditor('pdfAttachment') }}
                        value={format}
                        onValueChange={(value) => {
                            if (value === 'link' || value === 'pdf') setFormat(value);
                        }}
                    >
                        <SelectTrigger aria-label={tEditor('deliveryMethod')} className="min-w-0 flex-1">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="link">{tEditor('readOnlyLink')}</SelectItem>
                            <SelectItem value="pdf">{tEditor('pdfAttachment')}</SelectItem>
                        </SelectContent>
                    </Select>
                    <Button
                        type="submit"
                        disabled={busy || !recipient.trim() || (format === 'link' && !publicLinkEnabled)}
                    >
                        {tEditor('send')}
                    </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                    {format === 'pdf'
                        ? tEditor('pdfSavedVersionHint')
                        : publicLinkEnabled
                          ? tEditor('thePasswordWillNotBeSent')
                          : tEditor('publicLinkRequired')}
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
