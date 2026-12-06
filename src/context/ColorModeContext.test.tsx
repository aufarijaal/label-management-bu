import * as React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { ColorModeProvider, useColorMode } from './ColorModeContext';

function ColorPreferenceControl() {
    const { accentColor, setAccentColor } = useColorMode();

    return (
        <>
            <span>{accentColor}</span>
            <button onClick={() => setAccentColor('#1976D2')}>Change accent</button>
        </>
    );
}

describe('ColorModeProvider accent color', () => {
    beforeEach(() => {
        localStorage.clear();
        localStorage.setItem('colorMode', 'light');
    });

    it('loads a saved accent color and persists changes', async () => {
        localStorage.setItem('accentColor', '#7B1FA2');

        const { unmount } = render(
            <ColorModeProvider>
                <ColorPreferenceControl />
            </ColorModeProvider>
        );

        await waitFor(() => {
            expect(screen.getByText('#7B1FA2')).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole('button', { name: 'Change accent' }));

        expect(screen.getByText('#1976D2')).toBeInTheDocument();
        expect(localStorage.getItem('accentColor')).toBe('#1976D2');
        unmount();
    });

    it('ignores malformed saved accent colors', async () => {
        localStorage.setItem('accentColor', '#123ABC');

        render(
            <ColorModeProvider>
                <ColorPreferenceControl />
            </ColorModeProvider>
        );

        await waitFor(() => {
            expect(screen.getByText('#188038')).toBeInTheDocument();
        });
    });
});
