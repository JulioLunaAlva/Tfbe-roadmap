import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import authRouter from './routes/auth';
import initiativesRouter from './routes/initiatives';
import progressRouter from './routes/progress';
import importRouter from './routes/import';
import milestonesRouter from './routes/milestones';
import adminRouter from './routes/admin';
import dbStatusRouter from './routes/db-status';
import onePagerRouter from './routes/onepagers';
import supportRouter from './routes/support';
import initiativeValueRouter from './routes/initiative-value';
import usersRouter from './routes/users';
import dashboardRouter from './routes/dashboard';
import kpiSummaryRouter from './routes/kpi-summary';
import commentsRouter from './routes/comments';
import activityRouter from './routes/activity';
import risksRouter from './routes/risks';
import dependenciesRouter from './routes/dependencies';
import plannerRouter from './routes/planner';
import aiRouter from './routes/ai';
import areasRouter from './routes/areas';
import presentationsRouter from './routes/presentations';
import { query } from './db';
import { authenticateToken, requireRole } from './middleware';
import { ALLOWED_ORIGINS } from './config';
import { errorHandler, notFoundHandler } from './errors';

const app = express();
const port = process.env.PORT || 3000;

// Render terminates TLS in a reverse proxy: needed for correct client IPs (rate limiting)
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Security headers (HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, ...).
// The API returns JSON only, so the CSP can be fully locked down.
app.use(
  helmet({
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    crossOriginResourcePolicy: { policy: 'same-site' },
    hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
    referrerPolicy: { policy: 'no-referrer' },
  })
);

// CORS: explicit allow-list, never a wildcard
app.use(
  cors({
    origin: (origin, callback) => {
      // Non-browser clients (curl, health checks) send no Origin header
      if (!origin || ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  })
);

app.use(express.json({ limit: '1mb' }));

// Rate limiting: global + strict on credential endpoints (brute force / DoS mitigation)
app.use(
  '/api',
  rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false })
);
const credentialLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { error: 'Too many attempts. Try again later.' },
});
app.use('/api/auth/login', credentialLimiter);
app.use('/api/auth/change-password', credentialLimiter);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Routes
app.use('/api/auth', authRouter);
app.use('/api/initiatives', initiativesRouter);
app.use('/api/progress', progressRouter);
app.use('/api/import', importRouter);
app.use('/api/milestones', milestonesRouter);
app.use('/api/admin', adminRouter);
// Operational diagnostics: authenticated admins only
app.use('/api/db', authenticateToken, requireRole('admin'), dbStatusRouter);
// One-pagers: authentication enforced at mount time (fail-closed)
app.use('/api/one-pagers', authenticateToken, onePagerRouter);
app.use('/api/support', supportRouter);
app.use('/api/users', usersRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/initiative-value', initiativeValueRouter);
app.use('/api/kpi-summary', kpiSummaryRouter);
app.use('/api/comments', commentsRouter);
app.use('/api/activity', activityRouter);
app.use('/api/risks', risksRouter);
app.use('/api/dependencies', dependenciesRouter);
app.use('/api/planner', plannerRouter);
app.use('/api/ai', aiRouter);
app.use('/api/areas', areasRouter);
app.use('/api/presentations', presentationsRouter);

// Must be registered after all routes
app.use(notFoundHandler);
app.use(errorHandler);

app.listen(port, () => {
  console.log(`API listening on port ${port}`);
});

// Database Initialization: Create dashboard_layouts table if not exists
const initDb = async () => {
  try {
    await query(`
      CREATE TABLE IF NOT EXISTS dashboard_layouts (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE,
        layout_data JSONB NOT NULL,
        is_active BOOLEAN DEFAULT false,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_dashboard_layouts_active ON dashboard_layouts(is_active) WHERE (is_active = true);
    `);
    await query(`
      CREATE TABLE IF NOT EXISTS initiative_value (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        initiative_id UUID NOT NULL REFERENCES initiatives(id) ON DELETE CASCADE,
        business_value TEXT DEFAULT '',
        operational_efficiency TEXT DEFAULT '',
        fte_detail TEXT DEFAULT '',
        qualitative_benefit TEXT DEFAULT '',
        users_reached_detail TEXT DEFAULT '',
        estimated_savings_detail TEXT DEFAULT '',
        created_by UUID REFERENCES users(id),
        updated_by UUID REFERENCES users(id),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        UNIQUE(initiative_id)
      );
      CREATE INDEX IF NOT EXISTS idx_initiative_value_initiative ON initiative_value(initiative_id);
    `);
    // Add tags column to initiatives (if not exists)
    await query(`
      ALTER TABLE initiatives ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}';
    `);
    // Create initiative_comments table
    await query(`
      CREATE TABLE IF NOT EXISTS initiative_comments (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        initiative_id UUID NOT NULL REFERENCES initiatives(id) ON DELETE CASCADE,
        user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_comments_initiative ON initiative_comments(initiative_id);
      CREATE INDEX IF NOT EXISTS idx_comments_created ON initiative_comments(created_at DESC);
    `);
    // Create initiative_risks table
    await query(`
      CREATE TABLE IF NOT EXISTS initiative_risks (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        initiative_id UUID NOT NULL REFERENCES initiatives(id) ON DELETE CASCADE,
        title VARCHAR(255) NOT NULL,
        description TEXT DEFAULT '',
        severity VARCHAR(50) DEFAULT 'Medio',
        status VARCHAR(50) DEFAULT 'Abierto',
        mitigation TEXT DEFAULT '',
        created_by UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_risks_initiative ON initiative_risks(initiative_id);
    `);
    // Create initiative_dependencies table
    await query(`
      CREATE TABLE IF NOT EXISTS initiative_dependencies (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        source_id UUID NOT NULL REFERENCES initiatives(id) ON DELETE CASCADE,
        target_id UUID NOT NULL REFERENCES initiatives(id) ON DELETE CASCADE,
        dependency_type VARCHAR(50) DEFAULT 'blocks',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        UNIQUE(source_id, target_id)
      );
    `);
    
    // Create planner_tasks table
    await query(`
      CREATE TABLE IF NOT EXISTS planner_tasks (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        title VARCHAR(255) NOT NULL,
        description TEXT,
        status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
        due_date TIMESTAMP WITH TIME ZONE,
        owner_id UUID REFERENCES users(id) ON DELETE CASCADE,
        assigned_to_id UUID REFERENCES users(id) ON DELETE SET NULL,
        initiative_id UUID REFERENCES initiatives(id) ON DELETE CASCADE,
        is_private BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create okrs table
    await query(`
      CREATE TABLE IF NOT EXISTS okrs (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        title VARCHAR(255) NOT NULL,
        description TEXT,
        year INTEGER NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create initiative_okrs table
    await query(`
      CREATE TABLE IF NOT EXISTS initiative_okrs (
        initiative_id UUID REFERENCES initiatives(id) ON DELETE CASCADE,
        okr_id UUID REFERENCES okrs(id) ON DELETE CASCADE,
        PRIMARY KEY (initiative_id, okr_id)
      );
    `);
    
    // Add must_change_password column to users (migration v10)
    await query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN DEFAULT FALSE;
    `);
    
    // Migration v11: Multi-Area Support
    await query(`
      CREATE TABLE IF NOT EXISTS business_areas (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        slug VARCHAR(50) UNIQUE NOT NULL,
        name VARCHAR(150) NOT NULL,
        description TEXT DEFAULT '',
        color VARCHAR(20) DEFAULT '#6366f1',
        icon VARCHAR(50) DEFAULT 'Building2',
        is_active BOOLEAN DEFAULT TRUE,
        display_order INTEGER DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `);
    await query(`
      INSERT INTO business_areas (slug, name, description, color, icon, display_order)
      VALUES 
        ('tfbe', 'Transformación Finanzas', 'Portafolio de iniciativas de Transformación Finanzas BE', '#6366f1', 'TrendingUp', 0),
        ('grc', 'Gestión Riesgos & Controles', 'Portafolio de iniciativas de Gestión de Riesgos y Controles', '#f59e0b', 'ShieldCheck', 1)
      ON CONFLICT (slug) DO NOTHING;
    `);
    await query(`
      CREATE TABLE IF NOT EXISTS user_area_access (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        area_id UUID NOT NULL REFERENCES business_areas(id) ON DELETE CASCADE,
        can_edit BOOLEAN DEFAULT FALSE,
        UNIQUE(user_id, area_id)
      );
    `);
    await query(`
      ALTER TABLE initiatives ADD COLUMN IF NOT EXISTS business_area_id UUID REFERENCES business_areas(id);
    `);
    await query(`
      UPDATE initiatives
      SET business_area_id = (SELECT id FROM business_areas WHERE slug = 'tfbe')
      WHERE business_area_id IS NULL;
    `);
    await query(`
      ALTER TABLE support_items ADD COLUMN IF NOT EXISTS business_area_id UUID REFERENCES business_areas(id);
    `);
    await query(`
      UPDATE support_items
      SET business_area_id = (SELECT id FROM business_areas WHERE slug = 'tfbe')
      WHERE business_area_id IS NULL;
    `);
    await query(`
      CREATE INDEX IF NOT EXISTS idx_initiatives_business_area ON initiatives(business_area_id);
      CREATE INDEX IF NOT EXISTS idx_support_items_business_area ON support_items(business_area_id);
      CREATE INDEX IF NOT EXISTS idx_user_area_access_user ON user_area_access(user_id);
      CREATE INDEX IF NOT EXISTS idx_user_area_access_area ON user_area_access(area_id);
    `);
    
    // Presentations module tables
    await query(`
      CREATE TABLE IF NOT EXISTS presentation_folders (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        name VARCHAR(255) NOT NULL,
        description TEXT DEFAULT '',
        business_area_id UUID REFERENCES business_areas(id) ON DELETE CASCADE,
        created_by UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_pres_folders_area ON presentation_folders(business_area_id);
    `);
    await query(`
      CREATE TABLE IF NOT EXISTS presentation_files (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        folder_id UUID NOT NULL REFERENCES presentation_folders(id) ON DELETE CASCADE,
        original_name VARCHAR(500) NOT NULL,
        mime_type VARCHAR(100),
        size_bytes INTEGER,
        data BYTEA NOT NULL,
        uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_pres_files_folder ON presentation_files(folder_id);
    `);

    // User profile fields (avatar_url, name)
    await query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT DEFAULT '';
      ALTER TABLE users ADD COLUMN IF NOT EXISTS name VARCHAR(255) DEFAULT '';
    `);

    // Ensure partial unique index for main row progress (phase_id IS NULL)
    await query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_weekly_progress_main_row 
      ON weekly_progress (initiative_id, year, week_number) 
      WHERE phase_id IS NULL;
    `);

    console.log('🟢 Database tables ready');
  } catch (err) {
    console.error('❌ Failed to initialize dashboard layout table:', err);
  }
};
initDb();
