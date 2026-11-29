export interface FtySapGeneratorInput {
    dateList: string;
    startingSequences: Record<string, number>;
    maxRows?: number;
}

export interface FtySapMonth {
    key: string;
    label: string;
    year: number;
    month: number;
}

export interface FtySapRow {
    date: string;
    sapId: string;
    sequence: number;
}

export interface FtySapGeneratorResult {
    months: FtySapMonth[];
    rows: FtySapRow[];
    invalidEntries: string[];
    output: string;
}

export function monthKey(year: number, month: number): string {
    return `${year}-${String(month).padStart(2, '0')}`;
}

export function monthLabel(year: number, month: number): string {
    const date = new Date(year, month - 1, 1);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function parseDateEntry(raw: string): { date: string; year: number; month: number } | null {
    const value = raw.trim();
    const match = /^([0-9]{1,2})[/-]([0-9]{1,2})[/-]([0-9]{4})$/.exec(value);
    if (!match) return null;

    const month = Number(match[1]);
    const day = Number(match[2]);
    const year = Number(match[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;

    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;

    return {
        date: `${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}/${year}`,
        year,
        month
    };
}

export function detectFtySapMonths(dateList: string): { months: FtySapMonth[]; invalidEntries: string[] } {
    const entries = dateList
        .split(/[,;\n\r\t]+/)
        .map((entry) => entry.trim())
        .filter(Boolean);

    const monthMap = new Map<string, FtySapMonth>();
    const invalidEntries: string[] = [];

    entries.forEach((entry) => {
        const parsed = parseDateEntry(entry);
        if (!parsed) {
            invalidEntries.push(entry);
            return;
        }

        const key = monthKey(parsed.year, parsed.month);
        if (!monthMap.has(key)) {
            monthMap.set(key, {
                key,
                label: monthLabel(parsed.year, parsed.month),
                year: parsed.year,
                month: parsed.month
            });
        }
    });

    const months = Array.from(monthMap.values()).sort((a, b) => {
        if (a.year !== b.year) return a.year - b.year;
        return a.month - b.month;
    });

    return { months, invalidEntries };
}

export function generateFtySapIds(input: FtySapGeneratorInput): FtySapGeneratorResult {
    const maxRows = input.maxRows ?? 50000;
    const entries = input.dateList
        .split(/[,;\n\r\t]+/)
        .map((entry) => entry.trim())
        .filter(Boolean);

    if (entries.length === 0) {
        throw new Error('Enter at least one date.');
    }

    if (entries.length > maxRows) {
        throw new Error(`Output too large (${entries.length.toLocaleString()} rows).`);
    }

    const { months, invalidEntries } = detectFtySapMonths(input.dateList);
    if (months.length === 0) {
        throw new Error('No valid dates found. Use MM/DD/YYYY format, for example 11/15/2026.');
    }

    const counters = new Map<string, number>();
    months.forEach((month) => {
        const startingSequence = input.startingSequences[month.key];
        if (!Number.isInteger(startingSequence) || startingSequence < 0) {
            throw new Error(`Starting sequence for ${month.label} must be a whole number of 0 or more.`);
        }
        counters.set(month.key, startingSequence);
    });

    const rows: FtySapRow[] = [];
    entries.forEach((entry) => {
        const parsed = parseDateEntry(entry);
        if (!parsed) return;

        const key = monthKey(parsed.year, parsed.month);
        const sequence = counters.get(key)!;
        const yy = String(parsed.year).slice(-2);
        const mm = String(parsed.month).padStart(2, '0');
        rows.push({
            date: parsed.date,
            sapId: `IB${yy}${mm}${String(sequence).padStart(4, '0')}`,
            sequence
        });
        counters.set(key, sequence + 1);
    });

    return {
        months,
        rows,
        invalidEntries,
        output: rows.map((row) => row.sapId).join('\n')
    };
}

export function sortFtySapDateList(dateList: string, direction: 'asc' | 'desc' = 'asc'): string {
    const entries = dateList
        .split(/[,;\n\r\t]+/)
        .map((entry) => entry.trim())
        .filter(Boolean);

    return entries
        .map((entry, originalIndex) => ({ entry, originalIndex, parsed: parseDateEntry(entry) }))
        .sort((a, b) => {
            if (a.parsed && b.parsed) {
                const [, aDay] = a.parsed.date.split('/').map(Number);
                const [, bDay] = b.parsed.date.split('/').map(Number);
                const aValue = a.parsed.year * 372 + a.parsed.month * 31 + aDay;
                const bValue = b.parsed.year * 372 + b.parsed.month * 31 + bDay;
                const comparison = aValue - bValue;
                if (comparison !== 0) return direction === 'asc' ? comparison : -comparison;
            } else if (a.parsed !== b.parsed) {
                return a.parsed ? -1 : 1;
            }

            return a.originalIndex - b.originalIndex;
        })
        .map(({ entry }) => entry)
        .join('\n');
}
