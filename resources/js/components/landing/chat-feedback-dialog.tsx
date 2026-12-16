import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';

type Props = { open: boolean; onOpenChange: (open: boolean) => void; onUpgrade: () => void };

export function ChatFeedbackDialog({ open, onOpenChange, onUpgrade }: Props) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="border-[#e8e1f1] bg-white text-[#292038] sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="font-serif text-2xl">
                        Wie zufrieden warst du mit unserem KI-Assistenten?
                    </DialogTitle>
                    <DialogDescription>Deine Meinung ist uns wichtig.</DialogDescription>
                </DialogHeader>
                <Textarea aria-label="Verbesserungsvorschläge" placeholder="Verbesserungsvorschläge" disabled />
                <Field orientation="horizontal" data-disabled className="w-auto items-start gap-2 text-[#81758d]">
                    <Checkbox id="chat-sales-contact" defaultChecked disabled className="mt-0.5" />
                    <FieldLabel htmlFor="chat-sales-contact">
                        Ich möchte von einem Sales Manager kontaktiert werden
                    </FieldLabel>
                </Field>
                <div className="grid gap-2">
                    <Button
                        variant="outline"
                        className="h-auto min-h-11 rounded-lg border-[#e7e1ef] bg-white px-4 py-3 text-center text-sm font-semibold whitespace-normal text-[#44394e] hover:bg-[#f8f6fc]"
                        onClick={() => onOpenChange(false)}
                    >
                        Sehr zufrieden
                    </Button>
                    <Button
                        variant="outline"
                        className="h-auto min-h-11 rounded-lg border-[#e7e1ef] bg-white px-4 py-3 text-center text-sm font-semibold whitespace-normal text-[#44394e] hover:bg-[#f8f6fc]"
                        onClick={() => onOpenChange(false)}
                    >
                        Außerordentlich zufrieden
                    </Button>
                    <Button
                        className="h-auto min-h-11 rounded-lg bg-[#7046e8] px-4 py-3 text-center text-sm leading-5 font-semibold whitespace-normal text-white shadow-sm hover:bg-[#5e35d1]"
                        onClick={onUpgrade}
                    >
                        Ich habe mich für ein Upgrade entschieden
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
