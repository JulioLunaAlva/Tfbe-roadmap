import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { query } from '../db';
import { authenticateToken, requireRole } from '../middleware';
import { checkChildAccess, checkInitiativeAccess, requireInitiativeAccess } from '../access';
import { requireUuidParams, uuid } from '../validation';

const router = Router();

const milestoneSchema = z.object({
    initiative_id: uuid,
    type: z.enum(['flag', 'star', 'check', 'hold', 'start', 'end']),
    year: z.coerce.number().int().min(2000).max(2100),
    week_number: z.coerce.number().int().min(1).max(53),
    description: z.string().max(2000).nullish(),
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
