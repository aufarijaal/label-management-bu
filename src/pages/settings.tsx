import * as React from 'react';
import Head from 'next/head';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CircularProgress from '@mui/material/CircularProgress';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import SettingsIcon from '@mui/icons-material/Settings';
import AppLayout from '../components/AppLayout';
import { ACCENT_COLORS, useColorMode } from '../context/ColorModeContext';
import { supabase } from '../lib/supabaseClient';

export default function SettingsPage() {
    const { accentColor, setAccentColor } = useColorMode();
    const [sizeRunPassword, setSizeRunPassword] = React.useState('');
    const [currentSizeRunPassword, setCurrentSizeRunPassword] = React.useState<string | null>(null);
    const [loadingCurrentPassword, setLoadingCurrentPassword] = React.useState(true);
    const [currentPasswordError, setCurrentPasswordError] = React.useState('');
    const [savingPassword, setSavingPassword] = React.useState(false);
    const [passwordMessage, setPasswordMessage] = React.useState<{ type: 'success' | 'error'; text: string } | null>(null);

    React.useEffect(() => {
        let current = true;

        async function loadSizeRunPassword() {
            try {
                const { data, error } = await supabase
                    .from('metadata')
                    .select('value')
                    .eq('name', 'sizerun_password')
                    .maybeSingle();

                if (error) throw new Error(error.message);
                if (current) setCurrentSizeRunPassword(typeof data?.value === 'string' ? data.value : null);
            } catch (error) {
                if (current) setCurrentPasswordError(error instanceof Error ? error.message : 'Failed to load the Size Run password.');
            } finally {
                if (current) setLoadingCurrentPassword(false);
            }
        }

        void loadSizeRunPassword();
        return () => {
            current = false;
        };
    }, []);

    async function saveSizeRunPassword(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setSavingPassword(true);
        setPasswordMessage(null);

        try {
            const { data: existing, error: lookupError } = await supabase
                .from('metadata')
                .select('id')
                .eq('name', 'sizerun_password')
                .maybeSingle();

            if (lookupError) throw new Error(lookupError.message);

            const result = existing
                ? await supabase.from('metadata').update({ value: sizeRunPassword }).eq('id', existing.id).select('id').maybeSingle()
                : await supabase.from('metadata').insert({ name: 'sizerun_password', value: sizeRunPassword }).select('id').single();

            if (result.error) throw new Error(result.error.message);
            if (!result.data) throw new Error('The Size Run password was not saved.');

            setCurrentSizeRunPassword(sizeRunPassword);
            setCurrentPasswordError('');
            setSizeRunPassword('');
            setPasswordMessage({ type: 'success', text: 'Size Run password saved.' });
        } catch (error) {
            setPasswordMessage({
                type: 'error',
                text: error instanceof Error ? error.message : 'Failed to save the Size Run password.'
            });
        } finally {
            setSavingPassword(false);
        }
    }

    return (
        <AppLayout>
            <Head>
                <title>Settings — Biyu</title>
                <meta name="viewport" content="width=device-width, initial-scale=1" />
            </Head>

            <Box sx={{ py: 4, px: { xs: 2, md: 4 }, flex: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 4 }}>
                    <SettingsIcon sx={{ color: 'primary.main', fontSize: 32 }} />
                    <Box>
                        <Typography variant="h4" fontWeight={700}>
                            Settings
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                            Customize your app appearance
                        </Typography>
                    </Box>
                </Box>

                <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 3 }}>
                    <CardContent sx={{ p: 3 }}>
                        <Typography variant="h6" fontWeight={600} sx={{ mb: 1 }}>
                            Appearance
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                            Choose the accent color used throughout the app.
                        </Typography>
                        <FormControl size="small" sx={{ width: 220 }}>
                            <InputLabel id="accent-color-label">Accent color</InputLabel>
                            <Select
                                labelId="accent-color-label"
                                id="accent-color"
                                value={accentColor}
                                label="Accent color"
                                onChange={(event) => setAccentColor(event.target.value)}
                            >
                                {ACCENT_COLORS.map((color) => (
                                    <MenuItem key={color.value} value={color.value}>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                            <Box
                                                aria-hidden="true"
                                                sx={{
                                                    width: 16,
                                                    height: 16,
                                                    borderRadius: '50%',
                                                    bgcolor: color.value
                                                }}
                                            />
                                            {color.name}
                                        </Box>
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </CardContent>
                </Card>

                <Card elevation={0} sx={{ mt: 2, border: '1px solid', borderColor: 'divider', borderRadius: 3 }}>
                    <CardContent sx={{ p: 3 }}>
                        <Typography variant="h6" fontWeight={600} sx={{ mb: 1 }}>
                            Size Run password
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                            Set or change the password required to access the Size Run page.
                        </Typography>
                        <Box sx={{ mb: 2 }}>
                            <Typography variant="caption" color="text.secondary">Current password</Typography>
                            {loadingCurrentPassword ? (
                                <CircularProgress size={18} sx={{ display: 'block', mt: 0.5 }} />
                            ) : currentPasswordError ? (
                                <Alert severity="error" sx={{ mt: 0.5 }}>{currentPasswordError}</Alert>
                            ) : (
                                <Typography variant="body2" sx={{ mt: 0.5, fontFamily: 'monospace', overflowWrap: 'anywhere' }}>
                                    {currentSizeRunPassword ?? 'Not set'}
                                </Typography>
                            )}
                        </Box>
                        <Box component="form" onSubmit={saveSizeRunPassword}>
                            <Stack spacing={2} sx={{ maxWidth: 420 }}>
                                <TextField
                                    fullWidth
                                    type="password"
                                    autoComplete="new-password"
                                    label="New password"
                                    value={sizeRunPassword}
                                    onChange={(event) => setSizeRunPassword(event.target.value)}
                                    disabled={savingPassword}
                                />
                                {passwordMessage && <Alert severity={passwordMessage.type}>{passwordMessage.text}</Alert>}
                                <Button type="submit" variant="contained" disabled={savingPassword || !sizeRunPassword}>
                                    {savingPassword ? <CircularProgress size={22} color="inherit" /> : 'Save password'}
                                </Button>
                            </Stack>
                        </Box>
                    </CardContent>
                </Card>
            </Box>
        </AppLayout>
    );
}
