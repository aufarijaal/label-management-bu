export type MovementOperatorInfo = {
    name: string;
    dept: string;
    id: string;
};

export const MOVEMENT_OPERATOR_MAX_LENGTH = 16;

export function parseMovementOperatorInfo(value: string | null | undefined): MovementOperatorInfo {
    if (!value) {
        return { name: '', dept: '', id: '' };
    }

    try {
        const parsed: unknown = JSON.parse(value);
        if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
            const info = parsed as Record<string, unknown>;
            return {
                name: typeof info.name === 'string' ? info.name : '',
                dept: typeof info.dept === 'string' ? info.dept : '',
                id: typeof info.id === 'string' ? info.id : ''
            };
        }
    } catch {
        // Existing records stored the operator name as plain text.
    }

    return { name: value, dept: '', id: '' };
}

export function isValidMovementOperatorInfo(info: MovementOperatorInfo): boolean {
    return (
        Boolean(info.name.trim()) &&
        Boolean(info.dept.trim()) &&
        info.name.length <= MOVEMENT_OPERATOR_MAX_LENGTH &&
        info.dept.length <= MOVEMENT_OPERATOR_MAX_LENGTH &&
        info.id.length <= MOVEMENT_OPERATOR_MAX_LENGTH
    );
}
