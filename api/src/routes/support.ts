
import { Router } from 'express';
import { query } from '../db';
import { authenticateToken, requireRole } from '../middleware';
import { areaScope, canAccessArea } from '../access';
import { isUuid } from '../validation';

const router = Router();

// GET /api/support - List support items scoped to active workspace
router.get('/', authenticateToken, async (req: any, res) => {
    const { business_area_id } = req.query;
    if (business_area_id !== undefined && business_area_id !== '' && !isUuid(business_area_id)) {
        return res.status(400).json({ error: 'Invalid business_area_id' });
    }

    try {
        const params: any[] = [];
        const conditions: string[] = [];

        const scope = await areaScope(req.user, 'business_area_id', params);
        if (scope) conditions.push(scope);

        if (business_area_id) {
            if (!(await canAccessArea(req.user, String(business_area_id)))) {
                return res.json([]);
            }
            params.push(business_area_id);
            conditions.push(`business_area_id = $${params.length}`);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        const result = await query(`SELECT * FROM support_items ${whereClause} ORDER BY created_at DESC`, params);
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to fetch support items' });
    }
});

// POST /api/support - Create new item
router.post('/', authenticateToken, requireRole('editor'), async (req: any, res) => {
    const { name, area, technology, champion, responsible, description, status, business_area_id } = req.body;

    if (!name || !area || !responsible) {
        return res.status(400).json({ error: 'Name, Area, and Responsible are required' });
    }
    if (business_area_id && !isUuid(business_area_id)) {
        return res.status(400).json({ error: 'Invalid business_area_id' });
    }

    try {
        if (business_area_id && !(await canAccessArea(req.user, String(business_area_id)))) {
            return res.status(403).json({ error: 'Forbidden' });
        }
        const result = await query(
            `INSERT INTO support_items (name, area, technology, champion, responsible, description, status, business_area_id)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING *`,
            [name, area, technology, champion, responsible, description, status || 'Active', business_area_id || null]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to create support item' });
    }
});

// PUT /api/support/:id - Update item
router.put('/:id', authenticateToken, requireRole('editor'), async (req, res) => {
    const { id } = req.params;
    const { name, area, technology, champion, responsible, description, status, business_area_id } = req.body;

    try {
        const result = await query(
            `UPDATE support_items 
             SET name = $1, area = $2, technology = $3, champion = $4, responsible = $5, description = $6, status = $7, business_area_id = COALESCE($8, business_area_id), updated_at = NOW()
             WHERE id = $9
             RETURNING *`,
            [name, area, technology, champion, responsible, description, status, business_area_id || null, id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Item not found' });
        }

        res.json(result.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to update support item' });
    }
});

// DELETE /api/support/:id - Delete item
router.delete('/:id', authenticateToken, requireRole('editor'), async (req, res) => {
    const { id } = req.params;
    try {
        const result = await query('DELETE FROM support_items WHERE id = $1 RETURNING id', [id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Item not found' });
        }
        res.json({ message: 'Item deleted' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to delete item' });
    }
});

export default router;
