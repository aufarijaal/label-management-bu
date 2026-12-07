import * as React from 'react';
import NextLink from 'next/link';
import Box from '@mui/material/Box';
import LinearProgress from '@mui/material/LinearProgress';
import StorageIcon from '@mui/icons-material/Storage';
import Typography from '@mui/material/Typography';
import { useAuth } from '../context/AuthContext';

const DATABASE_LIMIT_MB = 150;
const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

interface TableMetric {
    recordCount: number;
}

interface DatabaseUsage {
    databaseSizeMb: number;
    tables: TableMetric[];
    retrievedAt: string;
}

interface StatusState {
    usage: DatabaseUsage | null;
    loading: boolean;
    error: boolean;
}

const initialState: StatusState = { usage: null, loading: true, error: false };

function isDatabaseUsage(value: unknown): value is DatabaseUsage {
    if (!value || typeof value !== 'object') {
        return false;
    }

    const usage = value as DatabaseUsage;
    return (
        Number.isFinite(usage.databaseSizeMb) &&
        usage.databaseSizeMb >= 0 &&
        Array.isArray(usage.tables) &&
        usage.tables.every((table) => table !== null && typeof table === 'object' && Number.isFinite(table.recordCount) && table.recordCount >= 0) &&
        typeof usage.retrievedAt === 'string'
    );
}

export default function DatabaseUsageStatusBar() {
    const { session } = useAuth();
    const [state, setState] = React.useState<StatusState>(initialState);

    React.useEffect(() => {
        let mounted = true;

        const fetchUsage = async () => {
            if (!session?.access_token) {
                setState({ usage: null, loading: false, error: true });
                return;
            }

            try {
                const response = await fetch('/api/database-usage', {
                    headers: {
                        Authorization: `Bearer ${session.access_token}`,
                        Accept: 'application/json'
                    },
                    cache: 'no-store'
                });

                if (!response.ok) {
                    throw new Error('Database usage unavailable');
                }

                const payload: unknown = await response.json();
                if (!isDatabaseUsage(payload)) {
                    throw new Error('Invalid database usage response');
                }

                if (mounted) {
                    setState({ usage: payload, loading: false, error: false });
                }
            } catch {
                if (mounted) {
                    setState({ usage: null, loading: false, error: true });
                }
            }
        };

        void fetchUsage();
        const timer = window.setInterval(fetchUsage, REFRESH_INTERVAL_MS);

        return () => {
            mounted = false;
            window.clearInterval(timer);
        };
    }, [session?.access_token]);

    const usage = state.usage;
    const usedMb = usage?.databaseSizeMb ?? 0;
    const percentage = Math.min((usedMb / DATABASE_LIMIT_MB) * 100, 100);
    const isCritical = usedMb >= 135;
    const isWarning = usedMb >= 120;
    const statusColor = isCritical ? 'error.main' : isWarning ? 'warning.main' : 'primary.main';
    const statusText = state.loading
        ? 'Database usage loading'
        : state.error
          ? 'Database usage unavailable'
          : `Database ${usedMb.toFixed(1)} of ${DATABASE_LIMIT_MB} MB`;

    return (
        <Box
            component={NextLink}
            href="/database-usage"
            aria-label={statusText}
            sx={{
                position: 'fixed',
                bottom: 0,
                left: 0,
                right: 0,
                zIndex: (theme) => theme.zIndex.drawer + 1,
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                minHeight: 24,
                px: 1.5,
                overflow: 'hidden',
                color: 'text.secondary',
                bgcolor: 'background.default',
                borderTop: 1,
                borderColor: 'divider',
                textDecoration: 'none',
                '&:hover': { bgcolor: 'action.hover' },
                '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: '-3px' }
            }}
        >
            {usage && (
                <LinearProgress
                    variant="determinate"
                    value={percentage}
                    aria-hidden="true"
                    sx={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        height: 2,
                        bgcolor: 'action.hover',
                        '& .MuiLinearProgress-bar': { bgcolor: statusColor }
                    }}
                />
            )}
            <StorageIcon sx={{ fontSize: 16, flexShrink: 0, color: statusColor }} />
            <Typography variant="caption" fontWeight={600} noWrap>
                {statusText}
            </Typography>
        </Box>
    );
}
