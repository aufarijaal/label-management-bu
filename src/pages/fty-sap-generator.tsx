import * as React from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Container from '@mui/material/Container';
import Paper from '@mui/material/Paper';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import {
    detectFtySapMonths,
    FtySapGeneratorResult,
    sortFtySapDateList
} from '../lib/ftySapGenerator';
import { generateFtySapIds } from '../lib/ftySapGenerator';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import TableSortLabel from '@mui/material/TableSortLabel';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import SortIcon from '@mui/icons-material/Sort';

const LAST_SEQUENCES_STORAGE_KEY = 'fty-sap-generator-last-sequences';

function readLastSequences(): Record<string, number> {
    if (typeof window === 'undefined') return {};
    try {
        const stored = JSON.parse(window.localStorage.getItem(LAST_SEQUENCES_STORAGE_KEY) ?? '{}');
        if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return {};

        return Object.fromEntries(
            Object.entries(stored).filter(([, value]) =>
                typeof value === 'number' && Number.isInteger(value) && value >= 0
            )
        ) as Record<string, number>;
    } catch {
        return {};
    }
}

function getStartingSequences(monthKeys: string[]): Record<string, string> {
    const lastSequences = readLastSequences();
    return Object.fromEntries(monthKeys.map((key) => {
        const lastSequence = lastSequences[key];
        return [key, lastSequence === undefined ? '1' : String(lastSequence + 1)];
    }));
}

function storeLastSequences(result: FtySapGeneratorResult): Record<string, string> {
    const lastSequences = readLastSequences();

    result.rows.forEach((row) => {
        const [month, , year] = row.date.split('/').map(Number);
        const key = `${year}-${String(month).padStart(2, '0')}`;
        lastSequences[key] = Math.max(lastSequences[key] ?? -1, row.sequence);
    });

    if (typeof window !== 'undefined') {
        try {
            window.localStorage.setItem(LAST_SEQUENCES_STORAGE_KEY, JSON.stringify(lastSequences));
        } catch {
            // Storage may be unavailable (private mode or blocked browser storage).
        }
    }

    return Object.fromEntries(result.months.map((month) => [month.key, String((lastSequences[month.key] ?? -1) + 1)]));
}

export default function FtySapGeneratorPage() {
    const router = useRouter();
    const [dateList, setDateList] = React.useState('');
    const [startingSequences, setStartingSequences] = React.useState<Record<string, string>>({});
    const [detected, setDetected] = React.useState<ReturnType<typeof detectFtySapMonths>>({ months: [], invalidEntries: [] });
    const [result, setResult] = React.useState<FtySapGeneratorResult | null>(null);
    const [error, setError] = React.useState<string | null>(null);
    const [feedback, setFeedback] = React.useState<{ severity: 'success' | 'error'; message: string } | null>(null);
    const [dateListExpanded, setDateListExpanded] = React.useState(true);
    const [resultSort, setResultSort] = React.useState<{ key: 'date' | 'sapId' | 'sequence'; direction: 'asc' | 'desc' }>({ key: 'date', direction: 'asc' });
    const [expanded, setExpanded] = React.useState(false);

    const handleDateListChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
        const value = event.target.value;
        setDateList(value);
        setResult(null);
        setError(null);

        const nextDetected = detectFtySapMonths(value);
        setDetected(nextDetected);
        const persistedStarts = getStartingSequences(nextDetected.months.map((month) => month.key));
        setStartingSequences((previous) => {
            const next: Record<string, string> = {};
            nextDetected.months.forEach((month) => {
                next[month.key] = previous[month.key] ?? persistedStarts[month.key] ?? '1';
            });
            return next;
        });
    };

    const handleGenerate = () => {
        setError(null);
        try {
            const numericStarts: Record<string, number> = {};
            detected.months.forEach((month) => {
                const raw = startingSequences[month.key] ?? '1';
                const value = Number(raw);
                if (!raw.trim() || !Number.isInteger(value) || value < 0) {
                    throw new Error(`Starting sequence for ${month.label} must be a whole number of 0 or more.`);
                }
                numericStarts[month.key] = value;
            });

            const nextResult = generateFtySapIds({ dateList, startingSequences: numericStarts });
            setResult(nextResult);
            setStartingSequences(storeLastSequences(nextResult));
        } catch (err) {
            setResult(null);
            setError(err instanceof Error ? err.message : 'Failed to generate FTY SAP IDs.');
        }
    };

    const handleReset = () => {
        setDateList('');
        setStartingSequences({});
        setDetected({ months: [], invalidEntries: [] });
        setResult(null);
        setError(null);
    };

    const triggerDownload = (content: string, filename: string, mimeType: string) => {
        const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        URL.revokeObjectURL(url);
    };

    const handleCopy = async () => {
        if (!result) return;
        try {
            await navigator.clipboard.writeText(sortedRows.map((row) => row.sapId).join('\n'));
            setFeedback({ severity: 'success', message: 'FTY SAP IDs copied to clipboard.' });
        } catch {
            setFeedback({ severity: 'error', message: 'Copy failed. Check browser clipboard permissions.' });
        }
    };

    const handleDownloadTxt = () => {
        if (!result) return;
        triggerDownload(sortedRows.map((row) => row.sapId).join('\n'), 'fty-sap-ids.txt', 'text/plain');
        setFeedback({ severity: 'success', message: 'Text file downloaded.' });
    };

    const handleDownloadCsv = () => {
        if (!result) return;
        const csv = ['Date,FTY SAP#', ...sortedRows.map((row) => `${row.date},${row.sapId}`)].join('\n');
        triggerDownload(csv, 'fty-sap-ids.csv', 'text/csv');
        setFeedback({ severity: 'success', message: 'CSV file downloaded.' });
    };

    const handleDateSort = (direction: 'asc' | 'desc') => {
        const sorted = sortFtySapDateList(dateList, direction);
        setDateList(sorted);
        setResult(null);
        setError(null);

        const nextDetected = detectFtySapMonths(sorted);
        setDetected(nextDetected);
        const persistedStarts = getStartingSequences(nextDetected.months.map((month) => month.key));
        setStartingSequences((previous) => {
            const next: Record<string, string> = {};
            nextDetected.months.forEach((month) => {
                next[month.key] = previous[month.key] ?? persistedStarts[month.key] ?? '1';
            });
            return next;
        });
    };

    const handleResultSort = (key: 'date' | 'sapId' | 'sequence') => {
        setResultSort((previous) => ({
            key,
            direction: previous.key === key && previous.direction === 'asc' ? 'desc' : 'asc'
        }));
    };

    const sortedRows = React.useMemo(() => {
        if (!result) return [];

        return [...result.rows].sort((a, b) => {
            let comparison = 0;
            if (resultSort.key === 'date') {
                const [aMonth, aDay, aYear] = a.date.split('/').map(Number);
                const [bMonth, bDay, bYear] = b.date.split('/').map(Number);
                comparison = (aYear * 372 + aMonth * 31 + aDay) - (bYear * 372 + bMonth * 31 + bDay);
            } else if (resultSort.key === 'sapId') {
                comparison = a.sapId.localeCompare(b.sapId, undefined, { numeric: true });
            } else {
                comparison = a.sequence - b.sequence;
            }

            return resultSort.direction === 'asc' ? comparison : -comparison;
        });
    }, [result, resultSort]);

    return (
        <>
            <Head>
                <title>FTY SAP Generator</title>
                <meta name="viewport" content="width=device-width, initial-scale=1" />
            </Head>

            <Box sx={{ bgcolor: '#121212', color: '#fff', minHeight: '100vh', py: { xs: 4, md: 6 } }}>
                <Container maxWidth="lg">
                    <Stack spacing={3}>
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
                            <Box>
                                <Typography component="h1" variant="h4" fontWeight={700}>FTY SAP Generator</Typography>
                                <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.72)', mt: 0.5 }}>
                                    Generate sequential IDs from a list of dates.
                                </Typography>
                            </Box>
                            <Button variant="outlined" startIcon={<ArrowBackIcon />} onClick={() => router.push('/')} sx={{ textTransform: 'none', borderColor: 'rgba(255,255,255,0.4)', color: '#fff' }}>
                                Back to Home
                            </Button>
                        </Box>

                        <Paper elevation={0} sx={{ p: { xs: 2.5, md: 3 }, border: '1px solid rgba(255,255,255,0.15)', bgcolor: 'rgba(255,255,255,0.04)', borderRadius: 2 }}>
                            <Stack spacing={3}>
                                {error && <Alert severity="error">{error}</Alert>}

                                <Accordion
                                    expanded={dateListExpanded}
                                    onChange={(_, expanded) => setDateListExpanded(expanded)}
                                    disableGutters
                                    elevation={0}
                                    sx={{ bgcolor: 'rgba(255,255,255,0.03)', color: '#fff', border: '1px solid rgba(255,255,255,0.15)', '&:before': { display: 'none' }, borderRadius: '8px !important' }}
                                >
                                    <AccordionSummary expandIcon={<ExpandMoreIcon sx={{ color: '#fff' }} />} sx={{ minHeight: 56 }}>
                                        <Stack direction="row" spacing={1} alignItems="center">
                                            <Typography fontWeight={700}>Date List</Typography>
                                            {detected.months.length > 0 && <Chip size="small" label={`${detected.months.length} month${detected.months.length === 1 ? '' : 's'}`} sx={{ bgcolor: 'rgba(255,255,255,0.12)', color: '#fff' }} />}
                                        </Stack>
                                    </AccordionSummary>
                                    <AccordionDetails>
                                        <Stack spacing={1.5}>
                                            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                                                <SortIcon fontSize="small" sx={{ color: 'rgba(255,255,255,0.65)' }} />
                                                <Button size="small" variant="outlined" onClick={() => handleDateSort('asc')} disabled={!dateList.trim()} sx={{ textTransform: 'none', borderColor: 'rgba(255,255,255,0.25)', color: '#fff' }}>
                                                    Sort Date Ascending
                                                </Button>
                                                <Button size="small" variant="outlined" onClick={() => handleDateSort('desc')} disabled={!dateList.trim()} sx={{ textTransform: 'none', borderColor: 'rgba(255,255,255,0.25)', color: '#fff' }}>
                                                    Sort Date Descending
                                                </Button>
                                            </Stack>
                                            <Box>
                                                <textarea
                                                    value={dateList}
                                                    onChange={handleDateListChange}
                                                    placeholder={'11/15/2026\n11/16/2026\n12/01/2026'}
                                                    aria-label="Date List"
                                                    style={{
                                                        width: '100%',
                                                        height: 220,
                                                        maxHeight: 220,
                                                        boxSizing: 'border-box',
                                                        resize: 'vertical',
                                                        overflowY: 'auto',
                                                        border: '1px solid rgba(255,255,255,0.25)',
                                                        borderRadius: 4,
                                                        padding: 12,
                                                        background: 'rgba(0,0,0,0.25)',
                                                        color: '#fff',
                                                        fontFamily: 'monospace',
                                                        fontSize: 14,
                                                        lineHeight: 1.5,
                                                        outline: 'none'
                                                    }}
                                                />
                                                <Typography variant="caption" sx={{ display: 'block', mt: 0.75, color: 'rgba(255,255,255,0.55)' }}>
                                                    Enter one date per line in MM/DD/YYYY format. Comma and tab-separated dates are also accepted.
                                                </Typography>
                                            </Box>
                                        </Stack>
                                    </AccordionDetails>
                                </Accordion>

                                {detected.months.length > 0 && (
                                    <Box>
                                        <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>Starting Sequence by Month</Typography>
                                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} useFlexGap flexWrap="wrap">
                                            {detected.months.map((month) => (
                                                <TextField
                                                    key={month.key}
                                                    label={month.label}
                                                    type="number"
                                                    value={startingSequences[month.key] ?? '1'}
                                                    onChange={(event) => setStartingSequences((previous) => ({ ...previous, [month.key]: event.target.value }))}
                                                    inputProps={{ min: 0, max: 9999 }}
                                                    sx={{ width: { xs: '100%', sm: 220 }, '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.25)' }, '& .MuiInputBase-root': { color: '#fff' }, '& .MuiInputLabel-root': { color: 'rgba(255,255,255,0.75)' } }}
                                                />
                                            ))}
                                        </Stack>
                                    </Box>
                                )}

                                {detected.invalidEntries.length > 0 && (
                                    <Alert severity="warning">Invalid date entries ignored: {detected.invalidEntries.join(', ')}</Alert>
                                )}

                                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                                    <Button variant="contained" onClick={handleGenerate} disabled={detected.months.length === 0} sx={{ textTransform: 'none' }}>
                                        Generate IDs
                                    </Button>
                                    <Button variant="outlined" onClick={handleReset} sx={{ textTransform: 'none', borderColor: 'rgba(255,255,255,0.4)', color: '#fff' }}>
                                        Reset
                                    </Button>
                                </Stack>

                                {result && (
                                    <Stack spacing={2}>
                                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                            <Chip label={`${result.rows.length.toLocaleString()} IDs generated`} sx={{ bgcolor: 'rgba(255,255,255,0.12)', color: '#fff' }} />
                                            <Chip label={`${result.months.length} month${result.months.length === 1 ? '' : 's'} detected`} sx={{ bgcolor: 'rgba(255,255,255,0.12)', color: '#fff' }} />
                                        </Stack>

                                        <Accordion expanded={expanded} onChange={() => setExpanded((prev) => !prev)} sx={{ bgcolor: 'rgba(255,255,255,0.04)', borderRadius: 2, border: '1px solid rgba(255,255,255,0.15)' }}>
                                            <AccordionSummary expandIcon={<ExpandMoreIcon sx={{ color: 'rgba(255,255,255,0.7)' }} />} sx={{ bgcolor: '#252525', color: '#fff' }}>
                                                <Typography variant="subtitle1" fontWeight={700}>Generated IDs</Typography>
                                            </AccordionSummary>
                                            <AccordionDetails sx={{ p: 0 }}>
                                                <TableContainer component={Paper} elevation={0} sx={{ maxHeight: 430, border: '1px solid rgba(255,255,255,0.15)', bgcolor: 'rgba(0,0,0,0.25)' }}>
                                                    <Table stickyHeader size="small">
                                                        <TableHead>
                                                            <TableRow>
                                                                <TableCell sortDirection={resultSort.key === 'date' ? resultSort.direction : false} sx={{ bgcolor: '#252525', color: '#fff', fontWeight: 700 }}>
                                                                    <TableSortLabel active={resultSort.key === 'date'} direction={resultSort.direction} onClick={() => handleResultSort('date')} sx={{ color: '#fff', '&.Mui-active': { color: '#fff' }, '& .MuiTableSortLabel-icon': { color: '#fff !important' } }}>
                                                                        Date
                                                                    </TableSortLabel>
                                                                </TableCell>
                                                                <TableCell sortDirection={resultSort.key === 'sapId' ? resultSort.direction : false} sx={{ bgcolor: '#252525', color: '#fff', fontWeight: 700 }}>
                                                                    <TableSortLabel active={resultSort.key === 'sapId'} direction={resultSort.direction} onClick={() => handleResultSort('sapId')} sx={{ color: '#fff', '&.Mui-active': { color: '#fff' }, '& .MuiTableSortLabel-icon': { color: '#fff !important' } }}>
                                                                        FTY SAP#
                                                                    </TableSortLabel>
                                                                </TableCell>
                                                                <TableCell align="right" sortDirection={resultSort.key === 'sequence' ? resultSort.direction : false} sx={{ bgcolor: '#252525', color: '#fff', fontWeight: 700 }}>
                                                                    <TableSortLabel active={resultSort.key === 'sequence'} direction={resultSort.direction} onClick={() => handleResultSort('sequence')} sx={{ color: '#fff', '&.Mui-active': { color: '#fff' }, '& .MuiTableSortLabel-icon': { color: '#fff !important' } }}>
                                                                        Sequence
                                                                    </TableSortLabel>
                                                                </TableCell>
                                                            </TableRow>
                                                        </TableHead>
                                                        <TableBody>
                                                            {sortedRows.map((row, index) => (
                                                                <TableRow key={`${row.sapId}-${index}`}>
                                                                    <TableCell sx={{ color: '#fff', borderColor: 'rgba(255,255,255,0.10)' }}>{row.date}</TableCell>
                                                                    <TableCell sx={{ color: '#fff', borderColor: 'rgba(255,255,255,0.10)', fontFamily: 'monospace', fontWeight: 700 }}>{row.sapId}</TableCell>
                                                                    <TableCell align="right" sx={{ color: '#fff', borderColor: 'rgba(255,255,255,0.10)' }}>{row.sequence}</TableCell>
                                                                </TableRow>
                                                            ))}
                                                        </TableBody>
                                                    </Table>
                                                </TableContainer>

                                                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ p: 2 }}>
                                                    <Button variant="contained" onClick={handleCopy} sx={{ textTransform: 'none' }}>Copy All IDs</Button>
                                                    <Button variant="outlined" onClick={handleDownloadTxt} sx={{ textTransform: 'none', borderColor: 'rgba(255,255,255,0.4)', color: '#fff' }}>Download TXT</Button>
                                                    <Button variant="outlined" onClick={handleDownloadCsv} sx={{ textTransform: 'none', borderColor: 'rgba(255,255,255,0.4)', color: '#fff' }}>Download CSV</Button>
                                                </Stack>
                                            </AccordionDetails>
                                        </Accordion>
                                    </Stack>
                                )}
                            </Stack>
                        </Paper>
                    </Stack>
                </Container>

                <Snackbar open={Boolean(feedback)} autoHideDuration={2500} onClose={() => setFeedback(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
                    {feedback ? <Alert onClose={() => setFeedback(null)} severity={feedback.severity} variant="filled" sx={{ width: '100%' }}>{feedback.message}</Alert> : null}
                </Snackbar>
            </Box>
        </>
    );
}
