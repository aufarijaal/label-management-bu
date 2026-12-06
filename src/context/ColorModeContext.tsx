import * as React from 'react';

type ColorMode = 'light' | 'dark';

export const ACCENT_COLORS = [
    { name: 'Green', value: '#188038' },
    { name: 'Blue', value: '#1976D2' },
    { name: 'Purple', value: '#7B1FA2' },
    { name: 'Orange', value: '#ED6C02' },
    { name: 'Red', value: '#D32F2F' },
] as const;

const DEFAULT_ACCENT_COLOR = ACCENT_COLORS[0].value;

function isAccentColor(color: string): boolean {
    return ACCENT_COLORS.some((option) => option.value === color);
}

interface ColorModeContextValue {
    mode: ColorMode;
    accentColor: string;
    toggleColorMode: () => void;
    setAccentColor: (color: string) => void;
}

export const ColorModeContext = React.createContext<ColorModeContextValue>({
    mode: 'light',
    accentColor: DEFAULT_ACCENT_COLOR,
    toggleColorMode: () => {},
    setAccentColor: () => {},
});

export function ColorModeProvider({ children }: { children: React.ReactNode }) {
    const [mode, setMode] = React.useState<ColorMode>('light');
    const [accentColor, setAccentColorState] = React.useState<string>(DEFAULT_ACCENT_COLOR);

    React.useEffect(() => {
        const stored = localStorage.getItem('colorMode') as ColorMode | null;
        if (stored === 'dark' || stored === 'light') {
            setMode(stored);
        } else {
            const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            setMode(prefersDark ? 'dark' : 'light');
        }

        const storedAccentColor = localStorage.getItem('accentColor');
        if (storedAccentColor && isAccentColor(storedAccentColor)) {
            setAccentColorState(storedAccentColor);
        }
    }, []);

    const toggleColorMode = React.useCallback(() => {
        setMode((prev) => {
            const next = prev === 'light' ? 'dark' : 'light';
            localStorage.setItem('colorMode', next);
            return next;
        });
    }, []);

    const setAccentColor = React.useCallback((color: string) => {
        if (!isAccentColor(color)) {
            throw new TypeError('Accent color must be selected from the available presets.');
        }
        localStorage.setItem('accentColor', color);
        setAccentColorState(color);
    }, []);

    const value = React.useMemo(
        () => ({ mode, accentColor, toggleColorMode, setAccentColor }),
        [mode, accentColor, toggleColorMode, setAccentColor]
    );

    return (
        <ColorModeContext.Provider value={value}>
            {children}
        </ColorModeContext.Provider>
    );
}

export function useColorMode() {
    return React.useContext(ColorModeContext);
}
