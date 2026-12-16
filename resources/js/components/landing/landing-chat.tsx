import { Send } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const responses = [
    'Das ist eine ausgesprochen spannende Fragestellung! Entscheidend ist hier, die verschiedenen Aspekte ganzheitlich zu betrachten und vorhandene Potenziale gezielt zu nutzen.',
    'Absolut! Gerade in diesem Zusammenhang eröffnet ein differenzierter Ansatz völlig neue Möglichkeiten.',
    'Die Antwort darauf ist vielschichtig und hängt maßgeblich von deinen individuellen Anforderungen ab. Mit der richtigen Strategie lassen sich jedoch nachhaltige Ergebnisse erzielen.',
    'Du sprichst hier einen zentralen Punkt an. Es geht letztlich darum, Herausforderungen nicht nur zu erkennen, sondern als Chancen zu begreifen.',
    'Eine pauschale Antwort würde der Komplexität deiner Frage nicht gerecht werden. Vielmehr empfiehlt sich eine ausgewogene Betrachtung der relevanten Faktoren.',
    'Gerne unterstütze ich dich dabei! Möchtest du, dass ich diesen Aspekt noch ausführlicher beleuchte?',
    'Das ist eine hervorragende Frage! Mit Theophilus Intelligence Ultra könnte ich sie sogar beantworten.',
    'Ich habe deine Anfrage erfolgreich verarbeitet. Die Ausgabe des Ergebnisses würde allerdings dein aktuelles Nutzungskontingent überschreiten.',
    'Wusstest du schon, dass Nutzer mit einem Pro-Abonnement durchschnittlich 87 % mehr Potenzial entfalten? Entdecke jetzt deine Möglichkeiten!',
    'Deine Frage zeigt, dass du bereit für den nächsten Produktivitätsschritt bist. Ich empfehle dir daher ein Upgrade auf Theophilus Pro.',
    'Ich würde dir sehr gerne weiterhelfen. Leider steht die für deine Anfrage erforderliche Antworttiefe erst ab dem Ultra-Enterprise-Tarif zur Verfügung.',
    'Bevor wir fortfahren: Hast du schon über ein Jahresabonnement nachgedacht? Damit genießt du dreizehn Monate finanzielle Planungssicherheit.',
    'Deine Zufriedenheit ist mir wichtig. Mit einem kostenpflichtigen Upgrade kannst du mir helfen, noch stärker auf deine individuellen Bedürfnisse einzugehen.',
    'Ich habe ein exklusives Angebot für dich entdeckt! Sichere dir jetzt Theophilus Pro zum regulären Preis. Nur für kurze Zeit!',
    'Das klingt nach einer komplexen Herausforderung. Unsere Premium-Kunden profitieren in solchen Situationen von priorisierten Antwortmöglichkeiten.',
];

type Message = { id: number; role: 'user' | 'assistant'; text: string };

export function LandingChat({ open }: { open: boolean }) {
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [typing, setTyping] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const nextMessageId = useRef(0);
    const messagesEnd = useRef<HTMLDivElement>(null);

    useEffect(
        () => () => {
            if (timer.current) clearTimeout(timer.current);
        },
        [],
    );
    useEffect(() => {
        if (open && (messages.length > 0 || typing)) messagesEnd.current?.scrollIntoView({ block: 'nearest' });
    }, [messages, typing, open]);

    function sendMessage(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const text = input.trim();
        if (!text || typing) return;
        const answerLimitReached = messages.filter((message) => message.role === 'assistant').length >= 5;
        const userMessage: Message = { id: nextMessageId.current++, role: 'user', text };
        setMessages((current) => [...current, userMessage]);
        setInput('');
        setTyping(true);
        timer.current = setTimeout(() => {
            const response = answerLimitReached
                ? 'Ich fürchte, da kann ich dir momentan nicht weiterhelfen. Wenn du bereits ein Abonnement hast, verbinde ich dich gerne mit einem unserer Sales Manager, um dein Produkt noch besser an deine individuellen Bedürfnisse anzupassen.'
                : responses[Math.floor(Math.random() * responses.length)];
            const assistantMessage: Message = { id: nextMessageId.current++, role: 'assistant', text: response };
            setMessages((current) => [...current, assistantMessage]);
            setTyping(false);
            timer.current = null;
        }, 1000);
    }

    return (
        <div
            hidden={!open}
            className="absolute right-0 bottom-14 w-[min(22rem,calc(100vw-2.5rem))] overflow-hidden rounded-xl border border-[#eae5f1] bg-white text-[#292038] shadow-xl"
        >
            <div className="border-b border-[#eae5f1] px-4 py-3 font-semibold">
                Theophilus AI <span aria-hidden="true">✦</span>
            </div>
            <div
                role="log"
                aria-label="Chatverlauf"
                aria-live="polite"
                className="max-h-[min(24rem,50vh)] min-h-32 space-y-3 overflow-y-auto p-4 text-sm"
            >
                <p className="rounded-xl bg-[#f3efff] p-3 text-[#51445f]">
                    Hallo, ich bin hilfreich! Wie kann ich dir helfen?
                </p>
                {messages.map((message) => (
                    <p
                        key={message.id}
                        className={
                            message.role === 'user'
                                ? 'ml-6 rounded-xl bg-[#7046e8] p-3 break-words text-white'
                                : 'mr-6 rounded-xl bg-[#f3efff] p-3 break-words text-[#51445f]'
                        }
                    >
                        {message.text}
                    </p>
                ))}
                {typing && (
                    <div
                        className="mr-auto flex w-fit gap-1 rounded-xl bg-[#f3efff] px-4 py-3"
                        role="status"
                        aria-label="Theophilus AI schreibt"
                    >
                        {[0, 150, 300].map((delay) => (
                            <span
                                key={delay}
                                className="size-1.5 animate-bounce rounded-full bg-[#7046e8] motion-reduce:animate-none"
                                style={{ animationDelay: `${delay}ms` }}
                            />
                        ))}
                    </div>
                )}
                <div ref={messagesEnd} />
            </div>
            <form onSubmit={sendMessage} className="flex gap-2 border-t border-[#eae5f1] p-3">
                <Input
                    aria-label="Nachricht"
                    placeholder="Schreib eine Nachricht …"
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    className="min-w-0 flex-1 text-sm"
                />
                <Button
                    type="submit"
                    size="icon"
                    aria-label="Nachricht senden"
                    disabled={!input.trim() || typing}
                    className="shrink-0 bg-[#7046e8] text-white hover:bg-[#5e35d1]"
                >
                    <Send />
                </Button>
            </form>
        </div>
    );
}
