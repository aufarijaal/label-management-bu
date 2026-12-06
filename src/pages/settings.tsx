import * as React from 'react';
import Head from 'next/head';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Typography from '@mui/material/Typography';
import SettingsIcon from '@mui/icons-material/Settings';
import AppLayout from '../components/AppLayout';
import { ACCENT_COLORS, useColorMode } from '../context/ColorModeContext';

export default function SettingsPage() {
    const { accentColor, setAccentColor } = useColorMode();

    return (
        <AppLayout>
            <Head>
                <title>Settings — LabelManager</title>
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
            </Box>
        </AppLayout>
    );
}
