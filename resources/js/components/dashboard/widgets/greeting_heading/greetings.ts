import de from '../../../../locales/de/dashboard.json' with { type: 'json' };

const greetings = {
    morning: ['morning', 'ready', 'welcome'],
    day: ['afternoon', 'todayPlans', 'goodToSee'],
    evening: ['evening', 'overview', 'welcome'],
    night: ['awake', 'welcomeBack', 'niceToSee'],
} as const;

export function timeOfDay(date: Date): keyof typeof greetings {
    const hour = date.getHours();
    if (hour >= 5 && hour < 11) return 'morning';
    if (hour >= 11 && hour < 17) return 'day';
    if (hour >= 17 && hour < 22) return 'evening';
    return 'night';
}

export function firstName(name: string | null | undefined): string {
    return name?.trim().split(/\s+/u)[0] ?? '';
}

type Greeting = (typeof greetings)[keyof typeof greetings][number];
export function greetingFor(
    date: Date,
    widgetId: string,
    name?: string | null,
    givenName?: string | null,
    translate: (key: Greeting | `${Greeting}Named`, values: { name: string }) => string = (key, values) =>
        de[key].replace('{{name}}', () => values.name),
): string {
    const period = timeOfDay(date);
    const seed = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}-${period}-${widgetId}`;
    let hash = 0;
    for (const character of seed) hash = (Math.imul(hash, 31) + character.charCodeAt(0)) >>> 0;
    const options = greetings[period];
    const key = options[hash % options.length];
    const first = givenName?.trim() || firstName(name);
    return translate(first ? `${key}Named` : key, { name: first });
}
