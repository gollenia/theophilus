export function convertInteger(value: string, from: 'hex' | 'decimal'): string | null {
    const input = value.trim();
    const valid = from === 'hex' ? /^-?(?:0x)?[0-9a-f]+$/i : /^-?[0-9]+$/;
    if (!valid.test(input)) return null;

    const negative = input.startsWith('-');
    const digits = negative ? input.slice(1) : input;
    const magnitude = BigInt(from === 'hex' ? `0x${digits.replace(/^0x/i, '')}` : digits);
    const number = negative ? -magnitude : magnitude;
    return number.toString(from === 'hex' ? 10 : 16).toUpperCase();
}
