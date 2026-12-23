import { Router, Request, Response } from 'express';
import { query, withTransaction } from '../db';
import { authenticateToken, requireRole } from '../middleware';
import { areaScope, canAccessArea } from '../access';
import { isUuid } from '../validation';
import { logActivity } from '../utils/activityLogger';

const router = Router();

// GET /api/initiatives - List all (with filters)
router.get('/', authenticateToken, async (req: Request, res: Response) => {
    const { year, area, business_area_id } = req.query;

    if (business_area_id !== undefined && business_area_id !== '' && !isUuid(business_area_id)) {
        return res.status(400).json({ error: 'Invalid business_area_id' });
    }
    if (year !== undefined && year !== '' && !/^\d{4}$/.test(String(year))) {
        return res.status(400).json({ error: 'Invalid year' });
    }

    let sql = `
    SELECT i.*, 
      (SELECT json_agg(t.name) FROM initiative_technologies it JOIN technologies t ON it.technology_id = t.id WHERE it.initiative_id = i.id) as technologies,
      (
        SELECT json_agg(json_build_object(
            'id', ip.id, 
            'phase_id', ip.phase_id, 
            'name', p.name,
            'custom_order', ip.custom_order,
            'is_active', ip.is_active,
            'progress', ip.progress,
            'notes', ip.notes
        ) ORDER BY ip.custom_order) 
        FROM initiative_phases ip 
        JOIN phases p ON ip.phase_id = p.id
        WHERE ip.initiative_id = i.id
    ) as phases
    FROM initiatives i
    WHERE 1=1
  `;
    const params: any[] = [];

    try {
        const scope = await areaScope((req as any).user, 'i.business_area_id', params);
        if (scope) { sql += ` AND ${scope}`; }

        if (year) { params.push(Number(year)); sql += ` AND i.year = $${params.length}`; }
        if (area) { params.push(area); sql += ` AND i.area = $${params.length}`; }
        if (business_area_id) {
            if (!(await canAccessArea((req as any).user, String(business_area_id)))) {
                return res.json([]);
            }
            params.push(business_area_id);
            sql += ` AND i.business_area_id = $${params.length}`;
        }

        sql += ` ORDER BY i.custom_order ASC, i.is_top_priority DESC, i.created_at DESC`;

        const result = await query(sql, params);
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to fetch initiatives' });
    }
});

// POST /api/initiatives - Create
router.post('/', authenticateToken, requireRole('editor'), async (req: Request, res: Response) => {
    const { name, area, champion, transformation_lead, complexity, is_top_priority, is_key_initiative, year, notes, technologies, status, start_date, end_date, progress, value, methodology_type, tags, business_area_id } = req.body;

    const methodology = methodology_type || 'Hibrida';
    const parsedYear = Number(year);
    const normalizedYear = Number.isInteger(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100
        ? parsedYear
        : new Date().getFullYear();

    // Validate value field (required)
    const allowedValues = ['Estrategico Alto Valor', 'Operational Value', 'Mandatorio/Compliance', 'Deferred/Not prioritized'];
    if (!value || !allowedValues.includes(value)) {
        return res.status(400).json({ error: 'Value is required and must be one of: ' + allowedValues.join(', ') });
    }

    try {
        if (business_area_id && !(await canAccessArea((req as any).user, String(business_area_id)))) {
            return res.status(403).json({ error: 'No tienes acceso a este espacio de trabajo' });
        }

        const initiative = await withTransaction(async (txQuery) => {
            // Insert Initiative
            const resInit = await txQuery(
                `INSERT INTO initiatives (name, area, champion, transformation_lead, developer_owner, complexity, is_top_priority, is_key_initiative, year, notes, status, start_date, end_date, progress, value, methodology_type, tags, business_area_id) 
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18) RETURNING *`,
                [name, area, champion, transformation_lead, req.body.developer_owner, complexity, is_top_priority || false, is_key_initiative || false, normalizedYear, notes, status, start_date, end_date, progress || 0, value, methodology, tags || [], business_area_id || null]
            );
            const created = resInit.rows[0];

            // Insert Default Phases based on Methodology
            const phasesRes = await txQuery('SELECT id, default_order FROM phases WHERE methodology = $1 ORDER BY default_order', [methodology]);
            if (phasesRes.rows.length === 0) {
                console.warn(`No phases found for methodology: ${methodology}`);
            }

            for (const phase of phasesRes.rows) {
                await txQuery(
                    `INSERT INTO initiative_phases (initiative_id, phase_id, is_active, custom_order)
                     VALUES ($1, $2, true, $3)`,
                    [created.id, phase.id, phase.default_order]
                );
            }

            // Insert Technologies if provided
            if (technologies && Array.isArray(technologies)) {
                for (const techName of technologies) {
                    let tId;
                    const techRes = await txQuery('SELECT id FROM technologies WHERE name = $1', [techName]);
                    if (techRes.rows.length > 0) {
                        tId = techRes.rows[0].id;
                    } else {
                        const newTech = await txQuery('INSERT INTO technologies (name) VALUES ($1) RETURNING id', [techName]);
                        tId = newTech.rows[0].id;
                    }

                    await txQuery(
                        'INSERT INTO initiative_technologies (initiative_id, technology_id) VALUES ($1, $2)',
                        [created.id, tId]
                    );
                }
            }

            return created;
        });

        // Log Activity
        await logActivity((req as any).user?.id, 'Creó Iniciativa', initiative.id, {
            name: initiative.name,
            entity_type: 'Iniciativa'
        });

        res.status(201).json(initiative);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to create initiative' });
    }
});

// PUT /api/initiatives/:id - Update
router.put('/:id', authenticateToken, requireRole('editor'), async (req: Request, res: Response) => {
    const { id } = req.params;
    const { name, area, champion, transformation_lead, complexity, status, start_date, end_date, progress, notes, technologies, is_top_priority, is_key_initiative, year, value, methodology_type, tags, business_area_id } = req.body;

    // Validate and normalize value field
    let normalizedValue = value || null;
    if (value && value.trim() !== '') {
        const allowedValues = ['Estrategico Alto Valor', 'Operational Value', 'Mandatorio/Compliance', 'Deferred/Not prioritized'];
        if (!allowedValues.includes(value)) {
            return res.status(400).json({ error: 'Value must be one of: ' + allowedValues.join(', ') });
        }
        normalizedValue = value;
    }

    try {
        const updatedRow = await withTransaction(async (txQuery) => {
            // Check current methodology to detect change
            const currentInitRes = await txQuery('SELECT methodology_type FROM initiatives WHERE id = $1', [id]);
            const currentMethodology = currentInitRes.rows[0]?.methodology_type || 'Hibrida';
            const newMethodology = methodology_type || currentMethodology;

            const parsedYear = year !== undefined && year !== null && year !== '' ? Number(year) : null;
            const normalizedYear = parsedYear && Number.isInteger(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100 ? parsedYear : null;

            const result = await txQuery(
                'UPDATE initiatives SET name = $1, area = $2, champion = $3, transformation_lead = $4, developer_owner = $5, complexity = $6, status = $7, start_date = $8, end_date = $9, progress = $10, notes = $11, is_top_priority = $12, is_key_initiative = $13, year = COALESCE($14, year), value = $15, methodology_type = $16, tags = $17, business_area_id = COALESCE($18, business_area_id) WHERE id = $19 RETURNING *',
                [name, area, champion, transformation_lead, req.body.developer_owner, complexity, status, start_date, end_date, progress, notes, is_top_priority, is_key_initiative, normalizedYear, normalizedValue, newMethodology, tags || [], business_area_id || null, id]
            );

            // If methodology changed, replace phases
            if (newMethodology !== currentMethodology) {
                console.log(`Methodology changed from ${currentMethodology} to ${newMethodology}. Resetting phases.`);

                await txQuery('DELETE FROM initiative_phases WHERE initiative_id = $1', [id]);

                const phasesRes = await txQuery('SELECT id, default_order FROM phases WHERE methodology = $1 ORDER BY default_order', [newMethodology]);
                for (const phase of phasesRes.rows) {
                    await txQuery(
                        `INSERT INTO initiative_phases (initiative_id, phase_id, is_active, custom_order)
                         VALUES ($1, $2, true, $3)`,
                        [id, phase.id, phase.default_order]
                    );
                }
            }

            if (technologies && Array.isArray(technologies)) {
                await txQuery('DELETE FROM initiative_technologies WHERE initiative_id = $1', [id]);
                for (const techId of technologies) {
                    let tId;
                    const techRes = await txQuery('SELECT id FROM technologies WHERE name = $1', [techId]);
                    if (techRes.rows.length > 0) {
                        tId = techRes.rows[0].id;
                    } else {
                        const newTech = await txQuery('INSERT INTO technologies (name) VALUES ($1) RETURNING id', [techId]);
                        tId = newTech.rows[0].id;
                    }

                    await txQuery(
                        'INSERT INTO initiative_technologies (initiative_id, technology_id) VALUES ($1, $2)',
                        [id, tId]
                    );
                }
            }

            return result.rows[0];
        });

        // Log Activity
        await logActivity((req as any).user?.id, 'Actualizó Iniciativa', id as string, {
            name: name,
            entity_type: 'Iniciativa'
        });

        res.json(updatedRow);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to update' });
    }
});

// PATCH /api/initiatives/:id/phases/:phaseId/progress
router.patch('/:id/phases/:phaseId/progress', authenticateToken, requireRole('editor'), async (req: Request, res: Response) => {
    const { id, phaseId } = req.params;
    const { progress, notes } = req.body;

    let normalizedProgress: number | undefined;
    if (progress !== undefined && progress !== null && progress !== '') {
        const parsed = Number(progress);
        if (Number.isNaN(parsed)) {
            return res.status(400).json({ error: 'El porcentaje de avance debe ser un número válido (0-100)' });
        }
        normalizedProgress = Math.max(0, Math.min(100, Math.round(parsed)));
    }

    try {
        const updatedTotal = await withTransaction(async (txQuery) => {
            let totalProgress: number | undefined;

            if (normalizedProgress !== undefined) {
                await txQuery(
                    'UPDATE initiative_phases SET progress = $1 WHERE initiative_id = $2 AND phase_id = $3',
                    [normalizedProgress, id, phaseId]
                );

                // Recalculate Total Progress (Average of active phases)
                const initRes = await txQuery(`
                    UPDATE initiatives 
                    SET progress = (
                        SELECT COALESCE(ROUND(AVG(COALESCE(progress, 0))), 0)
                        FROM initiative_phases 
                        WHERE initiative_id = $1 AND is_active = true
                    )
                    WHERE id = $1
                    RETURNING progress
                `, [id]);
                totalProgress = initRes.rows[0]?.progress;
            }

            if (notes !== undefined) {
                await txQuery(
                    'UPDATE initiative_phases SET notes = $1 WHERE initiative_id = $2 AND phase_id = $3',
                    [notes, id, phaseId]
                );
            }

            return totalProgress;
        });

        await logActivity((req as any).user?.id, 'Actualizó Fase de Iniciativa', id as string, {
            entity_type: 'Iniciativa',
            phase_id: phaseId,
            ...(normalizedProgress !== undefined ? { progress: normalizedProgress } : {})
        });

        res.json({
            message: 'Phase updated',
            phase_progress: normalizedProgress,
            progress: updatedTotal,
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to update phase' });
    }
});

// PATCH /api/initiatives/:id/reorder
router.patch('/:id/reorder', authenticateToken, requireRole('editor'), async (req: Request, res: Response) => {
    const { id } = req.params;
    const { direction } = req.body; // 'up' or 'down'

    try {
        await withTransaction(async (txQuery) => {
            const currentRes = await txQuery('SELECT id, custom_order, year, business_area_id FROM initiatives WHERE id = $1', [id]);
            if (currentRes.rows.length === 0) throw new Error('Initiative not found');
            const current = currentRes.rows[0];

            let neighborRes;
            if (direction === 'up') {
                neighborRes = await txQuery(
                    'SELECT id, custom_order FROM initiatives WHERE year = $1 AND business_area_id IS NOT DISTINCT FROM $2 AND custom_order < $3 ORDER BY custom_order DESC LIMIT 1',
                    [current.year, current.business_area_id, current.custom_order]
                );
            } else {
                neighborRes = await txQuery(
                    'SELECT id, custom_order FROM initiatives WHERE year = $1 AND business_area_id IS NOT DISTINCT FROM $2 AND custom_order > $3 ORDER BY custom_order ASC LIMIT 1',
                    [current.year, current.business_area_id, current.custom_order]
                );
            }

            if (neighborRes.rows.length > 0) {
                const neighbor = neighborRes.rows[0];
                await txQuery('UPDATE initiatives SET custom_order = $1 WHERE id = $2', [neighbor.custom_order, current.id]);
                await txQuery('UPDATE initiatives SET custom_order = $1 WHERE id = $2', [current.custom_order, neighbor.id]);
            }
        });
        res.json({ message: 'Order updated' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to reorder' });
    }
});

// PATCH /api/initiatives/reorder-all
router.patch('/reorder-all', authenticateToken, requireRole('editor'), async (req: Request, res: Response) => {
    const { initiativeIds } = req.body;

    if (!Array.isArray(initiativeIds)) {
        return res.status(400).json({ error: 'initiativeIds must be an array' });
    }

    try {
        await withTransaction(async (txQuery) => {
            for (let i = 0; i < initiativeIds.length; i++) {
                await txQuery(
                    'UPDATE initiatives SET custom_order = $1 WHERE id = $2',
                    [i + 1, initiativeIds[i]]
                );
            }
        });
        res.json({ message: 'All initiatives reordered' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to reorder all initiatives' });
    }
});

// DELETE /api/initiatives/:id
router.delete('/:id', authenticateToken, requireRole('editor'), async (req: Request, res: Response) => {
    const { id } = req.params;
    try {
        await withTransaction(async (txQuery) => {
            await txQuery('DELETE FROM weekly_progress WHERE initiative_id = $1', [id]);
            await txQuery('DELETE FROM initiative_technologies WHERE initiative_id = $1', [id]);
            await txQuery('DELETE FROM initiative_phases WHERE initiative_id = $1', [id]);
            await txQuery('DELETE FROM initiative_milestones WHERE initiative_id = $1', [id]);
            await txQuery('DELETE FROM initiatives WHERE id = $1', [id]);
        });

        await logActivity((req as any).user?.id, 'Eliminó Iniciativa', id as string, {
            entity_type: 'Iniciativa'
        });

        res.json({ message: 'Initiative deleted' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to delete initiative' });
    }
});

// PATCH /api/initiatives/:id/tags - Update tags only
router.patch('/:id/tags', authenticateToken, requireRole('editor'), async (req: Request, res: Response) => {
    const { id } = req.params;
    const { tags } = req.body;

    if (!Array.isArray(tags)) {
        return res.status(400).json({ error: 'tags must be an array of strings' });
    }

    try {
        const result = await query(
            'UPDATE initiatives SET tags = $1 WHERE id = $2 RETURNING id, tags',
            [tags, id]
        );
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Initiative not found' });
        }
        res.json(result.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to update tags' });
    }
});

export default router;
