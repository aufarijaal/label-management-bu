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
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { alpha, useTheme } from '@mui/material/styles';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import EditIcon from '@mui/icons-material/Edit';
import { PhotoSizeSelectActualRounded as RoundPhotoSizeSelectActual } from '@mui/icons-material';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabaseClient';

const ORDER_DATA_TABLE = 'order_data';

const STORAGE_KEY_OPERATOR = 'po_movement_operator_name';
const PO_LENGTH = 8;

// MUI's icon set has no 1D-barcode glyph â€” reuse the original inline SVG.
function BarcodeIcon(props) {
    return (
        <Box component="svg" viewBox="0 0 24 24" sx={{ width: 20, height: 20, ...props.sx }}>
            <path
                fill="currentColor"
                fillRule="evenodd"
                d="M2 6h1v12H2zm2 0h2v12H4zm4 0h1v12H8zm2 0h3v12h-3zm4 0h1v12h-1zm3 0h1v12h-1zm2 0h1v12h-1zm2 0h1v12h-1z"
            />
        </Box>
    );
}

function formatPo(item) {
    return item.method === 'Manual' ? `IB${item.po}` : item.po;
}

let idCounter = 0;
function nextId() {
    idCounter += 1;
    return `po-${Date.now()}-${idCounter}`;
}

function getTodayDateString() {
    const now = new Date();
    const yyyy = String(now.getFullYear());
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

export default function PoMovementPage() {
    const router = useRouter();
    const { user } = useAuth();
    const theme = useTheme();

    /* ---------------------------------------------------------------------
       Theme-aware style helpers.
       Previously these were hardcoded to a dark palette (#121212 / #fff /
       fixed rgba overlays), so the page ignored the app's light/dark theme
       and text could render unreadable (e.g. black-on-black) in light mode.
       Everything below derives from theme.palette so it follows whichever
       mode is active.
       --------------------------------------------------------------------- */
    const surfaceOverlay = theme.palette.mode === 'dark' ? alpha('#fff', 0.04) : alpha('#000', 0.03);
    const surfaceOverlayHover = theme.palette.mode === 'dark' ? alpha('#fff', 0.08) : alpha('#000', 0.06);

    const paperSx = {
        p: 2.5,
        bgcolor: surfaceOverlay,
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: 2
    };

    // ---- operator ----
    // Lazily read any previously saved name on this device so there's no
    // extra render before it shows up.
    const [operatorName, setOperatorName] = React.useState(() =>
        typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY_OPERATOR) : null
    );
    const [nameDraft, setNameDraft] = React.useState('');
    const [editingName, setEditingName] = React.useState(false);

    // ---- batch of POs waiting to be submitted ----
    // item: { id, po, method: 'QR' | 'Barcode' | 'Manual', status: 'idle' | 'pending' | 'success' | 'error' }
    const [items, setItems] = React.useState([]);
    const [manualValue, setManualValue] = React.useState('');
    const [manualError, setManualError] = React.useState('');
    const manualInputRef = React.useRef(null);

    // ---- camera scanner ----
    const [scannerOpen, setScannerOpen] = React.useState(false);
    const [scannerMode, setScannerMode] = React.useState('QR');
    const [scannerError, setScannerError] = React.useState('');
    const html5QrRef = React.useRef(null);

    // ---- confirm + submit ----
    const [pendingAction, setPendingAction] = React.useState(null); // 'IN' | 'OUT'
    const [confirmOpen, setConfirmOpen] = React.useState(false);
    const [submitting, setSubmitting] = React.useState(false);

    const [snackbar, setSnackbar] = React.useState(null); // { severity, message }

    // ---- PO details popup ----
    const [detailsOpen, setDetailsOpen] = React.useState(false);
    const [detailsLoading, setDetailsLoading] = React.useState(false);
    const [detailsItem, setDetailsItem] = React.useState(null);
    const [detailsRows, setDetailsRows] = React.useState([]);
    const [detailsError, setDetailsError] = React.useState('');

    /* ---------------------------------------------------------------------
       If this device has no saved operator name yet, fall back to the
       signed-in Google account's name/email so returning users usually
       don't have to type anything.
       --------------------------------------------------------------------- */
    React.useEffect(() => {
        if (!operatorName && (user?.user_metadata?.full_name || user?.email)) {
            setOperatorName(user.user_metadata?.full_name || user.email);
        }
    }, [user, operatorName]);

    function saveOperatorName(name) {
        const trimmed = name.trim();
        if (!trimmed) return;
        setOperatorName(trimmed);
        setEditingName(false);
        if (typeof window !== 'undefined') {
            window.localStorage.setItem(STORAGE_KEY_OPERATOR, trimmed);
        }
    }

    /* ---------------------------------------------------------------------
       Batch list
       --------------------------------------------------------------------- */
    function addItem(rawPo, method) {
        const cleaned = String(rawPo || '').trim().toUpperCase();
        if (!cleaned) return;

        const isDuplicate = items.some((it) => it.po === cleaned && it.method === method);
        if (isDuplicate) {
            setSnackbar({ severity: 'info', message: `${method === 'Manual' ? 'IB' : ''}${cleaned} is already in the list` });
            return;
        }

        setItems((prev) => [...prev, { id: nextId(), po: cleaned, method, status: 'idle' }]);
        setSnackbar({ severity: 'success', message: `Added ${method === 'Manual' ? 'IB' : ''}${cleaned}` });
    }

    function removeItem(id) {
        setItems((prev) => prev.filter((it) => it.id !== id));
    }

    /* ---------------------------------------------------------------------
       Manual entry â€” mirrors a handheld scanner typing digits + Enter into
       a focused field: auto-commits at 8 digits, refocuses for the next one.
       --------------------------------------------------------------------- */
    function handleManualChange(e) {
        const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, PO_LENGTH);
        setManualValue(digitsOnly);
        setManualError('');
        if (digitsOnly.length === PO_LENGTH) {
            addItem(digitsOnly, 'Manual');
            setManualValue('');
        }
    }

    function commitManual() {
        if (!manualValue) return;
        if (manualValue.length !== PO_LENGTH) {
            setManualError(`PO number must be ${PO_LENGTH} digits`);
            return;
        }
        addItem(manualValue, 'Manual');
        setManualValue('');
    }

    function handleManualKeyDown(e) {
        if (e.key === 'Enter') commitManual();
    }

    /* ---------------------------------------------------------------------
       Scanner (QR + Barcode) via the locally installed html5-qrcode package.
       Imported dynamically (not at module top level) so it's only pulled
       into the bundle and touches the DOM/camera once the modal is actually
       opened, and never during server-side rendering.
       --------------------------------------------------------------------- */
    function openScanner(mode) {
        setScannerMode(mode);
        setScannerError('');
        setScannerOpen(true);
    }

    function closeScanner() {
        const instance = html5QrRef.current;
        html5QrRef.current = null;
        setScannerOpen(false);
        if (instance) {
            instance
                .stop()
                .then(() => instance.clear())
                .catch(() => {});
        }
    }

    React.useEffect(() => {
        if (!scannerOpen) return;
        let cancelled = false;

        import('html5-qrcode').then(({ Html5Qrcode, Html5QrcodeSupportedFormats }) => {
            if (cancelled) return;

            const formats =
                scannerMode === 'QR'
                    ? [Html5QrcodeSupportedFormats.QR_CODE]
                    : [
                          Html5QrcodeSupportedFormats.CODE_128,
                          Html5QrcodeSupportedFormats.CODE_39,
                          Html5QrcodeSupportedFormats.EAN_13,
                          Html5QrcodeSupportedFormats.EAN_8,
                          Html5QrcodeSupportedFormats.UPC_A,
                          Html5QrcodeSupportedFormats.UPC_E
                      ];

            const instance = new Html5Qrcode('scannerViewport', { formatsToSupport: formats, verbose: false });
            html5QrRef.current = instance;

            instance
                .start(
                    { facingMode: 'environment' },
                    { fps: 10, qrbox: { width: 250, height: 150 }, aspectRatio: 1.7777778 },
                    (decodedText) => {
                        addItem(decodedText, scannerMode);
                        closeScanner();
                    },
                    () => {
                        /* per-frame scan miss is normal while searching */
                    }
                )
                .catch((err) => {
                    console.error('Unable to start camera:', err);
                    setScannerError('Could not access the camera. Check permissions and use HTTPS or localhost.');
                });
        });

        return () => {
            cancelled = true;
            const instance = html5QrRef.current;
            html5QrRef.current = null;
            if (instance) {
                instance
                    .stop()
                    .then(() => instance.clear())
                    .catch(() => {});
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [scannerOpen, scannerMode]);

    /* ---------------------------------------------------------------------
       PO details popup
       --------------------------------------------------------------------- */
    async function openPoDetails(item) {
        setDetailsItem(item);
        setDetailsRows([]);
        setDetailsError('');
        setDetailsOpen(true);
        setDetailsLoading(true);

        try {
            const poSapNumber = formatPo(item);
            const { data, error } = await supabase
                .from(ORDER_DATA_TABLE)
                .select('*')
                .eq('fty_sap', poSapNumber);

            if (error) throw new Error(error.message);
            setDetailsRows(data || []);
            if (!data || data.length === 0) setDetailsError('PO not found in order data');
        } catch (err) {
            setDetailsError(err?.message || 'Failed to load PO details');
        } finally {
            setDetailsLoading(false);
        }
    }

    function closePoDetails() {
        setDetailsOpen(false);
        setDetailsItem(null);
        setDetailsRows([]);
        setDetailsError('');
    }

    const detailSizeFields = [
        ['1', 'size_1'], ['1.5', 'size_1t'], ['2', 'size_2'], ['2.5', 'size_2t'],
        ['3', 'size_3'], ['3.5', 'size_3t'], ['4', 'size_4'], ['4.5', 'size_4t'],
        ['5', 'size_5'], ['5.5', 'size_5t'], ['6', 'size_6'], ['6.5', 'size_6t'],
        ['7', 'size_7'], ['7.5', 'size_7t'], ['8', 'size_8'], ['8.5', 'size_8t'],
        ['9', 'size_9'], ['9.5', 'size_9t'], ['10', 'size_10'], ['10.5', 'size_10t'],
        ['11', 'size_11'], ['11.5', 'size_11t'], ['12', 'size_12'], ['12.5', 'size_12t'],
        ['13', 'size_13'], ['13.5', 'size_13t']
    ];

    const firstDetailRow = detailsRows.find((row) => row) || null;
    const detailSizes = detailSizeFields
        .map(([label, field]) => ({
            label,
            qty: detailsRows.reduce((sum, row) => sum + (Number(row[field]) || 0), 0)
        }))
        .filter((size) => size.qty > 0);
    const detailQtyTotal = detailSizes.reduce((sum, size) => sum + size.qty, 0);

    const detailValue = (field) => {
        const value = firstDetailRow?.[field];
        return value === null || value === undefined || value === '' ? '—' : String(value);
    };

    /* ---------------------------------------------------------------------
       Confirm + batch submit
       --------------------------------------------------------------------- */
    function startMovement(action) {
        if (items.length === 0 || submitting) return;
        setPendingAction(action);
        setConfirmOpen(true);
    }

    async function submitOne(item, action, name) {
        const poSapNumber = formatPo(item);
        const today = getTodayDateString();

        try {
            // Read the current movement state first so a duplicate IN/OUT is
            // rejected with details instead of silently overwriting the
            // original in_at/out_at and operator.
            const { data: existingRows, error: fetchError } = await supabase
                .from(ORDER_DATA_TABLE)
                .select('id, in_at, in_by, out_at, out_by')
                .eq('fty_sap', poSapNumber);

            if (fetchError) {
                throw new Error(fetchError.message);
            }

            if (!existingRows || existingRows.length === 0) {
                return { ok: false, errorMessage: 'PO not found in order data' };
            }

            if (action === 'IN') {
                const alreadyIn = existingRows.find((row) => row.in_at);
                if (alreadyIn) {
                    return {
                        ok: false,
                        errorMessage: `Already marked IN on ${alreadyIn.in_at}${alreadyIn.in_by ? ` by ${alreadyIn.in_by}` : ''}`
                    };
                }
            }

            if (action === 'OUT') {
                const alreadyOut = existingRows.find((row) => row.out_at);
                if (alreadyOut) {
                    return {
                        ok: false,
                        errorMessage: `Already marked OUT on ${alreadyOut.out_at}${alreadyOut.out_by ? ` by ${alreadyOut.out_by}` : ''}`
                    };
                }
            }

            const updatePayload =
                action === 'OUT'
                    ? {
                          out_at: today,
                          out_by: name
                      }
                    : {
                          in_at: today,
                          in_by: name
                      };

            const { data, error } = await supabase
                .from(ORDER_DATA_TABLE)
                .update(updatePayload)
                .eq('fty_sap', poSapNumber)
                .select('id');

            if (error) {
                throw new Error(error.message);
            }

            return (data?.length ?? 0) > 0
                ? { ok: true }
                : { ok: false, errorMessage: 'PO not found in order data' };
        } catch (err) {
            console.error('Submit failed for', poSapNumber, err);
            return { ok: false, errorMessage: err?.message || 'Failed to save â€” try again' };
        }
    }

    async function submitItems(targetItems) {
        setSubmitting(true);
        setItems((prev) =>
            prev.map((it) =>
                targetItems.some((t) => t.id === it.id) ? { ...it, status: 'pending', errorMessage: undefined } : it
            )
        );

        // Submitted one at a time (not in parallel) â€” Apps Script web apps can
        // throttle or drop concurrent requests, and this lets each PO report
        // its own success/failure instead of the whole batch failing together.
        for (const item of targetItems) {
            // eslint-disable-next-line no-await-in-loop
            const result = await submitOne(item, pendingAction, operatorName);
            setItems((prev) =>
                prev.map((it) =>
                    it.id === item.id
                        ? { ...it, status: result.ok ? 'success' : 'error', errorMessage: result.errorMessage }
                        : it
                )
            );
        }

        setSubmitting(false);
    }

    function submitBatch() {
        submitItems(items);
    }

    function retryFailed() {
        submitItems(items.filter((it) => it.status === 'error'));
    }

    const allSubmitted = items.length > 0 && items.every((it) => it.status === 'success' || it.status === 'error');
    const hasStarted = items.some((it) => it.status !== 'idle');
    const failedCount = items.filter((it) => it.status === 'error').length;
    const succeededCount = items.filter((it) => it.status === 'success').length;

    function closeConfirmDialog() {
        // Drop successes; leave failures in the main list so they're visible
        // and can be retried later without re-scanning everything.
        setItems((prev) => prev.filter((it) => it.status !== 'success'));
        setConfirmOpen(false);
        setPendingAction(null);
    }

    React.useEffect(() => {
        if (confirmOpen && !submitting && hasStarted && allSubmitted && failedCount === 0) {
            const t = setTimeout(() => {
                setSnackbar({ severity: 'success', message: `${succeededCount} PO${succeededCount === 1 ? '' : 's'} recorded` });
                closeConfirmDialog();
            }, 900);
            return () => clearTimeout(t);
        }
        return undefined;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [confirmOpen, submitting, hasStarted, allSubmitted, failedCount]);

    return (
        <>
            <Head>
                <title>PO Movement</title>
                <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
            </Head>

            <Box sx={{ bgcolor: 'background.default', color: 'text.primary', minHeight: '100vh' }}>
                <AppBar position="static" color="transparent" elevation={0} sx={{ borderBottom: `1px solid ${theme.palette.divider}` }}>
                    <Toolbar sx={{ gap: 1 }}>
                        <IconButton edge="start" color="inherit" onClick={() => router.push('/')}>
                            <ArrowBackIcon />
                        </IconButton>
                        <Typography variant="h6" fontWeight={700} sx={{ flexGrow: 1 }}>
                            PO Movement
                        </Typography>
                        <Chip
                            label={operatorName || 'Set name'}
                            icon={<EditIcon sx={{ fontSize: 16, color: 'inherit' }} />}
                            variant="outlined"
                            onClick={() => {
                                setNameDraft(operatorName || '');
                                setEditingName(true);
                            }}
                            sx={{ color: 'text.primary', borderColor: theme.palette.divider }}
                        />
                    </Toolbar>
                </AppBar>

                <Container maxWidth="sm" sx={{ py: 3 }}>
                    <Stack spacing={2.5}>
                        <Paper elevation={0} sx={paperSx}>
                            <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1.5 }}>
                                Add a PO
                            </Typography>

                            <Stack direction="row" spacing={1.5} sx={{ mb: 2 }}>
                                <Button fullWidth variant="outlined" color="inherit" startIcon={<QrCodeScannerIcon />} onClick={() => openScanner('QR')}>
                                    Scan QR
                                </Button>
                                <Button fullWidth variant="outlined" color="inherit" startIcon={<BarcodeIcon />} onClick={() => openScanner('Barcode')}>
                                    Scan barcode
                                </Button>
                            </Stack>

                            <Divider sx={{ my: 2, borderColor: theme.palette.divider }}>
                                <Typography variant="caption" color="text.secondary">
                                    OR ENTER MANUALLY
                                </Typography>
                            </Divider>

                            <TextField
                                inputRef={manualInputRef}
                                fullWidth
                                value={manualValue}
                                onChange={handleManualChange}
                                onKeyDown={handleManualKeyDown}
                                onBlur={commitManual}
                                placeholder="XXXXXXXX"
                                inputProps={{ inputMode: 'numeric' }}
                                InputProps={{ startAdornment: <InputAdornment position="start">IB</InputAdornment> }}
                                error={!!manualError}
                                helperText={manualError || `${manualValue.length}/${PO_LENGTH} digits`}
                            />
                        </Paper>

                        <Paper elevation={0} sx={paperSx}>
                            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: items.length ? 1 : 0 }}>
                                <Typography variant="subtitle1" fontWeight={600}>
                                    Batch ({items.length})
                                </Typography>
                                {items.length > 0 && (
                                    <Button size="small" color="inherit" disabled={submitting} onClick={() => setItems([])}>
                                        Clear all
                                    </Button>
                                )}
                            </Stack>

                            {items.length === 0 ? (
                                <Typography variant="body2" color="text.secondary">
                                    No POs added yet â€” scan or type an 8-digit PO number above.
                                </Typography>
                            ) : (
                                <List disablePadding>
                                    {items.map((item, idx) => (
                                        <React.Fragment key={item.id}>
                                            {idx > 0 && <Divider component="li" sx={{ borderColor: theme.palette.divider }} />}
                                            <ListItem
                                                disableGutters
                                                secondaryAction={
                                                    <Stack direction="row" spacing={0.5}>
                                                        <IconButton
                                                            edge="end"
                                                            disabled={submitting || detailsLoading}
                                                            onClick={() => openPoDetails(item)}
                                                            aria-label={`Show details for ${formatPo(item)}`}
                                                        >
                                                            <RoundPhotoSizeSelectActual color="action" />
                                                        </IconButton>
                                                        <IconButton edge="end" disabled={submitting} onClick={() => removeItem(item.id)}>
                                                            <DeleteOutlineIcon color="action" />
                                                        </IconButton>
                                                    </Stack>
                                                }
                                            >
                                                <ListItemText
                                                    primary={formatPo(item)}
                                                    secondary={
                                                        item.status === 'error'
                                                            ? item.errorMessage || 'Failed to save â€” try again'
                                                            : item.method
                                                    }
                                                    secondaryTypographyProps={{
                                                        sx: { color: item.status === 'error' ? 'error.main' : 'text.secondary' }
                                                    }}
                                                />
                                            </ListItem>
                                        </React.Fragment>
                                    ))}
                                </List>
                            )}
                        </Paper>

                        <Stack direction="row" spacing={2}>
                            <Button
                                fullWidth
                                size="large"
                                variant="contained"
                                color="success"
                                disabled={items.length === 0 || submitting}
                                onClick={() => startMovement('IN')}
                            >
                                Mark IN
                            </Button>
                            <Button
                                fullWidth
                                size="large"
                                variant="contained"
                                color="error"
                                disabled={items.length === 0 || submitting}
                                onClick={() => startMovement('OUT')}
                            >
                                Mark OUT
                            </Button>
                        </Stack>
                    </Stack>
                </Container>
            </Box>

            {/* Operator name */}
            <Dialog open={editingName || !operatorName} maxWidth="xs" fullWidth>
                <DialogTitle>Operator name</DialogTitle>
                <DialogContent>
                    <TextField
                        autoFocus
                        fullWidth
                        margin="dense"
                        placeholder="Your name"
                        value={nameDraft}
                        onChange={(e) => setNameDraft(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') saveOperatorName(nameDraft);
                        }}
                    />
                </DialogContent>
                <DialogActions>
                    {operatorName && <Button onClick={() => setEditingName(false)}>Cancel</Button>}
                    <Button variant="contained" disabled={!nameDraft.trim()} onClick={() => saveOperatorName(nameDraft)}>
                        Save
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Camera scanner */}
            <Dialog open={scannerOpen} onClose={closeScanner} maxWidth="xs" fullWidth>
                <DialogTitle>{scannerMode === 'QR' ? 'Scan QR code' : 'Scan barcode'}</DialogTitle>
                <DialogContent>
                    {scannerError ? (
                        <Alert severity="error">{scannerError}</Alert>
                    ) : (
                        <Box id="scannerViewport" sx={{ minHeight: 260, '& video': { width: '100%', borderRadius: 1 } }} />
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={closeScanner}>Cancel</Button>
                </DialogActions>
            </Dialog>

            {/* Confirm + submit batch */}
            <Dialog
                open={confirmOpen}
                maxWidth="xs"
                fullWidth
                onClose={() => {
                    if (!submitting) closeConfirmDialog();
                }}
            >
                <DialogTitle>
                    {hasStarted && allSubmitted
                        ? 'Submission summary'
                        : `Confirm ${pendingAction} for ${items.length} PO${items.length === 1 ? '' : 's'}`}
                </DialogTitle>
                <DialogContent dividers>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                        Operator: {operatorName}
                    </Typography>
                    <List dense disablePadding>
                        {items.map((item) => (
                            <ListItem
                                key={item.id}
                                disableGutters
                                secondaryAction={
                                    item.status === 'pending' ? (
                                        <CircularProgress size={18} />
                                    ) : item.status === 'success' ? (
                                        <CheckCircleIcon color="success" fontSize="small" />
                                    ) : item.status === 'error' ? (
                                        <ErrorOutlineIcon color="error" fontSize="small" />
                                    ) : null
                                }
                            >
                                <ListItemText
                                    primary={formatPo(item)}
                                    secondary={
                                        item.status === 'error' && item.errorMessage ? `${item.method} â€” ${item.errorMessage}` : item.method
                                    }
                                    secondaryTypographyProps={{
                                        sx: { color: item.status === 'error' ? 'error.main' : 'text.secondary' }
                                    }}
                                />
                            </ListItem>
                        ))}
                    </List>
                    {hasStarted && allSubmitted && (
                        <Typography variant="body2" sx={{ mt: 1.5 }} color={failedCount ? 'error' : 'success.main'}>
                            {succeededCount} of {items.length} saved
                            {failedCount ? ` â€” ${failedCount} rejected/failed (see details above)` : ''}
                        </Typography>
                    )}
                </DialogContent>
                <DialogActions>
                    {!hasStarted && !submitting && (
                        <>
                            <Button onClick={closeConfirmDialog}>Cancel</Button>
                            <Button variant="contained" onClick={submitBatch}>
                                Confirm
                            </Button>
                        </>
                    )}
                    {submitting && <Button disabled>Savingâ€¦</Button>}
                    {hasStarted && allSubmitted && failedCount > 0 && (
                        <>
                            <Button onClick={closeConfirmDialog}>Close</Button>
                            <Button variant="contained" color="error" onClick={retryFailed}>
                                Retry failed
                            </Button>
                        </>
                    )}
                </DialogActions>
            </Dialog>

            {/* PO details popup */}
            <Dialog
                open={detailsOpen}
                onClose={closePoDetails}
                maxWidth={false}
                fullWidth
                PaperProps={{
                    sx: {
                        width: 'calc(100vw - 32px)',
                        maxWidth: 480,
                        maxHeight: 'calc(100% - 32px)',
                        m: 2,
                        borderRadius: 2,
                        overflow: 'hidden'
                    }
                }}
            >
                <DialogTitle sx={{ px: 2, py: 1.5, borderBottom: '1px solid', borderColor: 'divider', fontWeight: 700 }}>
                    PO Details — {detailsItem ? formatPo(detailsItem) : ''}
                </DialogTitle>
                <DialogContent dividers sx={{ p: { xs: 1.5, sm: 2 }, overflowY: 'auto' }}>
                    {detailsLoading ? (
                        <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
                            <CircularProgress size={24} />
                        </Box>
                    ) : detailsError ? (
                        <Alert severity="error">{detailsError}</Alert>
                    ) : firstDetailRow ? (
                        <Stack spacing={1.5} sx={{ width: '100%', maxWidth: 480, mx: 'auto' }}>
                            <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, overflow: 'hidden', bgcolor: 'background.paper' }}>
                                <Box sx={{ px: 1.5, py: 1, bgcolor: '#17324d', color: '#fff' }}>
                                    <Typography variant="subtitle1" fontWeight={600}>{detailValue('model_name')}</Typography>
                                </Box>
                                <Box sx={{ px: 1.5, py: 0.75 }}>
                                    <Typography variant="h4" fontWeight={700} sx={{ color: theme.palette.mode === 'dark' ? '#d9eaff' : '#17324d', lineHeight: 1.15, overflowWrap: 'anywhere' }}>
                                        {detailValue('fty_sap')}
                                    </Typography>
                                </Box>
                                <Box sx={{ px: 1.5, py: 0.65, borderTop: '1px solid', borderColor: 'divider' }}>
                                    <Typography variant="subtitle1" color="text.secondary">{detailValue('gtn')}</Typography>
                                </Box>
                            </Box>

                            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.25 }}>
                                <Stack spacing={1}>
                                    <Box sx={{ p: 1.25, bgcolor: theme.palette.mode === 'dark' ? alpha('#90caf9', 0.12) : '#eaf3fb', border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
                                        <Typography variant="caption" color="text.secondary">Destination</Typography>
                                        <Typography fontWeight={700} sx={{ overflowWrap: 'anywhere' }}>{detailValue('destination')}</Typography>
                                    </Box>
                                    <Box sx={{ p: 1.25, bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
                                        <Typography variant="caption" color="text.secondary">Article</Typography>
                                        <Typography fontWeight={700}>{detailValue('art')}</Typography>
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
                                    overflow: 'hidden',
                                    bgcolor: theme.palette.mode === 'dark' ? alpha('#90caf9', 0.1) : '#f5faff'
                                }}>
                                    <Typography variant="h4" fontWeight={700} sx={{ mt: 0.5, lineHeight: 1.1 }}>
                                        {detailQtyTotal.toLocaleString()}
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary" fontWeight={600} sx={{ mt: 0.25 }}>
                                        prs
                                    </Typography>
                                </Box>
                            </Box>

                            <Box>
                                <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 0.75 }}>
                                    <Typography variant="subtitle2" fontWeight={700} sx={{ color: theme.palette.mode === 'dark' ? '#d9eaff' : '#17324d' }}>
                                        Size Run
                                    </Typography>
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
                                            <Typography variant="caption" fontWeight={600} sx={{ color: theme.palette.mode === 'dark' ? '#d9eaff' : '#17324d' }}>
                                                {size.label}
                                            </Typography>
                                            <Typography variant="body2" fontWeight={700}>
                                                {size.qty}
                                            </Typography>
                                        </Box>
                                    ))}
                                </Box>
                            </Box>

                            <Box sx={{ p: 1.25, bgcolor: theme.palette.mode === 'dark' ? alpha('#90caf9', 0.08) : '#f5faff', border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
                                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' }, gap: 1 }}>
                                    {([
                                        ['Old GTN', detailValue('old_gtn')],
                                        ['PODD', detailValue('podd')],
                                        ['CRD', detailValue('crd')]
                                    ] as [string, string][]).map(([label, value]) => (
                                        <Box key={label} sx={{ minWidth: 0 }}>
                                            <Typography variant="caption" color="text.secondary">{label}</Typography>
                                            <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>{value}</Typography>
                                        </Box>
                                    ))}
                                </Box>
                            </Box>
                        </Stack>
                    ) : null}
                </DialogContent>
                <DialogActions>
                    <Button onClick={closePoDetails}>Close</Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={!!snackbar}
                autoHideDuration={2500}
                onClose={() => setSnackbar(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            >
                {snackbar ? (
                    <Alert severity={snackbar.severity} onClose={() => setSnackbar(null)} sx={{ width: '100%' }}>
                        {snackbar.message}
                    </Alert>
                ) : undefined}
            </Snackbar>
        </>
    );
}