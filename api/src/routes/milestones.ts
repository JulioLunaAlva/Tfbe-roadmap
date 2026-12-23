import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { query } from '../db';
import { authenticateToken, requireRole } from '../middleware';
import { areaScope, canAccessArea, checkChildAccess, checkInitiativeAccess, requireInitiativeAccess } from '../access';
import { isUuid, requireUuidParams, uuid } from '../validation';

const router = Router();

const milestoneSchema = z.object({
    initiative_id: uuid,
    type: z.enum(['flag', 'star', 'check', 'hold', 'start', 'end']),
    year: z.coerce.number().int().min(2000).max(2100),
    week_number: z.coerce.number().int().min(1).max(53),
    description: z.string().max(2000).nullish(),
});

// GET /api/milestones?year=XXXX&business_area_id=UUID — Batch fetch for the Roadmap grid (1 request instead of N)
router.get('/', authenticateToken, async (req: Request, res: Response) => {
    const { year, business_area_id } = req.query;
    if (year !== undefined && year !== '' && !/^\d{4}$/.test(String(year))) {
        res.status(400).json({ error: 'Invalid year' });
        return;
    }
    if (business_area_id !== undefined && business_area_id !== '' && !isUuid(business_area_id)) {
        res.status(400).json({ error: 'Invalid business_area_id' });
        return;
    }

    try {
        const params: any[] = [];
        const conditions: string[] = [];

        const scope = await areaScope((req as any).user, 'i.business_area_id', params);
        if (scope) conditions.push(scope);

        if (year) {
            params.push(Number(year));
            conditions.push(`m.year = $${params.length}`);
            conditions.push(`i.year = $${params.length}`);
        }
        if (business_area_id) {
            if (!(await canAccessArea((req as any).user, String(business_area_id)))) {
                res.json([]);
                return;
            }
            params.push(business_area_id);
            conditions.push(`i.business_area_id = $${params.length}`);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        const result = await query(
            `SELECT m.*
             FROM initiative_milestones m
             JOIN initiatives i ON m.initiative_id = i.id
             ${whereClause}
             ORDER BY m.initiative_id, m.date, m.week_number`,
            params
        );
        res.json(result.rows);
    } catch (err) {
        console.error('[milestones] batch fetch failed:', (err as Error).message);
        res.status(500).json({ error: 'Failed to fetch milestones' });
    }
});

// GET /api/milestones/:initiativeId?year=XXXX
router.get('/:initiativeId', authenticateToken, requireInitiativeAccess('initiativeId'), async (req: Request, res: Response) => {
    const { year } = req.query;
    if (year !== undefined && year !== '' && !/^\d{4}$/.test(String(year))) {
        res.status(400).json({ error: 'Invalid year' });
        return;
    }
    try {
        const params: any[] = [req.params.initiativeId];
        let sql = 'SELECT * FROM initiative_milestones WHERE initiative_id = $1';
        if (year) {
            params.push(Number(year));
            sql += ` AND year = $${params.length}`;
        }
        sql += ' ORDER BY date, week_number';
        const result = await query(sql, params);
        res.json(result.rows);
    } catch (err) {
        console.error('[milestones] fetch failed:', (err as Error).message);
        res.status(500).json({ error: 'Failed to fetch milestones' });
    }
});

// POST /api/milestones
router.post('/', authenticateToken, requireRole('editor'), async (req: Request, res: Response) => {
    const parsed = milestoneSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: 'Invalid milestone data' });
        return;
    }
    const { initiative_id, type, year, week_number, description } = parsed.data;

    try {
        if ((await checkInitiativeAccess((req as any).user, initiative_id)) !== 'allowed') {
            res.status(404).json({ error: 'Not found' });
            return;
        }
        const result = await query(
            `INSERT INTO initiative_milestones (initiative_id, type, year, week_number, description, created_by)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING *`,
            [initiative_id, type, year, week_number, description ?? null, (req as any).user.id]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error('[milestones] create failed:', (err as Error).message);
        res.status(500).json({ error: 'Failed to create milestone' });
    }
});

// PATCH /api/milestones/:id - Move milestone week
router.patch('/:id', authenticateToken, requireRole('editor'), requireUuidParams('id'), async (req: Request, res: Response) => {
    const parsed = z.object({ week_number: z.coerce.number().int().min(1).max(53) }).safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: 'Invalid week_number' });
        return;
    }
    try {
        if ((await checkChildAccess((req as any).user, 'milestone', req.params.id)) !== 'allowed') {
            res.status(404).json({ error: 'Not found' });
            return;
        }
        const result = await query(
            'UPDATE initiative_milestones SET week_number = $1 WHERE id = $2 RETURNING *',
            [parsed.data.week_number, req.params.id]
        );
        res.json(result.rows[0]);
    } catch (err) {
        console.error('[milestones] update failed:', (err as Error).message);
        res.status(500).json({ error: 'Failed to update milestone' });
    }
});

// DELETE /api/milestones/:id
router.delete('/:id', authenticateToken, requireRole('editor'), requireUuidParams('id'), async (req: Request, res: Response) => {
    try {
        if ((await checkChildAccess((req as any).user, 'milestone', req.params.id)) !== 'allowed') {
            res.status(404).json({ error: 'Not found' });
            return;
        }
        await query('DELETE FROM initiative_milestones WHERE id = $1', [req.params.id]);
        res.json({ message: 'Milestone deleted' });
    } catch (err) {
        console.error('[milestones] delete failed:', (err as Error).message);
        res.status(500).json({ error: 'Failed to delete milestone' });
    }
});

export default router;
