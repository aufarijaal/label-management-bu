import * as React from 'react';
import AppLayout from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabaseClient';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import LinearProgress from '@mui/material/LinearProgress';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep';
import RefreshIcon from '@mui/icons-material/Refresh';
import TextField from '@mui/material/TextField';
import DialogActions from '@mui/material/DialogActions';

interface TableMetric {
    key: 'order_data' | 'ila_avery_note_items' | 'departments' | 'input_type';
    recordCount: number;
}

interface UsagePayload {
    databaseSizeMb: number;
    tables: TableMetric[];
    retrievedAt: string;
}

interface TableDefinition {
    key: TableMetric['key'];
    label: string;
    inspectOnly: boolean;
}

const TABLES: TableDefinition[] = [
    { key: 'order_data', label: 'Order Data', inspectOnly: true },
    { key: 'ila_avery_note_items', label: 'ILA Input History', inspectOnly: true },
    { key: 'departments', label: 'Departments Data', inspectOnly: false },
    { key: 'input_type', label: 'Input Types Data', inspectOnly: false }
];

function getStatus(usedMb: number): { label: string; color: 'success' | 'info' | 'warning' | 'error' } {
    if (usedMb >= 150) return { label: 'Limit Reached', color: 'error' };
    if (usedMb >= 135) return { label: 'Critical', color: 'error' };
    if (usedMb >= 120) return { label: 'Warning', color: 'warning' };
    if (usedMb >= 90) return { label: 'Notice', color: 'info' };
    return { label: 'Healthy', color: 'success' };
}

export default function DatabaseUsagePage() {
    const { session } = useAuth();
    const [usage, setUsage] = React.useState<UsagePayload | null>(null);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);
    const [refreshing, setRefreshing] = React.useState(false);
    const [freeUpTable, setFreeUpTable] = React.useState<TableDefinition | null>(null);
    const [dateFrom, setDateFrom] = React.useState('');
    const [dateTo, setDateTo] = React.useState('');
    const [previewRecords, setPreviewRecords] = React.useState<Record<string, unknown>[]>([]);
    const [previewCount, setPreviewCount] = React.useState<number | null>(null);
    const [previewLoading, setPreviewLoading] = React.useState(false);
    const [previewError, setPreviewError] = React.useState<string | null>(null);
    const [deleting, setDeleting] = React.useState(false);
    const [confirmOpen, setConfirmOpen] = React.useState(false);

    const fetchUsage = React.useCallback(async (background = false) => {
        if (!session?.access_token) return;
        if (background) setRefreshing(true); else setLoading(true);
        setError(null);

        try {
            const response = await fetch('/api/database-usage', {
                headers: { Authorization: `Bearer ${session.access_token}`, Accept: 'application/json' },
                cache: 'no-store'
            });
            const payload = await response.json();
            if (!response.ok) throw new Error(payload.error || 'Database usage unavailable');
            setUsage(payload);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Database usage unavailable');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [session?.access_token]);

    React.useEffect(() => {
        if (session?.access_token) void fetchUsage();
    }, [session?.access_token, fetchUsage]);

    const openFreeUp = (table: TableDefinition) => {
        setFreeUpTable(table);
        setDateFrom('');
        setDateTo('');
        setPreviewRecords([]);
        setPreviewCount(null);
        setPreviewError(null);
    };

    const previewRange = async () => {
        if (!freeUpTable || !dateFrom || !dateTo) {
            setPreviewError('Select both a start date and an end date.');
            return;
        }
        if (dateFrom > dateTo) {
            setPreviewError('Start date must be before or equal to the end date.');
            return;
        }

        setPreviewLoading(true);
        setPreviewError(null);
        setPreviewRecords([]);
        setPreviewCount(null);

        const dateColumn = freeUpTable.key === 'ila_avery_note_items' ? 'created_at' : 'release_date';
        const fromValue = freeUpTable.key === 'ila_avery_note_items'
            ? new Date(`${dateFrom}T00:00:00`).toISOString()
            : dateFrom;
        const toValue = freeUpTable.key === 'ila_avery_note_items'
            ? new Date(`${dateTo}T23:59:59.999`).toISOString()
            : dateTo;

        const fields = freeUpTable.key === 'ila_avery_note_items'
            ? 'id, seq, po_no, art, created_at, status'
            : 'id, fty_sap, gtn, crd, release_date, cancel_status';

        const countQuery = supabase
            .from(freeUpTable.key)
            .select('*', { count: 'exact', head: true })
            .gte(dateColumn, fromValue)
            .lte(dateColumn, toValue);

        const previewQuery = supabase
            .from(freeUpTable.key)
            .select(fields)
            .gte(dateColumn, fromValue)
            .lte(dateColumn, toValue)
            .order('id', { ascending: false })
            .limit(100);

        const [countResult, previewResult] = await Promise.all([countQuery, previewQuery]);
        if (countResult.error) setPreviewError(countResult.error.message);
        else if (previewResult.error) setPreviewError(previewResult.error.message);
        else {
            setPreviewCount(countResult.count ?? 0);
            setPreviewRecords((previewResult.data ?? []) as Record<string, unknown>[]);
        }
        setPreviewLoading(false);
    };

    const deleteRange = async () => {
        if (!freeUpTable || previewCount === null || previewCount === 0) return;

        setDeleting(true);
        setPreviewError(null);

        const dateColumn = freeUpTable.key === 'ila_avery_note_items' ? 'created_at' : 'release_date';
        const fromValue = freeUpTable.key === 'ila_avery_note_items'
            ? new Date(`${dateFrom}T00:00:00`).toISOString()
            : dateFrom;
        const toValue = freeUpTable.key === 'ila_avery_note_items'
            ? new Date(`${dateTo}T23:59:59.999`).toISOString()
            : dateTo;

        const { error: deleteError } = await supabase
            .from(freeUpTable.key)
            .delete()
            .gte(dateColumn, fromValue)
            .lte(dateColumn, toValue);

        setDeleting(false);
        setConfirmOpen(false);

        if (deleteError) {
            setPreviewError(deleteError.code === '23503'
                ? 'Cannot delete: these records are referenced by existing application data.'
                : deleteError.message);
            return;
        }

        setPreviewRecords([]);
        setPreviewCount(0);
        await fetchUsage(true);
    };

    const usedMb = usage ? usage.databaseSizeMb : 0;
    const remainingMb = Math.max(150 - usedMb, 0);
    const percentage = Math.min((usedMb / 150) * 100, 100);
    const status = getStatus(usedMb);

    const metricByKey = usage ? new Map(usage.tables.map((table) => [table.key, table])) : null;
    const sortedDefinitions = [...TABLES].sort((a, b) => {
        const aRows = metricByKey?.get(a.key)?.recordCount ?? 0;
        const bRows = metricByKey?.get(b.key)?.recordCount ?? 0;
        return bRows - aRows;
    });

    return (
        <AppLayout>
            <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1400, width: '100%', mx: 'auto' }}>
                <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={2} mb={3}>
                    <Box>
                        <Typography variant="h4" component="h1" fontWeight={700}>Database Usage</Typography>
                        <Typography variant="body1" color="text.secondary" mt={0.5}>
                            Monitor database consumption and manage database storage.
                        </Typography>
                    </Box>
                    <IconButton onClick={() => fetchUsage(true)} disabled={loading || refreshing} aria-label="Refresh usage">
                        {refreshing ? <CircularProgress size={20} /> : <RefreshIcon />}
                    </IconButton>
                </Stack>

                {error && <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert>}

                <Card variant="outlined" sx={{ mb: 3 }}>
                    <CardContent sx={{ p: { xs: 2, md: 3 } }}>
                        {loading ? (
                            <Stack spacing={2}><CircularProgress size={24} /><LinearProgress /></Stack>
                        ) : usage ? (
                            <>
                                <Stack direction={{ xs: 'column', md: 'row' }} spacing={3} alignItems={{ md: 'center' }}>
                                    <Box sx={{ minWidth: { md: 220 } }}>
                                        <Typography variant="body2" color="text.secondary">Current database usage</Typography>
                                        <Typography variant="h3" fontWeight={700}>{usedMb.toFixed(1)} <Typography component="span" variant="h6">MB</Typography></Typography>
                                    </Box>
                                    <Box sx={{ flex: 1 }}>
                                        <Stack direction="row" justifyContent="space-between" mb={1}>
                                            <Chip label={status.label} color={status.color} size="small" />
                                            <Typography variant="body2" fontWeight={600}>{percentage.toFixed(1)}% of 150 MB</Typography>
                                        </Stack>
                                        <LinearProgress
                                            variant="determinate"
                                            value={percentage}
                                            color={status.color}
                                            sx={{ height: 10, borderRadius: 999, bgcolor: 'action.hover' }}
                                        />
                                        <Stack direction="row" justifyContent="space-between" mt={1}>
                                            <Typography variant="caption" color="text.secondary">Remaining: {remainingMb.toFixed(1)} MB</Typography>
                                            <Typography variant="caption" color="text.secondary">
                                                Retrieved {new Date(usage.retrievedAt).toLocaleString()}
                                            </Typography>
                                        </Stack>
                                    </Box>
                                </Stack>
                            </>
                        ) : (
                            <Typography color="text.secondary">Database usage is currently unavailable.</Typography>
                        )}
                    </CardContent>
                </Card>

                <Typography variant="h6" fontWeight={700} mb={1.5}>Table Record Breakdown</Typography>
                <Card variant="outlined" sx={{ mb: 3 }}>
                    <Table sx={{ '& th, & td': { px: { xs: 1.5, md: 2 } } }}>
                        <TableHead>
                            <TableRow>
                                <TableCell>Table</TableCell>
                                <TableCell align="right">Value</TableCell>
                                <TableCell align="right">Action</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {sortedDefinitions.map((table) => {
                                const metric = metricByKey?.get(table.key);
                                const maxRows = Math.max(...(usage?.tables.map((item) => item.recordCount) ?? [1]), 1);
                                const rowCount = metric?.recordCount ?? 0;
                                const canFreeUp = table.key === 'order_data' || table.key === 'ila_avery_note_items';
                                return (
                                    <TableRow key={table.key}>
                                        <TableCell><Typography fontWeight={600}>{table.label}</Typography></TableCell>
                                        <TableCell align="right"><Typography fontWeight={700}>{metric ? rowCount.toLocaleString() : '—'}</Typography></TableCell>
                                        <TableCell align="right">
                                            {canFreeUp ? (
                                                <Button
                                                    size="small"
                                                    variant="outlined"
                                                    startIcon={<DeleteSweepIcon />}
                                                    onClick={() => openFreeUp(table)}
                                                >
                                                    Free Up Space
                                                </Button>
                                            ) : '—'}
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </Card>

                <Dialog open={Boolean(freeUpTable)} onClose={() => !deleting && setFreeUpTable(null)} fullWidth maxWidth="md">
                    <DialogTitle>Free Up Space in {freeUpTable?.label}</DialogTitle>
                    <DialogContent dividers>
                        <Alert severity="info" sx={{ mb: 2 }}>
                            This tool helps you delete old or unnecessary records to free up database space. Use with caution.
                        </Alert>
                        <Stack spacing={2}>
                            <TextField
                                label="Start date"
                                type="date"
                                value={dateFrom}
                                onChange={(e) => setDateFrom(e.target.value)}
                                InputLabelProps={{ shrink: true }}
                                fullWidth
                            />
                            <TextField
                                label="End date"
                                type="date"
                                value={dateTo}
                                onChange={(e) => setDateTo(e.target.value)}
                                InputLabelProps={{ shrink: true }}
                                fullWidth
                            />
                        </Stack>
                        {previewError && <Alert severity="error" sx={{ mt: 2 }}>{previewError}</Alert>}
                        <Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ mt: 2 }}>
                            <Button onClick={() => setFreeUpTable(null)} disabled={deleting}>Cancel</Button>
                            <Button
                                variant="contained"
                                color="primary"
                                onClick={previewRange}
                                disabled={previewLoading || deleting}
                            >
                                {previewLoading ? <CircularProgress size={20} /> : 'Preview records'}
                            </Button>
                        </Stack>
                        {previewCount !== null && (
                            <Typography variant="caption" color="text.secondary" sx={{ mt: 1 }}>
                                Previewing {previewCount} record{previewCount !== 1 ? 's' : ''} found between the selected dates.
                            </Typography>
                        )}
                    </DialogContent>
                    <Divider />
                    <DialogContent sx={{ pt: 0 }}>
                        <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                            Previewed Records
                        </Typography>
                        {previewRecords.length === 0 ? (
                            <Typography color="text.secondary" py={2}>No records found for the selected date range.</Typography>
                        ) : (
                            <Box sx={{ overflowX: 'auto' }}>
                                <Table size="small">
                                    <TableHead>
                                        <TableRow>
                                            {Object.keys(previewRecords[0]).map((key) => <TableCell key={key}>{key}</TableCell>)}
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {previewRecords.map((record, index) => (
                                            <TableRow key={String(record.id ?? index)}>
                                                {Object.keys(previewRecords[0]).map((key) => (
                                                    <TableCell key={key} sx={{ whiteSpace: 'nowrap', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                        {record[key] === null || record[key] === undefined ? '—' : typeof record[key] === 'boolean' ? (record[key] ? 'Yes' : 'No') : String(record[key])}
                                                    </TableCell>
                                                ))}
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </Box>
                        )}
                    </DialogContent>
                    <Divider />
                    <DialogActions>
                        <Button onClick={() => setFreeUpTable(null)} disabled={deleting}>Close</Button>
                        <Button
                            variant="contained"
                            color="error"
                            onClick={() => setConfirmOpen(true)}
                            disabled={deleting || previewCount === null || previewCount === 0}
                        >
                            {deleting ? 'Deleting…' : 'Delete previewed records'}
                        </Button>
                    </DialogActions>
                </Dialog>

                <Dialog open={confirmOpen} onClose={() => !deleting && setConfirmOpen(false)}>
                    <DialogTitle>Confirm date-range deletion</DialogTitle>
                    <DialogContent>
                        <Typography>
                            Permanently delete <strong>{previewCount ?? 0}</strong> record(s) from <strong>{freeUpTable?.label}</strong> between <strong>{dateFrom}</strong> and <strong>{dateTo}</strong>?
                        </Typography>
                        <Alert severity="warning" sx={{ mt: 2 }}>
                            This action cannot be undone. Records referenced by important application data may be protected by database constraints.
                        </Alert>
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={() => setConfirmOpen(false)} disabled={deleting}>Cancel</Button>
                        <Button variant="contained" color="error" onClick={deleteRange} disabled={deleting}>
                            {deleting ? 'Deleting…' : 'Confirm delete'}
                        </Button>
                    </DialogActions>
                </Dialog>
            </Box>
        </AppLayout>
    );
}
