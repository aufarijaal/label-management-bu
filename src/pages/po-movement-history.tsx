import * as React from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CircularProgress from '@mui/material/CircularProgress';
import Container from '@mui/material/Container';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select, { type SelectChangeEvent } from '@mui/material/Select';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import Grid from '@mui/material/Grid';
import Alert from '@mui/material/Alert';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';

import ClearIcon from '@mui/icons-material/Clear';
import LoginIcon from '@mui/icons-material/Login';
import LogoutIcon from '@mui/icons-material/Logout';
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import TaskAltIcon from '@mui/icons-material/TaskAlt';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import ListAltIcon from '@mui/icons-material/ListAlt';
import PendingActionsIcon from '@mui/icons-material/PendingActions';
import TableChartIcon from '@mui/icons-material/TableChart';
import BarChartIcon from '@mui/icons-material/BarChart';

import ExcelJS from 'exceljs';
import { HotTable, type HotTableRef } from '@handsontable/react-wrapper';
import { registerAllModules } from 'handsontable/registry';
import type Handsontable from 'handsontable';
import 'handsontable/styles/handsontable.min.css';
import 'handsontable/styles/ht-theme-main.min.css';
import { registerTheme } from 'handsontable/themes';

import { supabase } from '../lib/supabaseClient';
import { parseMovementOperatorInfo } from '../lib/poMovementOperator';
import { useColorMode } from '../context/ColorModeContext';
import AppLayout from '../components/AppLayout';
import type { OrderData } from '../types';

// Registers sorting, filters, dropdown menu, etc.
registerAllModules();

import tokens_main from 'handsontable/themes/static/variables/tokens/main';
import colors_material from 'handsontable/themes/static/variables/colors/material';
import icons_main from 'handsontable/themes/static/variables/icons/main';

const HT_ACCENT_GREEN = '#188038';

const MUIThemeForHTTableDark = registerTheme('custom-theme-dark', {
  tokens: tokens_main,
  colors: colors_material,
  icons: icons_main,
  density: 'compact',
  colorScheme: 'dark',
}).params({
  colors: {
    primary: {
      '100': '#e3f2fdff',
      '200': '#bbdefbff',
      '300': '#90caf9ff',
      '400': '#42a5f5ff',
      '500': '#1976d2ff',
      '600': '#1565c0ff'
    },
    palette: {
      '50': '#f5f5f5ff',
      '100': '#eeeeee',
      '200': '#e0e0e0ff',
      '300': '#bdbdbdff',
      '400': '#9e9e9eff',
      '500': '#757575ff',
      '600': '#616161ff',
      '700': '#424242ff',
      '800': '#303030ff',
      '900': '#212121ff',
      '950': '#121212ff'
    },
    white: '#ffffffff',
    black: '#000000ff'
  },
  tokens: {
    fontFamily: 'Google Sans',
    fontSize: '14px',
    fontWeight: '400',
    backgroundColor: '#121212ff',
    backgroundSecondaryColor: '#121212ff',
    foregroundColor: '#ffffffff',
    foregroundSecondaryColor: '#ffffffcc',
    borderColor: '#ffffff1f',
        accentColor: HT_ACCENT_GREEN,
    shadowColor: '#00000080',
    headerBackgroundColor: '#121212ff',
    headerForegroundColor: '#ffffffde',
    headerFontWeight: '500',
    headerHighlightedBackgroundColor: '#2c2c2cff',
        headerHighlightedForegroundColor: HT_ACCENT_GREEN,
    cellHorizontalBorderColor: '#ffffff1f',
    cellVerticalBorderColor: '#ffffff1f',
        cellSelectionBorderColor: HT_ACCENT_GREEN,
        cellSelectionBackgroundColor: '#18803833',
    }
});

const MUIThemeForHTTableLight = registerTheme('custom-theme-light', {
    tokens: tokens_main,
    colors: colors_material,
    icons: icons_main,
    density: 'compact',
    colorScheme: 'light',
}).params({
    colors: {
        primary: {
            '100': '#e8f5e9',
            '200': '#c8e6c9',
            '300': '#a5d6a7',
            '400': '#81c784',
            '500': HT_ACCENT_GREEN,
            '600': '#0d652d'
        },
        palette: {
            '50': '#fafafa',
            '100': '#f5f5f5',
            '200': '#eeeeee',
            '300': '#e0e0e0',
            '400': '#bdbdbd',
            '500': '#9e9e9e',
            '600': '#757575',
            '700': '#616161',
            '800': '#424242',
            '900': '#212121',
            '950': '#111111'
        },
        white: '#ffffffff',
        black: '#000000ff'
    },
    tokens: {
        fontFamily: 'Google Sans',
        fontSize: '14px',
        fontWeight: '400',
        backgroundColor: '#ffffffff',
        backgroundSecondaryColor: '#f8faf8ff',
        foregroundColor: '#1f1f1f',
        foregroundSecondaryColor: '#202124',
        borderColor: '#dadce0',
        accentColor: HT_ACCENT_GREEN,
        shadowColor: '#0000001f',
        headerBackgroundColor: '#f1f8f4',
        headerForegroundColor: '#1f1f1f',
        headerFontWeight: '500',
        headerHighlightedBackgroundColor: '#d9efe0',
        headerHighlightedForegroundColor: HT_ACCENT_GREEN,
        cellHorizontalBorderColor: '#e5e7eb',
        cellVerticalBorderColor: '#e5e7eb',
        cellSelectionBorderColor: HT_ACCENT_GREEN,
        cellSelectionBackgroundColor: '#18803826',
  }
});

const TABLE_NAME = 'order_data';

const QUANTITY_FIELDS = [
    'size_1', 'size_1t', 'size_2', 'size_2t', 'size_3', 'size_3t', 'size_4', 'size_4t', 'size_5', 'size_5t', 'size_6', 'size_6t',
    'size_7', 'size_7t', 'size_8', 'size_8t', 'size_9', 'size_9t', 'size_10', 'size_10t', 'size_11', 'size_11t', 'size_12', 'size_12t',
    'size_13', 'size_13t'
] as const;

type MovementRow = Pick<
    OrderData,
    | 'id'
    | 'fty_sap'
    | 'gtn'
    | 'model_name'
    | 'art'
    | 'destination'
    | 'out_at'
    | 'out_by'
    | (typeof QUANTITY_FIELDS)[number]
>;

type DatePreset = 'today' | 'yesterday' | 'week' | 'month' | 'all';

function getLocalDateString(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function getDatePresetRange(preset: Exclude<DatePreset, 'all'>): { from: string; to: string } {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (preset === 'today') {
        const value = getLocalDateString(today);
        return { from: value, to: value };
    }

    if (preset === 'yesterday') {
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        const value = getLocalDateString(yesterday);
        return { from: value, to: value };
    }

    if (preset === 'week') {
        const from = new Date(today);
        const day = from.getDay();
        const daysSinceMonday = day === 0 ? 6 : day - 1;
        from.setDate(from.getDate() - daysSinceMonday);
        return { from: getLocalDateString(from), to: getLocalDateString(today) };
    }

    const from = new Date(today.getFullYear(), today.getMonth(), 1);
    return { from: getLocalDateString(from), to: getLocalDateString(today) };
}

type StatusFilter = 'all';

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
    { value: 'all', label: 'All' },
];

function formatDate(value: string | null): string {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return value;
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function toIsoDateOnly(value: string): string | null {
    if (!value) return null;
    return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

type OutboundMonthlyProgressRow = {
    crd_month: string;
    total_pos: number;
    outbound_pos: number;
    pending_pos: number;
    outbound_percentage: number;
};

type ViewMode = 'table' | 'chart';

function getCrdMonthParts(value: string): { year: number; month: number; label: string } {
    const isoMatch = /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))/.exec(value);
    const textMatch = /^([A-Za-z]+)\s+(\d{4})$/.exec(value);
    let year = isoMatch ? Number(isoMatch[1]) : textMatch ? Number(textMatch[2]) : 0;
    let month = isoMatch ? Number(isoMatch[2]) : 0;

    if (textMatch && month === 0) {
        const parsed = new Date(`${textMatch[1]} 1, ${textMatch[2]}`);
        if (!Number.isNaN(parsed.getTime())) month = parsed.getMonth() + 1;
    }

    if (!year || !month) {
        const parsed = new Date(value);
        if (!Number.isNaN(parsed.getTime())) {
            year = parsed.getUTCFullYear();
            month = parsed.getUTCMonth() + 1;
        }
    }

    const date = new Date(year || 1970, (month || 1) - 1, 1);
    return {
        year: year || 1970,
        month: month || 1,
        label: year && month
            ? date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
            : value,
    };
}

export default function PoMovementHistoryPage() {
    const router = useRouter();
    const { mode } = useColorMode();

    const [rows, setRows] = React.useState<MovementRow[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);
    const [viewMode, setViewMode] = React.useState<ViewMode>('table');
    const [monthlyProgress, setMonthlyProgress] = React.useState<OutboundMonthlyProgressRow[]>([]);
    const [monthlyLoading, setMonthlyLoading] = React.useState(true);
    const [monthlyError, setMonthlyError] = React.useState<string | null>(null);

    const [searchInput, setSearchInput] = React.useState('');
    const [search, setSearch] = React.useState('');
    const [datePreset, setDatePreset] = React.useState<DatePreset>('today');
    const initialToday = getLocalDateString(new Date());
    const [dateFrom, setDateFrom] = React.useState(initialToday);
    const [dateTo, setDateTo] = React.useState(initialToday);

    const lastFetchKeyRef = React.useRef<string | null>(null);

    // Multi PO Search dialog
    const [multiPoSearchOpen, setMultiPoSearchOpen] = React.useState(false);
    const [multiPoSearchInput, setMultiPoSearchInput] = React.useState('');
    const [multiPoSearchResults, setMultiPoSearchResults] = React.useState<MovementRow[]>([]);
    const [multiPoSearchLoading, setMultiPoSearchLoading] = React.useState(false);
    const [multiPoSearchError, setMultiPoSearchError] = React.useState<string | null>(null);

    const [multiPoOpen, setMultiPoOpen] = React.useState(false);
    const [multiPoText, setMultiPoText] = React.useState('');
    const [multiPoList, setMultiPoList] = React.useState<string[]>([]);
    const [multiPoNotFound, setMultiPoNotFound] = React.useState<string[]>([]);

    // Debounce the search box so we don't fire a query per keystroke.
    React.useEffect(() => {
        const t = setTimeout(() => setSearch(searchInput.trim()), 400);
        return () => clearTimeout(t);
    }, [searchInput]);

    const fetchRows = React.useCallback(async (force = false) => {
        setLoading(true);
        setError(null);

        const normalizedFrom = toIsoDateOnly(dateFrom);
        const normalizedTo = toIsoDateOnly(dateTo);
        const effectiveFrom =
            normalizedFrom && normalizedTo && normalizedFrom > normalizedTo ? normalizedTo : normalizedFrom;
        const effectiveTo =
            normalizedFrom && normalizedTo && normalizedFrom > normalizedTo ? normalizedFrom : normalizedTo;

        const fetchKey = JSON.stringify({
            search,
            effectiveFrom,
            effectiveTo,
            multiPoList,
        });

        if (!force && lastFetchKeyRef.current === fetchKey) {
            setLoading(false);
            return;
        }

        lastFetchKeyRef.current = fetchKey;

        const buildQuery = () => {
            let query = supabase
                .from(TABLE_NAME)
                .select(
                    'id, fty_sap, gtn, model_name, art, destination, out_at, out_by, size_1, size_1t, size_2, size_2t, size_3, size_3t, size_4, size_4t, size_5, size_5t, size_6, size_6t, size_7, size_7t, size_8, size_8t, size_9, size_9t, size_10, size_10t, size_11, size_11t, size_12, size_12t, size_13, size_13t'
                )
                .not('out_at', 'is', null);

            if (search) {
                const term = `%${search.replace(/[%_,()]/g, ' ').trim()}%`;
                if (term !== '%%') {
                    query = query.or(`fty_sap.ilike.${term},model_name.ilike.${term},art.ilike.${term}`);
                }
            }

            if (effectiveFrom) {
                query = query.gte('out_at', effectiveFrom);
            }
            if (effectiveTo) {
                query = query.lte('out_at', effectiveTo);
            }

            return query;
        };

        try {
            // Fetch every matching row in batches so no activity is truncated.
            const BATCH_SIZE = 1000;
            const allRows: MovementRow[] = [];
            let from = 0;
            for (;;) {
                const { data, error: err } = await buildQuery().range(from, from + BATCH_SIZE - 1);
                if (err) throw new Error(err.message);
                const batch = (data as MovementRow[]) ?? [];
                allRows.push(...batch);
                if (batch.length < BATCH_SIZE) break;
                from += BATCH_SIZE;
            }

            // Oldest activity first.
            const activityTime = (row: MovementRow) => {
                const outTime = row.out_at ? new Date(row.out_at).getTime() : 0;
                return outTime;
            };
            allRows.sort((a, b) => activityTime(a) - activityTime(b));

            const filteredRows = multiPoList.length > 0
                ? allRows.filter((row) => {
                    const ftySap = (row.fty_sap ?? '').trim().toLowerCase();
                    return multiPoList.some((po) => ftySap === po);
                })
                : allRows;

            setRows(filteredRows);
        } catch (err) {
            console.error('Failed to load PO movement:', err);
            setError(err instanceof Error ? err.message : 'Unknown error');
            setRows([]);
        }
        setLoading(false);
    }, [search, dateFrom, dateTo, multiPoList]);

    React.useEffect(() => {
        if (viewMode === 'table') fetchRows();
    }, [fetchRows, viewMode]);

    const fetchMonthlyProgress = React.useCallback(async (force = false) => {
        if (force) setMonthlyLoading(true);
        setMonthlyError(null);

        try {
            const BATCH_SIZE = 1000;
            const allRows: OutboundMonthlyProgressRow[] = [];
            let from = 0;

            for (;;) {
                const { data, error: err } = await supabase
                    .from('outbound_monthly_progress')
                    .select('crd_month, total_pos, outbound_pos, pending_pos, outbound_percentage')
                    .range(from, from + BATCH_SIZE - 1);
                if (err) throw new Error(err.message);

                const batch = (data ?? []) as OutboundMonthlyProgressRow[];
                allRows.push(...batch);
                if (batch.length < BATCH_SIZE) break;
                from += BATCH_SIZE;
            }

            allRows.sort((a, b) => {
                const aMonth = getCrdMonthParts(String(a.crd_month));
                const bMonth = getCrdMonthParts(String(b.crd_month));
                return (aMonth.year - bMonth.year) || (aMonth.month - bMonth.month);
            });

            setMonthlyProgress(allRows);
        } catch (err) {
            console.error('Failed to load outbound monthly progress:', err);
            setMonthlyError(err instanceof Error ? err.message : 'Unknown error');
            setMonthlyProgress([]);
        } finally {
            setMonthlyLoading(false);
        }
    }, []);

    React.useEffect(() => {
        fetchMonthlyProgress();
    }, [fetchMonthlyProgress]);

    function handleRefresh() {
        if (viewMode === 'table') {
            fetchRows(true);
        } else {
            fetchMonthlyProgress(true);
        }
    }

    function clearDateRange() {
        setDatePreset('all');
        setDateFrom('');
        setDateTo('');
    }

    function applyDatePreset(preset: Exclude<DatePreset, 'all'>) {
        const range = getDatePresetRange(preset);
        setDatePreset(preset);
        setDateFrom(range.from);
        setDateTo(range.to);
    }

    const hasDateFilter = Boolean(dateFrom || dateTo);

    const htTheme = mode === 'dark' ? MUIThemeForHTTableDark : MUIThemeForHTTableLight;

    const handleExportExcel = async () => {
        try {
            const sortedRows = [...rows].sort((a, b) => {
                const aTime = a.out_at ? new Date(a.out_at).getTime() : 0;
                const bTime = b.out_at ? new Date(b.out_at).getTime() : 0;
                return bTime - aTime;
            });
            const headers = ['FTY SAP', 'GTN', 'QTY', 'RECEIVE DATE', 'SENDER', 'SIGN', 'RECEIVER', 'SIGN', 'DEPT', 'ID'];
            const exportRows = sortedRows.map((row) => {
                const operator = parseMovementOperatorInfo(row.out_by);
                return [
                    row.fty_sap ?? '',
                    row.gtn ?? '',
                    QUANTITY_FIELDS.reduce((total, field) => total + (row[field] ?? 0), 0),
                    row.out_at ? new Date(row.out_at) : '',
                    '',
                    '',
                    operator.name,
                    '',
                    operator.dept,
                    operator.id,
                ];
            });
            const workbook = new ExcelJS.Workbook();
            const worksheet = workbook.addWorksheet('PO Movement', {
                pageSetup: {
                    orientation: 'landscape',
                    fitToPage: true,
                    fitToWidth: 1,
                    fitToHeight: 0,
                    margins: {
                        left: 0.25,
                        right: 0.25,
                        top: 0.75,
                        bottom: 0.75,
                        header: 0.3,
                        footer: 0.3,
                    },
                    printTitlesRow: '1:1',
                },
            });
            worksheet.addRow(headers);
            exportRows.forEach((row) => worksheet.addRow(row));
            worksheet.getColumn(4).numFmt = 'dd/mm/yyyy';

            headers.forEach((header, columnIndex) => {
                const maxLength = exportRows.reduce((max, row) => {
                    const value = row[columnIndex];
                    const length =
                        value instanceof Date
                            ? value.toLocaleDateString('en-GB').length
                            : String(value ?? '').length;
                    return Math.max(max, length);
                }, header.length);
                worksheet.getColumn(columnIndex + 1).width = Math.min(maxLength + 2, 255);
            });

            for (let rowNumber = 1; rowNumber <= worksheet.rowCount; rowNumber += 1) {
                for (let columnNumber = 1; columnNumber <= headers.length; columnNumber += 1) {
                    worksheet.getCell(rowNumber, columnNumber).border = {
                        top: { style: 'thin' },
                        bottom: { style: 'thin' },
                        left: { style: 'thin' },
                        right: { style: 'thin' },
                    };
                }
            }

            const buffer = await workbook.xlsx.writeBuffer();
            const blob = new Blob([new Uint8Array(buffer)], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `po-movement-history-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.xlsx`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 0);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to export PO movement history.');
        }
    };

    const tableData = React.useMemo(
        () =>
            rows.map((row) => {
                const operator = parseMovementOperatorInfo(row.out_by);
                return {
                    id: row.id,
                    fty_sap: row.fty_sap ?? '—',
                    model_name: row.model_name ?? '—',
                    art: row.art ?? '—',
                    destination: row.destination ?? '—',
                    out_at: formatDate(row.out_at),
                    out_by: operator.name || '—',
                    out_by_dept: operator.dept || '—',
                    out_by_id: operator.id || '—',
                };
            }),
        [rows]
    );

    // Cell renderers — Handsontable renders into plain DOM <td> nodes.
    const dateRenderer = React.useCallback(
        (
            instance: Handsontable.Core,
            td: HTMLTableCellElement,
            row: number,
            col: number,
            prop: string | number,
            value: unknown
        ) => {
            td.innerHTML = '';
            td.style.whiteSpace = 'nowrap';
            td.textContent = (value as string) ?? '—';
            return td;
        },
        []
    );

    const hotColumns = React.useMemo<Handsontable.ColumnSettings[]>(
        () => [
            { data: 'fty_sap', type: 'text', readOnly: true },
            { data: 'model_name', type: 'text', readOnly: true },
            { data: 'art', type: 'text', readOnly: true },
            { data: 'destination', type: 'text', readOnly: true },
            { data: 'out_at', type: 'text', readOnly: true, renderer: dateRenderer },
            { data: 'out_by', type: 'text', readOnly: true },
            { data: 'out_by_dept', type: 'text', readOnly: true },
            { data: 'out_by_id', type: 'text', readOnly: true },
        ],
        [dateRenderer]
    );

    const HOT_HEADERS = ['PO', 'Model', 'Article', 'Destination', 'Out At', 'Out By', 'Dept', 'ID'];

    const hotRef = React.useRef<HotTableRef>(null);

    return (
        <AppLayout>
            <Head>
                <title>PO Movement — Biyu</title>
                <meta name="viewport" content="width=device-width, initial-scale=1" />
            </Head>
            <Container maxWidth="xl" sx={{ py: 4, px: { xs: 2, md: 4 }, flex: 1 }}>
                {/* Page header */}
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 4, flexWrap: 'wrap', gap: 2 }}>
                    <Box>
                        <Typography variant="h4" fontWeight={700}>
                            PO Out Movement History
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                            View outbound movement records for purchase orders.
                        </Typography>
                    </Box>
                    <Button
                        variant="contained"
                        startIcon={<QrCodeScannerIcon />}
                        onClick={() => router.push('/po-movement')}
                        sx={{ textTransform: 'none' }}
                    >
                        Record Movement
                    </Button>
                </Box>

                {/* View toggle */}
                <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 3, mb: 2 }}>
                    <CardContent sx={{ p: 2, '&:last-child': { pb: 2 }, display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
                        <ToggleButtonGroup
                            value={viewMode}
                            exclusive
                            onChange={(_, newView) => {
                                if (newView !== null) setViewMode(newView);
                            }}
                            size="small"
                            sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1 }}
                        >
                            <ToggleButton value="table" sx={{ textTransform: 'none' }}>
                                <ListAltIcon fontSize="small" />
                                &nbsp; Table View
                            </ToggleButton>
                            <ToggleButton value="chart" sx={{ textTransform: 'none' }}>
                                <BarChartIcon fontSize="small" />
                                &nbsp; Completion View
                            </ToggleButton>
                        </ToggleButtonGroup>
                        <Tooltip title="Refresh">
                            <IconButton
                                onClick={handleRefresh}
                                disabled={viewMode === 'table' ? loading : monthlyLoading}
                            >
                                <RefreshIcon />
                            </IconButton>
                        </Tooltip>
                    </CardContent>
                </Card>

                {/* Filters (Table View only) */}
                {viewMode === 'table' ? (
                <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 3, mb: 2 }}>
                    <CardContent sx={{ p: 2, '&:last-child': { pb: 2 }, display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
                        <TextField
                            size="small"
                            placeholder="Search PO, model, or article…"
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            sx={{ minWidth: 260, flex: 1 }}
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <SearchIcon fontSize="small" />
                                    </InputAdornment>
                                ),
                                endAdornment: searchInput ? (
                                    <InputAdornment position="end">
                                        <IconButton size="small" onClick={() => setSearchInput('')}>
                                            <ClearIcon fontSize="small" />
                                        </IconButton>
                                    </InputAdornment>
                                ) : null,
                            }}
                        />
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                            {([
                                ['today', 'Today'],
                                ['yesterday', 'Yesterday'],
                                ['week', 'This Week'],
                                ['month', 'This Month'],
                            ] as [Exclude<DatePreset, 'all'>, string][]).map(([preset, label]) => (
                                <Button
                                    key={preset}
                                    size="small"
                                    variant={datePreset === preset ? 'contained' : 'outlined'}
                                    onClick={() => applyDatePreset(preset)}
                                    sx={{ textTransform: 'none', minWidth: 'auto' }}
                                >
                                    {label}
                                </Button>
                            ))}
                            <Button
                                size="small"
                                variant={datePreset === 'all' ? 'contained' : 'outlined'}
                                onClick={clearDateRange}
                                sx={{ textTransform: 'none', minWidth: 'auto' }}
                            >
                                All
                            </Button>
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                            <TextField
                                size="small"
                                type="date"
                                label="From"
                                value={dateFrom}
                                onChange={(e) => {
                                    setDatePreset('all');
                                    setDateFrom(e.target.value);
                                }}
                                InputLabelProps={{ shrink: true }}
                                sx={{ width: 150 }}
                            />
                            <TextField
                                size="small"
                                type="date"
                                label="To"
                                value={dateTo}
                                onChange={(e) => {
                                    setDatePreset('all');
                                    setDateTo(e.target.value);
                                }}
                                InputLabelProps={{ shrink: true }}
                                sx={{ width: 150 }}
                            />
                            {hasDateFilter ? (
                                <Tooltip title="Clear date range">
                                    <IconButton size="small" onClick={clearDateRange}>
                                        <ClearIcon fontSize="small" />
                                    </IconButton>
                                </Tooltip>
                            ) : null}
                        </Box>
                        <Tooltip title="Refresh">
                            <IconButton onClick={handleRefresh} disabled={loading}>
                                <RefreshIcon />
                            </IconButton>
                        </Tooltip>
                        <Button
                            size="small"
                            variant="outlined"
                            startIcon={<TableChartIcon fontSize="small" />}
                            onClick={handleExportExcel}
                            disabled={loading || rows.length === 0}
                            sx={{ whiteSpace: 'nowrap', height: 40 }}
                        >
                            Export to Excel
                        </Button>
                        <Button
                            size="small"
                            variant={multiPoList.length > 0 ? 'contained' : 'outlined'}
                            startIcon={<ListAltIcon fontSize="small" />}
                            onClick={() => setMultiPoOpen(true)}
                            sx={{ whiteSpace: 'nowrap', height: 40 }}
                        >
                            {multiPoList.length > 0 ? `Multi PO (${multiPoList.length})` : 'Multi PO Search'}
                        </Button>
                    </CardContent>
                </Card>
                ) : null}

                {/* Table view */}
                {viewMode === 'table' ? (
                    <Box sx={{ position: 'relative', mb: 4, width: '100%', minWidth: 0 }}>
                        {loading && (
                            <Box
                                sx={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    right: 0,
                                    bottom: 0,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    bgcolor: 'background.paper',
                                    zIndex: 1,
                                }}
                            >
                                <CircularProgress />
                            </Box>
                        )}
                        <HotTable
                            ref={hotRef}
                            data={tableData}
                            colHeaders={HOT_HEADERS}
                            columns={hotColumns}
                            rowHeights={40}
                            width="100%"
                            height="calc(100vh - 400px)"
                            stretchH="all"
                            licenseKey="non-commercial-and-evaluation"
                            theme={htTheme}
                        />
                    </Box>
                ) : (
                    // Chart view
                    <Box sx={{ mb: 4 }}>
                        {monthlyLoading ? (
                            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 220 }}>
                                <CircularProgress />
                            </Box>
                        ) : monthlyError ? (
                            <Alert severity="error" onClose={() => setMonthlyError(null)}>
                                {monthlyError}
                            </Alert>
                        ) : monthlyProgress.length === 0 ? (
                            <Alert severity="info">No outbound monthly progress data available.</Alert>
                        ) : (
                            <>
                                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                                    The cards are classified by CRD months.
                                </Typography>
                                <Grid container spacing={1.5}>
                                    {monthlyProgress.map((month) => {
                                        const monthParts = getCrdMonthParts(String(month.crd_month));
                                        const percentage = Math.max(0, Math.min(100, Number(month.outbound_percentage) || 0));
                                        const totalPos = Number(month.total_pos) || 0;
                                        const outboundPos = Number(month.outbound_pos) || 0;
                                        const pendingPos = Number(month.pending_pos) || 0;

                                        return (
                                        <Grid item xs={12} sm={6} md={4} lg={3} xl={2.4} key={month.crd_month}>
                                            <Card
                                                variant="outlined"
                                                sx={{
                                                    borderRadius: 2.5,
                                                    height: '100%',
                                                    minHeight: 168,
                                                    bgcolor: 'background.paper',
                                                    boxShadow: mode === 'dark'
                                                        ? '0 4px 16px rgba(0,0,0,0.18)'
                                                        : '0 3px 14px rgba(31,31,31,0.06)',
                                                    transition: 'transform 160ms ease, box-shadow 160ms ease',
                                                    '&:hover': {
                                                        transform: 'translateY(-2px)',
                                                        boxShadow: mode === 'dark'
                                                            ? '0 8px 22px rgba(0,0,0,0.24)'
                                                            : '0 7px 18px rgba(31,31,31,0.10)',
                                                    },
                                                }}
                                            >
                                                <CardContent sx={{ p: 1.75, '&:last-child': { pb: 1.75 } }}>
                                                    <Typography variant="subtitle2" fontWeight={700} noWrap sx={{ mb: 0.75, letterSpacing: '0.01em' }}>
                                                        {monthParts.label}
                                                    </Typography>

                                                    <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1, mb: 1.25 }}>
                                                        <Typography
                                                            component="span"
                                                            sx={{ fontSize: '2rem', lineHeight: 1, fontWeight: 800, letterSpacing: '-0.04em' }}
                                                        >
                                                            {Math.round(percentage)}%
                                                        </Typography>
                                                        <Box sx={{ textAlign: 'right' }}>
                                                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.2 }}>
                                                                Outbound POs
                                                            </Typography>
                                                            <Typography variant="subtitle1" fontWeight={800} lineHeight={1.35}>
                                                                {outboundPos} / {totalPos}
                                                            </Typography>
                                                        </Box>
                                                    </Box>

                                                    <Box>
                                                        <Box
                                                            role="progressbar"
                                                            aria-label={`${monthParts.label} outbound completion`}
                                                            aria-valuemin={0}
                                                            aria-valuemax={100}
                                                            aria-valuenow={Math.round(percentage)}
                                                            sx={{
                                                                height: 12,
                                                                width: '100%',
                                                                overflow: 'hidden',
                                                                borderRadius: 999,
                                                                bgcolor: mode === 'dark' ? 'rgba(255,255,255,0.10)' : 'rgba(31,31,31,0.09)',
                                                                border: '1px solid',
                                                                borderColor: mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(31,31,31,0.06)',
                                                            }}
                                                        >
                                                            <Box sx={{
                                                                height: '100%',
                                                                width: `${percentage}%`,
                                                                minWidth: percentage > 0 ? 4 : 0,
                                                                borderRadius: 999,
                                                                bgcolor: HT_ACCENT_GREEN,
                                                                transition: 'width 300ms ease',
                                                            }} />
                                                        </Box>
                                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.65 }}>
                                                            <Typography variant="caption" color="text.secondary">Outbound</Typography>
                                                            <Typography variant="caption" color="text.secondary">{pendingPos} pending</Typography>
                                                        </Box>
                                                    </Box>
                                                </CardContent>
                                            </Card>
                                        </Grid>
                                        );
                                    })}
                                </Grid>
                            </>
                        )}
                    </Box>
                )}

                {/* Error alert */}
                {viewMode === 'table' && error ? (
                    <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 2 }}>
                        {error}
                    </Alert>
                ) : null}

                {/* Multi PO Search dialog */}
                <Dialog
                    open={multiPoSearchOpen}
                    onClose={() => setMultiPoSearchOpen(false)}
                    maxWidth="md"
                    fullWidth
                >
                    <DialogTitle>Multi PO Search</DialogTitle>
                    <DialogContent>
                        <TextField
                            autoFocus
                            margin="dense"
                            label="Enter PO numbers (comma-separated)"
                            type="text"
                            fullWidth
                            variant="outlined"
                            value={multiPoSearchInput}
                            onChange={(e) => setMultiPoSearchInput(e.target.value)}
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <SearchIcon />
                                    </InputAdornment>
                                ),
                            }}
                        />
                        {multiPoSearchLoading && (
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 2 }}>
                                <CircularProgress size={24} />
                            </Box>
                        )}
                        {multiPoSearchResults.length > 0 ? (
                            <Box sx={{ mt: 2 }}>
                                <Typography variant="subtitle1" fontWeight={500} gutterBottom>
                                    Found {multiPoSearchResults.length} POs:
                                </Typography>
                                <Box
                                    sx={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(4, 1fr)',
                                        gap: 1,
                                        bgcolor: 'background.paper',
                                        p: 2,
                                        borderRadius: 1,
                                        border: '1px solid',
                                        borderColor: 'divider',
                                    }}
                                >
                                    {multiPoSearchResults.map((row) => (
                                        <Box
                                            key={row.id}
                                            sx={{
                                                p: 1.5,
                                                borderRadius: 1,
                                                bgcolor: 'action.hover',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                            }}
                                        >
                                            <Typography variant="body2" noWrap>
                                                {row.fty_sap}
                                            </Typography>
                                            <Button
                                                size="small"
                                                variant="contained"
                                                onClick={() => {
                                                    setMultiPoList((prev) => {
                                                        const next = Array.from(new Set([...prev, row.fty_sap]));
                                                        return next;
                                                    });
                                                    setMultiPoSearchOpen(false);
                                                }}
                                            >
                                                Add
                                            </Button>
                                        </Box>
                                    ))}
                                </Box>
                            </Box>
                        ) : null}
                        {multiPoSearchError ? (
                            <Alert severity="error" sx={{ mt: 2 }}>
                                {multiPoSearchError}
                            </Alert>
                        ) : null}
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={() => setMultiPoSearchOpen(false)}>Cancel</Button>
                    </DialogActions>
                </Dialog>

                {/* Multi PO entry dialog */}
                <Dialog
                    open={multiPoOpen}
                    onClose={() => setMultiPoOpen(false)}
                    fullWidth
                    maxWidth="xs"
                >
                    <DialogTitle>Multi PO Search</DialogTitle>
                    <DialogContent>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                            Enter one FTY SAP / PO No per line.
                        </Typography>
                        <TextField
                            multiline
                            rows={8}
                            fullWidth
                            placeholder={'PO-001\nPO-002\nPO-003'}
                            value={multiPoText}
                            onChange={(e) => {
                                setMultiPoText(e.target.value);
                                setMultiPoNotFound([]);
                            }}
                            size="small"
                        />
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={() => setMultiPoOpen(false)}>Close</Button>
                        <Button
                            variant="contained"
                            onClick={() => {
                                const list = Array.from(new Set(
                                    multiPoText
                                        .split(/\r?\n/)
                                        .map((value) => value.trim().toLowerCase())
                                        .filter(Boolean)
                                ));
                                const available = new Set(rows.map((row) => (row.fty_sap ?? '').trim().toLowerCase()));
                                setMultiPoList(list);
                                setMultiPoText(list.join('\n'));
                                setMultiPoNotFound(list.filter((po) => !available.has(po)));
                                setMultiPoOpen(false);
                            }}
                        >
                            Apply
                        </Button>
                    </DialogActions>
                </Dialog>
            </Container>
        </AppLayout>
    );
}