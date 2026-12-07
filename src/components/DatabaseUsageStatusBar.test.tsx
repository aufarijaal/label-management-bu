import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DatabaseUsageStatusBar from './DatabaseUsageStatusBar';

const fetchMock = vi.fn();

vi.mock('../context/AuthContext', () => ({
    useAuth: () => ({ session: { access_token: 'test-token' } })
}));

describe('DatabaseUsageStatusBar', () => {
    beforeEach(() => {
        fetchMock.mockReset();
        vi.stubGlobal('fetch', fetchMock);
    });

    it('shows database consumption from the usage endpoint', async () => {
        fetchMock.mockResolvedValue({
            ok: true,
            json: async () => ({
                databaseSizeMb: 42.5,
                tables: [{ recordCount: 20 }, { recordCount: 22 }],
                retrievedAt: '2026-12-07T00:00:00.000Z'
            })
        });

        render(<DatabaseUsageStatusBar />);

        await waitFor(() => {
            expect(screen.getByText('Database 42.5 of 150 MB')).toBeInTheDocument();
        });
        expect(screen.queryByText(/tables|rows/)).not.toBeInTheDocument();
        expect(screen.getByRole('link')).toHaveAttribute('href', '/database-usage');
        expect(fetchMock).toHaveBeenCalledWith(
            '/api/database-usage',
            expect.objectContaining({
                headers: { Authorization: 'Bearer test-token', Accept: 'application/json' }
            })
        );
    });

    it('shows an unavailable status when the request fails', async () => {
        fetchMock.mockRejectedValue(new Error('network error'));

        render(<DatabaseUsageStatusBar />);

        await waitFor(() => {
            expect(screen.getByText('Database usage unavailable')).toBeInTheDocument();
        });
    });
});
