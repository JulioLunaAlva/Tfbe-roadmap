import { Router, Response } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../db';
import { authenticateToken, requireRole, AuthRequest } from '../middleware';
import { areaScope, canAccessArea, checkInitiativeAccess, requireInitiativeAccess } from '../access';
import { isUuid, uuid } from '../validation';
import { logActivity } from '../utils/activityLogger';

const router = Router();

const phaseIdSchema = z.preprocess((val) => {
    if (val === null || val === undefined || val === '' || val === 0 || val === '0') return null;
    const num = Number(val);
    return isNaN(num) ? null : num;
}, z.number().int().positive().nullable());

const progressSchema = z.object({
    initiative_id: uuid,
    phase_id: phaseIdSchema,
    year: z.coerce.number().int().min(2000).max(2100),
    week_number: z.coerce.number().int().min(1).max(53),
    progress_value: z.coerce.number().min(0).max(100),
    comment: z.string().max(5000).nullish(),
});

const bulkProgressSchema = z.object({
    initiative_id: uuid,
    phase_id: phaseIdSchema,
    year: z.coerce.number().int().min(2000).max(2100),
    weeks: z.array(z.coerce.number().int().min(1).max(53)).min(1).max(53),
    progress_value: z.coerce.number().min(0).max(100),
    comment: z.string().max(5000).nullish(),
});

const upsertProgressRow = async (
    q: (text: string, params?: any[]) => Promise<any>,
    {
        initiative_id,
        phase_id,
        year,
        week_number,
        progress_value,
        comment,
        userId,
    }: {
        initiative_id: string;
        phase_id: number | null;
        year: number;
        week_number: number;
        progress_value: number;
        comment?: string | null;
        userId: string;
    }
) => {
    if (phase_id) {
        const updateRes = await q(
            `UPDATE weekly_progress
             SET progress_value = $1, comment = $2, created_at = CURRENT_TIMESTAMP
             WHERE initiative_id = $3 AND phase_id = $4 AND year = $5 AND week_number = $6
             RETURNING *`,
            [progress_value, comment ?? null, initiative_id, phase_id, year, week_number]
        );
        if (updateRes.rowCount && updateRes.rowCount > 0) return updateRes.rows[0];

        const insertRes = await q(
            `INSERT INTO weekly_progress (initiative_id, phase_id, year, week_number, progress_value, comment, created_by)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             ON CONFLICT (initiative_id, phase_id, year, week_number)
             DO UPDATE SET progress_value = EXCLUDED.progress_value, comment = EXCLUDED.comment, created_at = CURRENT_TIMESTAMP
             RETURNING *`,
            [initiative_id, phase_id, year, week_number, progress_value, comment ?? null, userId]
        );
        return insertRes.rows[0];
    }

    // Main row progress upsert (phase_id IS NULL) — race-safe using partial unique index idx_weekly_progress_main_row
    const mainUpdate = await q(
        `UPDATE weekly_progress
         SET progress_value = $1, comment = $2, created_at = CURRENT_TIMESTAMP
         WHERE initiative_id = $3 AND year = $4 AND week_number = $5 AND phase_id IS NULL
         RETURNING *`,
        [progress_value, comment ?? null, initiative_id, year, week_number]
    );
    if (mainUpdate.rowCount && mainUpdate.rowCount > 0) return mainUpdate.rows[0];

    try {
        const insertRes = await q(
            `INSERT INTO weekly_progress (initiative_id, phase_id, year, week_number, progress_value, comment, created_by)
             VALUES ($1, NULL, $2, $3, $4, $5, $6)
             ON CONFLICT (initiative_id, year, week_number) WHERE phase_id IS NULL
             DO UPDATE SET progress_value = EXCLUDED.progress_value, comment = EXCLUDED.comment, created_at = CURRENT_TIMESTAMP
             RETURNING *`,
            [initiative_id, year, week_number, progress_value, comment ?? null, userId]
        );
        return insertRes.rows[0];
    } catch (err: any) {
        // Fallback if partial unique index does not exist on a legacy DB
        if (err?.code === '42P10') {
            const plainInsert = await q(
                `INSERT INTO weekly_progress (initiative_id, phase_id, year, week_number, progress_value, comment, created_by)
                 VALUES ($1, NULL, $2, $3, $4, $5, $6)
                 RETURNING *`,
                [initiative_id, year, week_number, progress_value, comment ?? null, userId]
            );
            return plainInsert.rows[0];
        }
        throw err;
    }
};

// GET /api/progress?year=XXXX&business_area_id=UUID — Batch fetch for the Roadmap grid (1 request instead of N)
router.get('/', authenticateToken, async (req: AuthRequest, res: Response) => {
    const { year, business_area_id } = req.query;
    if (year !== undefined && year !== '' && !/^\d{4}$/.test(String(year))) {
        return res.status(400).json({ error: 'Invalid year' });
    }
    if (business_area_id !== undefined && business_area_id !== '' && !isUuid(business_area_id)) {
        return res.status(400).json({ error: 'Invalid business_area_id' });
    }

    try {
        const params: any[] = [];
        const conditions: string[] = [];

        const scope = await areaScope(req.user, 'i.business_area_id', params);
        if (scope) conditions.push(scope);

        if (year) {
            params.push(Number(year));
            conditions.push(`wp.year = $${params.length}`);
            conditions.push(`i.year = $${params.length}`);
        }
        if (business_area_id) {
            if (!(await canAccessArea(req.user, String(business_area_id)))) {
                return res.json([]);
            }
            params.push(business_area_id);
            conditions.push(`i.business_area_id = $${params.length}`);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        const result = await query(
            `SELECT wp.*
             FROM weekly_progress wp
             JOIN initiatives i ON wp.initiative_id = i.id
             ${whereClause}
             ORDER BY wp.initiative_id, wp.year, wp.week_number`,
            params
        );
        res.json(result.rows);
    } catch (err) {
        console.error('[progress] batch fetch failed:', (err as Error).message);
        res.status(500).json({ error: 'Error fetching progress' });
    }
});

// GET /api/progress/:initiativeId?year=XXXX
router.get('/:initiativeId', authenticateToken, requireInitiativeAccess('initiativeId'), async (req: AuthRequest, res: Response) => {
    const { year } = req.query;
    if (year !== undefined && year !== '' && !/^\d{4}$/.test(String(year))) {
        return res.status(400).json({ error: 'Invalid year' });
    }
    try {
        const params: any[] = [req.params.initiativeId];
        let sql = 'SELECT * FROM weekly_progress WHERE initiative_id = $1';
        if (year) {
            params.push(Number(year));
            sql += ` AND year = $${params.length}`;
        }
        sql += ' ORDER BY year, week_number';
        const result = await query(sql, params);
        res.json(result.rows);
    } catch (err) {
        console.error('[progress] fetch failed:', (err as Error).message);
        res.status(500).json({ error: 'Error fetching progress' });
    }
});

// POST /api/progress/bulk — Atomic multi-week upsert inside one single transaction
router.post('/bulk', authenticateToken, requireRole('editor'), async (req: AuthRequest, res: Response) => {
    const parsed = bulkProgressSchema.safeParse(req.body);
    if (!parsed.success) {
        const issueMsg = parsed.error.issues.map(i => `${i.path.join('.') || 'body'}: ${i.message}`).join(', ');
        return res.status(400).json({ error: issueMsg || 'Missing or invalid fields' });
    }
    const { initiative_id, phase_id, year, weeks, progress_value, comment } = parsed.data;
    const userId = req.user!.id;

    try {
        if ((await checkInitiativeAccess(req.user, initiative_id)) !== 'allowed') {
            return res.status(404).json({ error: 'Not found' });
        }

        const uniqueWeeks = Array.from(new Set(weeks)).sort((a, b) => a - b);
        const savedRows = await withTransaction(async (txQuery) => {
            const rows: any[] = [];
            for (const week_number of uniqueWeeks) {
                const row = await upsertProgressRow(txQuery, {
                    initiative_id,
                    phase_id,
                    year,
                    week_number,
                    progress_value,
                    comment,
                    userId,
                });
                rows.push(row);
            }
            return rows;
        });

        await logActivity(userId, 'Actualizó Avance Semanal (Múltiple)', initiative_id, {
            entity_type: 'Iniciativa',
            weeks_count: uniqueWeeks.length,
            progress_value,
        });

        res.json(savedRows);
    } catch (err) {
        console.error('[progress] bulk save failed:', (err as Error).message);
        res.status(500).json({ error: 'Failed to save bulk progress' });
    }
});

// POST /api/progress - Upsert single week progress
router.post('/', authenticateToken, requireRole('editor'), async (req: AuthRequest, res: Response) => {
    const parsed = progressSchema.safeParse(req.body);
    if (!parsed.success) {
        const issueMsg = parsed.error.issues.map(i => `${i.path.join('.') || 'body'}: ${i.message}`).join(', ');
        return res.status(400).json({ error: issueMsg || 'Missing or invalid fields' });
    }
    const { initiative_id, phase_id, year, week_number, progress_value, comment } = parsed.data;
    const userId = req.user!.id;

    try {
        if ((await checkInitiativeAccess(req.user, initiative_id)) !== 'allowed') {
            return res.status(404).json({ error: 'Not found' });
        }

        const saved = await upsertProgressRow(query, {
            initiative_id,
            phase_id,
            year,
            week_number,
            progress_value,
            comment,
            userId,
        });

        await logActivity(userId, 'Actualizó Avance Semanal', initiative_id, {
            entity_type: 'Iniciativa',
            week_number,
            progress_value,
        });

        res.json(saved);
    } catch (err) {
        console.error('[progress] save failed:', (err as Error).message);
        res.status(500).json({ error: 'Failed to save progress' });
    }
});

export default router;
