import { useForm } from '@inertiajs/react';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { store } from '@/routes/administration/users';

export function CreateUserDialog() {
    const [open, setOpen] = useState(false);
    const form = useForm({ name: '', email: '', password: '', password_confirmation: '', is_admin: false });

    function handleOpenChange(nextOpen: boolean) {
        setOpen(nextOpen);
        if (!nextOpen) {
            form.reset();
            form.clearErrors();
        }
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.post(store.url(), {
            preserveScroll: true,
            onSuccess: () => handleOpenChange(false),
            onError: () => form.reset('password', 'password_confirmation'),
        });
    }

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger render={<Button type="button" />}>Neu</DialogTrigger>
            <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Benutzer anlegen</DialogTitle>
                    <DialogDescription>Erstelle ein neues Benutzerkonto.</DialogDescription>
                </DialogHeader>
                <form className="grid gap-4" onSubmit={submit}>
                    {(
                        [
                            ['name', 'Name', 'text'],
                            ['email', 'E-Mail-Adresse', 'email'],
                            ['password', 'Passwort', 'password'],
                            ['password_confirmation', 'Passwort bestätigen', 'password'],
                        ] as const
                    ).map(([field, label, type]) => (
                        <div className="grid gap-2" key={field}>
                            <Label htmlFor={field}>{label}</Label>
                            <Input
                                id={field}
                                type={type}
                                required
                                value={form.data[field]}
                                onChange={(event) => form.setData(field, event.target.value)}
                            />
                            {form.errors[field] && <p className="text-sm text-destructive">{form.errors[field]}</p>}
                        </div>
                    ))}
                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={form.data.is_admin}
                            onChange={(event) => form.setData('is_admin', event.target.checked)}
                        />
                        Administrator
                    </label>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
                            Abbrechen
                        </Button>
                        <Button disabled={form.processing} type="submit">
                            Benutzer anlegen
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
