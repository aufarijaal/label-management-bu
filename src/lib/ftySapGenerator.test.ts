import { describe, expect, it } from 'vitest';
import { detectFtySapMonths, generateFtySapIds, sortFtySapDateList } from './ftySapGenerator';

describe('Fty SAP generator', () => {
    it('detects unique months and starts sequences independently', () => {
        const dateList = '11/15/2026\n11/16/2026\n12/01/2026';
        const detected = detectFtySapMonths(dateList);

        expect(detected.months.map((month) => month.key)).toEqual(['2026-11', '2026-12']);

        const result = generateFtySapIds({
            dateList,
            startingSequences: { '2026-11': 12, '2026-12': 1 }
        });

        expect(result.rows.map((row) => row.sapId)).toEqual([
            'IB26110012',
            'IB26110013',
            'IB26120001'
        ]);
    });

    it('reports invalid entries and ignores them in generated rows', () => {
        const result = generateFtySapIds({
            dateList: '11/15/2026\nnot-a-date\n02/30/2026',
            startingSequences: { '2026-11': 1 }
        });

        expect(result.rows).toHaveLength(1);
        expect(result.invalidEntries).toEqual(['not-a-date', '02/30/2026']);
    });

    it('sorts valid dates chronologically', () => {
        expect(sortFtySapDateList('12/01/2026\n11/15/2026\n11/02/2026', 'asc')).toBe(
            '11/02/2026\n11/15/2026\n12/01/2026'
        );
    });
});
