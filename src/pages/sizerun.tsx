import * as React from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Alert from '@mui/material/Alert';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Container from '@mui/material/Container';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { alpha, useTheme } from '@mui/material/styles';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import SearchIcon from '@mui/icons-material/Search';
import { supabase } from '../lib/supabaseClient';

const ORDER_DATA_TABLE = 'order_data';

const SIZE_FIELDS = [
    ['1', 'size_1'], ['1.5', 'size_1t'], ['2', 'size_2'], ['2.5', 'size_2t'],
    ['3', 'size_3'], ['3.5', 'size_3t'], ['4', 'size_4'], ['4.5', 'size_4t'],
    ['5', 'size_5'], ['5.5', 'size_5t'], ['6', 'size_6'], ['6.5', 'size_6t'],
    ['7', 'size_7'], ['7.5', 'size_7t'], ['8', 'size_8'], ['8.5', 'size_8t'],
    ['9', 'size_9'], ['9.5', 'size_9t'], ['10', 'size_10'], ['10.5', 'size_10t'],
    ['11', 'size_11'], ['11.5', 'size_11t'], ['12', 'size_12'], ['12.5', 'size_12t'],
    ['13', 'size_13'], ['13.5', 'size_13t']
] as [string, string][];

export default function SizeRunPage() {
    const router = useRouter();
    const theme = useTheme();
    const [query, setQuery] = React.useState('');
    const [rows, setRows] = React.useState<Record<string, unknown>[]>([]);
    const [loading, setLoading] = React.useState(false);
    const [error, setError] = React.useState('');
    const [searched, setSearched] = React.useState(false);

    const detailValue = (row: Record<string, unknown> | null, field: string) => {
        const value = row?.[field];
        return value === null || value === undefined || value === '' ? '—' : String(value);
    };

    async function searchPo() {
        const raw = query.trim().toUpperCase();
        if (!raw) {
            setError('Enter a PO number.');
            setRows([]);
            setSearched(true);
            return;
        }

        const po = raw.startsWith('IB') ? raw.slice(2) : raw;
        const candidates = /^\d{8}$/.test(po) ? [po, `IB${po}`] : [raw];

        setLoading(true);
        setError('');
        setRows([]);
        setSearched(true);

        try {
            const { data, error: queryError } = await supabase
                .from(ORDER_DATA_TABLE)
                .select('*')
                .in('fty_sap', candidates);

            if (queryError) throw new Error(queryError.message);
            if (!data || data.length === 0) {
                setError('PO not found in order data.');
                return;
            }
            setRows(data);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load PO details.');
        } finally {
            setLoading(false);
        }
    }

    const firstRow = rows[0] ?? null;
    const detailSizes = SIZE_FIELDS
        .map(([label, field]) => ({
            label,
            qty: rows.reduce((sum, row) => sum + (Number(row[field]) || 0), 0)
        }))
        .filter((size) => size.qty > 0);
    const detailQtyTotal = detailSizes.reduce((sum, size) => sum + size.qty, 0);

    return (
        <>
            <Head>
                <title>Size Run</title>
                <meta name="viewport" content="width=device-width, initial-scale=1.0" />
            </Head>

            <Box sx={{ bgcolor: 'background.default', color: 'text.primary', minHeight: '100vh' }}>
                <AppBar position="static" color="transparent" elevation={0} sx={{ borderBottom: `1px solid ${theme.palette.divider}` }}>
                    <Toolbar sx={{ gap: 1 }}>
                        <IconButton edge="start" color="inherit" onClick={() => router.push('/')}>
                            <ArrowBackIcon />
                        </IconButton>
                        <Typography variant="h6" fontWeight={700}>
                            Size Run
                        </Typography>
                    </Toolbar>
                </AppBar>

                <Container maxWidth="sm" sx={{ py: 3 }}>
                    <Stack spacing={2}>
                        <TextField
                            fullWidth
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') searchPo();
                            }}
                            placeholder="Enter PO number"
                            InputProps={{
                                startAdornment: <InputAdornment position="start">IB</InputAdornment>,
                                endAdornment: (
                                    <InputAdornment position="end">
                                        <IconButton aria-label="Search PO" onClick={searchPo} disabled={loading}>
                                            {loading ? <CircularProgress size={20} /> : <SearchIcon />}
                                        </IconButton>
                                    </InputAdornment>
                                )
                            }}
                        />

                        {error && <Alert severity="error">{error}</Alert>}

                        {loading && (
                            <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
                                <CircularProgress size={24} />
                            </Box>
                        )}

                        {!loading && searched && !error && firstRow && (
                            <Stack spacing={1.5}>
                                <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, overflow: 'hidden', bgcolor: 'background.paper' }}>
                                    <Box sx={{ px: 1.5, py: 1, bgcolor: '#17324d', color: '#fff' }}>
                                        <Typography variant="subtitle1" fontWeight={600}>{detailValue(firstRow, 'model_name')}</Typography>
                                    </Box>
                                    <Box sx={{ px: 1.5, py: 0.75 }}>
                                        <Typography variant="h4" fontWeight={700} sx={{ color: theme.palette.mode === 'dark' ? '#d9eaff' : '#17324d', lineHeight: 1.15, overflowWrap: 'anywhere' }}>
                                            {detailValue(firstRow, 'fty_sap')}
                                        </Typography>
                                    </Box>
                                    <Box sx={{ px: 1.5, py: 0.65, borderTop: '1px solid', borderColor: 'divider' }}>
                                        <Typography variant="subtitle1" color="text.secondary">{detailValue(firstRow, 'gtn')}</Typography>
                                    </Box>
                                </Box>

                                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.25 }}>
                                    <Stack spacing={1}>
                                        <Box sx={{ p: 1.25, bgcolor: theme.palette.mode === 'dark' ? alpha('#90caf9', 0.12) : '#eaf3fb', border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
                                            <Typography variant="caption" color="text.secondary">Destination</Typography>
                                            <Typography fontWeight={700} sx={{ overflowWrap: 'anywhere' }}>{detailValue(firstRow, 'destination')}</Typography>
                                        </Box>
                                        <Box sx={{ p: 1.25, bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
                                            <Typography variant="caption" color="text.secondary">Article</Typography>
                                            <Typography fontWeight={700}>{detailValue(firstRow, 'art')}</Typography>
                                        </Box>
                                    </Stack>
                                    <Box sx={{
                                        minHeight: 168,
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        border: '1px solid',
                                        borderColor: 'divider',
                                        borderRadius: 1,
                                        bgcolor: theme.palette.mode === 'dark' ? alpha('#90caf9', 0.1) : '#f5faff'
                                    }}>
                                        <Typography variant="h4" fontWeight={700} lineHeight={1.1}>{detailQtyTotal.toLocaleString()}</Typography>
                                        <Typography variant="body2" color="text.secondary" fontWeight={600}>prs</Typography>
                                    </Box>
                                </Box>

                                <Box>
                                    <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 0.75 }}>
                                        <Typography variant="subtitle2" fontWeight={700}>Size Run</Typography>
                                        <Typography variant="caption" color="text.secondary">{detailSizes.length} sizes</Typography>
                                    </Stack>
                                    <Box sx={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
                                        gap: 0.75,
                                        '@media (max-width: 359px)': { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }
                                    }}>
                                        {detailSizes.map((size, index) => (
                                            <Box key={size.label} sx={{
                                                minWidth: 0,
                                                minHeight: 58,
                                                display: 'flex',
                                                flexDirection: 'column',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                border: '1px solid',
                                                borderColor: 'divider',
                                                borderRadius: 1,
                                                bgcolor: index % 2 === 0
                                                    ? theme.palette.mode === 'dark' ? alpha('#90caf9', 0.14) : '#eaf3fb'
                                                    : 'background.paper'
                                            }}>
                                                <Typography variant="caption" fontWeight={600}>{size.label}</Typography>
                                                <Typography variant="body2" fontWeight={700}>{size.qty}</Typography>
                                            </Box>
                                        ))}
                                    </Box>
                                </Box>

                                <Box sx={{ p: 1.25, bgcolor: theme.palette.mode === 'dark' ? alpha('#90caf9', 0.08) : '#f5faff', border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
                                    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' }, gap: 1 }}>
                                        {([
                                            ['Old GTN', detailValue(firstRow, 'old_gtn')],
                                            ['PODD', detailValue(firstRow, 'podd')],
                                            ['CRD', detailValue(firstRow, 'crd')]
                                        ] as [string, string][]).map(([label, value]) => (
                                            <Box key={label} sx={{ minWidth: 0 }}>
                                                <Typography variant="caption" color="text.secondary">{label}</Typography>
                                                <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>{value}</Typography>
                                            </Box>
                                        ))}
                                    </Box>
                                </Box>
                            </Stack>
                        )}
                    </Stack>
                </Container>
            </Box>
        </>
    );
}
