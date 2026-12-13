import * as React from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Alert from '@mui/material/Alert';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Container from '@mui/material/Container';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import SearchIcon from '@mui/icons-material/Search';
import { supabase } from '../lib/supabaseClient';

const ORDER_DATA_TABLE = 'order_data';
const ACCESS_EXPIRY_KEY = 'sizerun-access-expires-at';
const ACCESS_DURATION_MS = 15 * 60 * 1000;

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
    const [query, setQuery] = React.useState('');
    const [rows, setRows] = React.useState<Record<string, unknown>[]>([]);
    const [loading, setLoading] = React.useState(false);
    const [error, setError] = React.useState('');
    const [searched, setSearched] = React.useState(false);
    const [password, setPassword] = React.useState('');
    const [authError, setAuthError] = React.useState('');
    const [authenticating, setAuthenticating] = React.useState(false);
    const [authorized, setAuthorized] = React.useState(false);
    const [checkingAccess, setCheckingAccess] = React.useState(true);

    const lockPage = React.useCallback((expired = false) => {
        window.localStorage.removeItem(ACCESS_EXPIRY_KEY);
        setAuthorized(false);
        setPassword('');
        setQuery('');
        setRows([]);
        setError('');
        setSearched(false);
        if (expired) setAuthError('Access expired. Enter the password again.');
    }, []);

    React.useEffect(() => {
        const expiresAt = Number(window.localStorage.getItem(ACCESS_EXPIRY_KEY));
        if (Number.isFinite(expiresAt) && expiresAt > Date.now()) {
            setAuthorized(true);
        } else {
            window.localStorage.removeItem(ACCESS_EXPIRY_KEY);
            if (expiresAt > 0) setAuthError('Access expired. Enter the password again.');
        }
        setCheckingAccess(false);
    }, []);

    React.useEffect(() => {
        if (!authorized) return;

        const expiresAt = Number(window.localStorage.getItem(ACCESS_EXPIRY_KEY));
        if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
            lockPage(true);
            return;
        }

        const checkExpiry = () => {
            if (Date.now() >= expiresAt) lockPage(true);
        };
        const timer = window.setTimeout(() => lockPage(true), expiresAt - Date.now());
        window.addEventListener('focus', checkExpiry);
        document.addEventListener('visibilitychange', checkExpiry);

        return () => {
            window.clearTimeout(timer);
            window.removeEventListener('focus', checkExpiry);
            document.removeEventListener('visibilitychange', checkExpiry);
        };
    }, [authorized, lockPage]);

    const detailValue = (row: Record<string, unknown> | null, field: string) => {
        const value = row?.[field];
        return value === null || value === undefined || value === '' ? '—' : String(value);
    };

    async function searchPo() {
        if (!authorized) return;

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

    async function submitPassword(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setAuthenticating(true);
        setAuthError('');

        try {
            const { data, error: passwordQueryError } = await supabase
                .from('metadata')
                .select('value')
                .eq('name', 'sizerun_password')
                .maybeSingle();

            if (passwordQueryError) throw new Error(passwordQueryError.message);
            if (typeof data?.value !== 'string') throw new Error('The Size Run password is not configured.');
            if (password !== data.value) {
                setAuthError('Incorrect password.');
                return;
            }

            window.localStorage.setItem(ACCESS_EXPIRY_KEY, String(Date.now() + ACCESS_DURATION_MS));
            setAuthorized(true);
            setPassword('');
        } catch (err) {
            setAuthError(err instanceof Error ? err.message : 'Failed to verify the password.');
        } finally {
            setAuthenticating(false);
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

            <Box sx={{ bgcolor: '#0c1218', color: '#f3f6f9', minHeight: '100vh' }}>
                <AppBar position="static" color="transparent" elevation={0} sx={{ borderBottom: '1px solid #273440' }}>
                    <Toolbar sx={{ gap: 1 }}>
                        <IconButton edge="start" color="inherit" onClick={() => router.push('/')}>
                            <ArrowBackIcon />
                        </IconButton>
                        <Typography variant="h6" fontWeight={700}>
                            Size Run
                        </Typography>
                    </Toolbar>
                </AppBar>

                <Container maxWidth="md" sx={{ py: 3 }}>
                    <Stack spacing={2}>
                        {checkingAccess ? (
                            <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
                                <CircularProgress size={28} />
                            </Box>
                        ) : !authorized ? (
                            <Dialog
                                open={!checkingAccess && !authorized}
                                onClose={() => undefined}
                                disableEscapeKeyDown
                                fullWidth
                                maxWidth="xs"
                                PaperProps={{ sx: { bgcolor: '#111820', color: '#f3f6f9', border: '1px solid #2d3b49', borderRadius: 2 } }}
                            >
                                <Box component="form" onSubmit={submitPassword}>
                                    <DialogTitle sx={{ fontWeight: 700 }}>Password required</DialogTitle>
                                    <DialogContent>
                                        <Stack spacing={2}>
                                            <Typography variant="body2" sx={{ color: '#94a3b2' }}>
                                                Enter the password to access Size Run. Access expires after 15 minutes.
                                            </Typography>
                                            <TextField
                                                autoFocus
                                                fullWidth
                                                type="password"
                                                autoComplete="current-password"
                                                label="Password"
                                                value={password}
                                                onChange={(event) => {
                                                    setPassword(event.target.value);
                                                    setAuthError('');
                                                }}
                                                disabled={authenticating}
                                                sx={{
                                                    '& .MuiInputLabel-root': { color: '#94a3b2' },
                                                    '& .MuiOutlinedInput-root': {
                                                        color: '#f3f6f9',
                                                        '& fieldset': { borderColor: '#344250' },
                                                        '&:hover fieldset': { borderColor: '#536575' },
                                                        '&.Mui-focused fieldset': { borderColor: '#64b5f6' }
                                                    }
                                                }}
                                            />
                                            {authError && <Alert severity="error">{authError}</Alert>}
                                        </Stack>
                                    </DialogContent>
                                    <DialogActions sx={{ px: 3, pb: 2 }}>
                                        <Button type="submit" variant="contained" disabled={authenticating || !password}>
                                            {authenticating ? <CircularProgress size={22} color="inherit" /> : 'Unlock Size Run'}
                                        </Button>
                                    </DialogActions>
                                </Box>
                            </Dialog>
                        ) : (
                            <>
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
                            sx={{
                                '& .MuiOutlinedInput-root': {
                                    color: '#f3f6f9',
                                    bgcolor: '#141d26',
                                    borderRadius: 2,
                                    '& fieldset': { borderColor: '#344250' },
                                    '&:hover fieldset': { borderColor: '#536575' },
                                    '&.Mui-focused fieldset': { borderColor: '#64b5f6' }
                                },
                                '& .MuiInputAdornment-root': { color: '#9aa9b6' },
                                '& input::placeholder': { color: '#94a3b2', opacity: 1 }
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
                                <Box sx={{ border: '1px solid #2d3b49', borderRadius: 2, overflow: 'hidden', bgcolor: '#111820', boxShadow: '0 12px 32px rgba(0,0,0,0.2)' }}>
                                    <Box sx={{ px: { xs: 2, sm: 3 }, py: 1.5, bgcolor: '#18232d', borderBottom: '1px solid #2d3b49', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1.5 }}>
                                        <Typography variant="subtitle1" fontWeight={700} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                                            {detailValue(firstRow, 'model_name')}
                                        </Typography>
                                        <Chip
                                            size="small"
                                            label={firstRow.cancel_status === true ? 'PO Cancelled' : 'PO Aktif'}
                                            sx={{
                                                flexShrink: 0,
                                                bgcolor: firstRow.cancel_status === true ? '#c62828' : '#1f9d61',
                                                color: '#fff',
                                                fontWeight: 700
                                            }}
                                        />
                                    </Box>
                                    <Box sx={{ px: { xs: 2, sm: 3 }, py: 2.25 }}>
                                        <Typography variant="h3" fontWeight={700} sx={{ color: '#f5f7fa', fontSize: { xs: '2.25rem', sm: '3rem' }, lineHeight: 1.1, overflowWrap: 'anywhere' }}>
                                            {detailValue(firstRow, 'fty_sap')}
                                        </Typography>
                                        <Typography variant="body1" sx={{ mt: 0.75, color: '#94a3b2', overflowWrap: 'anywhere' }}>
                                            GTN: {detailValue(firstRow, 'gtn')}
                                        </Typography>
                                    </Box>
                                </Box>

                                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.25 }}>
                                    <Stack spacing={1}>
                                        <Box sx={{ p: 1.75, minHeight: 78, bgcolor: '#18232d', border: '1px solid #344250', borderRadius: 1.5 }}>
                                            <Typography variant="caption" sx={{ color: '#94a3b2' }}>Destination</Typography>
                                            <Typography fontWeight={700} sx={{ color: '#f3f6f9', overflowWrap: 'anywhere' }}>{detailValue(firstRow, 'destination')}</Typography>
                                        </Box>
                                        <Box sx={{ p: 1.75, minHeight: 78, bgcolor: '#18232d', border: '1px solid #344250', borderRadius: 1.5 }}>
                                            <Typography variant="caption" sx={{ color: '#94a3b2' }}>Article</Typography>
                                            <Typography fontWeight={700} sx={{ color: '#f3f6f9', overflowWrap: 'anywhere' }}>{detailValue(firstRow, 'art')}</Typography>
                                        </Box>
                                    </Stack>
                                    <Box sx={{
                                        minHeight: 168,
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        border: '1px solid #344250',
                                        borderRadius: 1.5,
                                        bgcolor: '#18232d'
                                    }}>
                                        <Typography variant="overline" fontWeight={700} sx={{ color: '#94a3b2', letterSpacing: 1.1 }}>Total Quantity</Typography>
                                        <Typography variant="h2" fontWeight={700} lineHeight={1.1} sx={{ color: '#f5f7fa' }}>{detailQtyTotal.toLocaleString()}</Typography>
                                        <Typography variant="body2" fontWeight={600} sx={{ color: '#94a3b2' }}>prs</Typography>
                                    </Box>
                                </Box>

                                <Box>
                                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                                        <Typography variant="subtitle1" fontWeight={700}>Size Run</Typography>
                                        <Chip
                                            size="small"
                                            label={`${detailSizes.length} sizes`}
                                            sx={{ bgcolor: '#18232d', color: '#94a3b2', border: '1px solid #344250' }}
                                        />
                                    </Stack>
                                    <Box sx={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))',
                                        gap: 1
                                    }}>
                                        {detailSizes.map((size) => (
                                            <Box key={size.label} sx={{
                                                minWidth: 0,
                                                minHeight: 90,
                                                p: 1.5,
                                                border: '1px solid #344250',
                                                borderRadius: 1.5,
                                                bgcolor: '#18232d'
                                            }}>
                                                <Typography variant="body2" sx={{ color: '#94a3b2', whiteSpace: 'nowrap' }}>
                                                    UK <Box component="span" sx={{ color: '#f3f6f9', fontWeight: 700 }}>{size.label}</Box>
                                                </Typography>
                                                <Box sx={{ borderBottom: '1px solid #344250', my: 1 }} />
                                                <Typography variant="body2" fontWeight={700} sx={{ color: '#f3f6f9' }}>{size.qty} prs</Typography>
                                            </Box>
                                        ))}
                                    </Box>
                                </Box>

                                <Box sx={{ p: 1.75, bgcolor: '#18232d', border: '1px solid #344250', borderRadius: 1.5 }}>
                                    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' }, gap: 1.25 }}>
                                        {([
                                            ['Old GTN', detailValue(firstRow, 'old_gtn')],
                                            ['Old SAP', detailValue(firstRow, 'old_sap')],
                                            ['Line Aggregator', detailValue(firstRow, 'line_aggregator')],
                                            ['CRD', detailValue(firstRow, 'crd')]
                                        ] as [string, string][]).map(([label, value]) => (
                                            <Box key={label} sx={{ minWidth: 0 }}>
                                                <Typography variant="caption" sx={{ color: '#94a3b2' }}>{label}</Typography>
                                                <Typography variant="body2" fontWeight={600} sx={{ color: '#f3f6f9', overflowWrap: 'anywhere' }}>{value}</Typography>
                                            </Box>
                                        ))}
                                    </Box>
                                </Box>

                                <Box sx={{ p: 1.75, bgcolor: '#18232d', border: '1px solid #344250', borderRadius: 1.5 }}>
                                    <Typography variant="caption" sx={{ color: '#94a3b2' }}>Changes</Typography>
                                    <Typography variant="body2" fontWeight={600} sx={{ color: '#f3f6f9', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                                        {detailValue(firstRow, 'changes')}
                                    </Typography>
                                </Box>
                                    </Stack>
                                )}
                            </>
                        )}
                    </Stack>
                </Container>
            </Box>
        </>
    );
}
