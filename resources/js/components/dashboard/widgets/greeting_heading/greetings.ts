const greetings = {
    morning: ['Guten Morgen', 'Bereit für einen neuen Tag?', 'Schön, dass du da bist'],
    day: ['Guten Tag', 'Was steht heute an?', 'Schön, dich zu sehen'],
    evening: ['Guten Abend', 'Zeit für einen ruhigen Überblick', 'Schön, dass du da bist'],
    night: ['Noch wach?', 'Willkommen zurück', 'Gut, dich zu sehen'],
};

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

export function greetingFor(date: Date, widgetId: string, name?: string | null, givenName?: string | null): string {
    const period = timeOfDay(date);
    const seed = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}-${period}-${widgetId}`;
    let hash = 0;
    for (const character of seed) hash = (Math.imul(hash, 31) + character.charCodeAt(0)) >>> 0;
    const options = greetings[period];
    const text = options[hash % options.length];
    const first = givenName?.trim() || firstName(name);
    if (!first) return text;
    const question = text.endsWith('?');
    return `${question ? text.slice(0, -1) : text}, ${first}${question ? '?' : ''}`;
}
