import { Send } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const responses = [
    'chatHolistic',
    'chatApproach',
    'chatStrategy',
    'chatChallenge',
    'chatBalance',
    'chatElaborate',
    'chatUltra',
    'chatQuota',
    'chatPotential',
    'chatNext',
    'chatDepth',
    'chatAnnual',
    'chatSatisfaction',
    'chatExclusive',
    'chatPriority',
] as const;

type Message = { id: number; role: 'user' | 'assistant'; text: string };

export function LandingChat({ open }: { open: boolean }) {
    const { t } = useTranslation('landing');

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
                ? t('chatLimit')
                : t(responses[Math.floor(Math.random() * responses.length)]);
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
                {t('chatName')} <span aria-hidden="true">✦</span>
            </div>
            <div
                role="log"
                aria-label={t('history')}
                aria-live="polite"
                className="max-h-[min(24rem,50vh)] min-h-32 space-y-3 overflow-y-auto p-4 text-sm"
            >
                <p className="rounded-xl bg-[#f3efff] p-3 text-[#51445f]">{t('welcome')}</p>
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
                        aria-label={t('typing')}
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
                    aria-label={t('message')}
                    placeholder={t('messageHint')}
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    className="min-w-0 flex-1 text-sm"
                />
                <Button
                    type="submit"
                    size="icon"
                    aria-label={t('send')}
                    disabled={!input.trim() || typing}
                    className="shrink-0 bg-[#7046e8] text-white hover:bg-[#5e35d1]"
                >
                    <Send />
                </Button>
            </form>
        </div>
    );
}
