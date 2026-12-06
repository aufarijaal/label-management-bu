import type { NextApiRequest, NextApiResponse } from 'next';

interface TableMetric {
    key: 'order_data' | 'ila_avery_note_items' | 'departments' | 'input_type';
    recordCount: number;
}

interface DatabaseUsagePayload {
    databaseSizeMb: number;
    tables: TableMetric[];
    retrievedAt: string;
}

interface DatabaseUsageRow {
    item: string;
    type: string;
    value: string | number;
}

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse<DatabaseUsagePayload | { error: string }>
) {
    if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    const authorization = req.headers.authorization;
    const accessToken = authorization?.startsWith('Bearer ') ? authorization.slice(7) : '';

    if (!accessToken || !supabaseUrl || !supabaseAnonKey) {
        return res.status(401).json({ error: 'Authentication required' });
    }

    try {
        const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
            headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${accessToken}` }
        });
        if (!userResponse.ok) {
            return res.status(401).json({ error: 'Authentication required' });
        }
    } catch {
        return res.status(503).json({ error: 'Database usage unavailable' });
    }

    const sql = `SELECT item, type, value FROM public.database_usage;`;

    try {
        const response = await fetch(`${supabaseUrl}/rest/v1/database_usage?select=item,type,value`, {
            method: 'GET',
            headers: {
                apikey: supabaseAnonKey,
                Authorization: `Bearer ${accessToken}`,
                Accept: 'application/json'
            },
            cache: 'no-store'
        });

        if (!response.ok) {
            const detail = await response.text();
            if (response.status === 401 || response.status === 403) {
                return res.status(503).json({ error: 'Database usage table is not accessible to this account' });
            }
            return res.status(503).json({
                error: detail ? `Database usage unavailable: ${detail.slice(0, 160)}` : 'Database usage unavailable'
            });
        }

        const rows = (await response.json()) as DatabaseUsageRow[];
        if (!Array.isArray(rows)) {
            return res.status(503).json({ error: 'Database usage unavailable' });
        }

        const tableItems = new Map<string, TableMetric['key']>([
            ['public.order_data', 'order_data'],
            ['public.ila_avery_note_items', 'ila_avery_note_items'],
            ['public.departments', 'departments'],
            ['public.input_type', 'input_type']
        ]);

        const tables: TableMetric[] = [];
        for (const row of rows) {
            const key = tableItems.get(row.item);
            if (key && String(row.type).toLowerCase() === 'rows') {
                const recordCount = Number(row.value);
                if (Number.isFinite(recordCount) && recordCount >= 0) {
                    tables.push({ key, recordCount });
                }
            }
        }

        const totalRow = rows.find((row) =>
            row.item === 'TOTAL DATABASE' && String(row.type).toUpperCase() === 'MB'
        );
        const databaseSizeMb = totalRow ? Number(totalRow.value) : NaN;

        if (!Number.isFinite(databaseSizeMb) || databaseSizeMb < 0 || tables.length !== 4) {
            return res.status(503).json({ error: 'Database usage data is incomplete' });
        }

        res.setHeader('Cache-Control', 'private, max-age=300, stale-while-revalidate=60');
        return res.status(200).json({
            databaseSizeMb,
            tables,
            retrievedAt: new Date().toISOString()
        });
    } catch {
        return res.status(503).json({ error: 'Database usage unavailable' });
    }
}
