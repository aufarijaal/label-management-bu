import { describe, expect, it } from 'vitest';
import { isValidMovementOperatorInfo, parseMovementOperatorInfo } from './poMovementOperator';

describe('PO movement operator info', () => {
    it('parses JSON details and legacy plain-text names', () => {
        expect(parseMovementOperatorInfo('{"name":"Sam","dept":"QA","id":"123"}')).toEqual({
            name: 'Sam',
            dept: 'QA',
            id: '123'
        });
        expect(parseMovementOperatorInfo('Sam')).toEqual({ name: 'Sam', dept: '', id: '' });
    });

    it('requires a name and department and limits each field to 16 characters', () => {
        expect(isValidMovementOperatorInfo({ name: '1234567890123456', dept: 'QA', id: '' })).toBe(true);
        expect(isValidMovementOperatorInfo({ name: '12345678901234567', dept: 'QA', id: '' })).toBe(false);
        expect(isValidMovementOperatorInfo({ name: 'Sam', dept: '', id: '' })).toBe(false);
        expect(isValidMovementOperatorInfo({ name: 'Sam', dept: 'QA', id: '12345678901234567' })).toBe(false);
    });
});
