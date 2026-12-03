import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

interface SubjectRow {
  id: string;
  name: string;
  code: string;
  attended: number;
  total: number;
  updated_at: number;
}

interface SubjectDto {
  id: string;
  name: string;
  code: string;
  attended: number;
  total: number;
  updatedAt: number;
}

const PORT = 3000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const clientCache = new Map<string, SupabaseClient>();
let verifiedClientKey: string | null = null;

function sanitizeEnvValue(value: string | undefined): string {
  if (!value) return '';
  return value.trim().replace(/^["']|["']$/g, '').trim();
}

function isPlaceholder(value: string): boolean {
  const lower = value.toLowerCase();
  return (
    !value ||
    lower.startsWith('my_') ||
    lower.startsWith('your_') ||
    lower.includes('your-project') ||
    lower.includes('example')
  );
}

function getOrCreateClient(origin: string, key: string): { cacheKey: string; client: SupabaseClient } {
  const cacheKey = `${origin}:${key}`;
  const existing = clientCache.get(cacheKey);
  if (existing) return { cacheKey, client: existing };

  const client = createClient(origin, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  clientCache.set(cacheKey, client);
  return { cacheKey, client };
}

function getSupabaseCandidates(): Array<{ cacheKey: string; client: SupabaseClient }> {
  const url = sanitizeEnvValue(process.env.SUPABASE_URL);
  if (isPlaceholder(url)) {
    return [];
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    return [];
  }

  if (parsedUrl.protocol !== 'https:') {
    return [];
  }

  const keys: string[] = [];
  const serviceKey = sanitizeEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const anonKey = sanitizeEnvValue(process.env.SUPABASE_ANON_KEY);

  if (!isPlaceholder(serviceKey)) keys.push(serviceKey);
  if (!isPlaceholder(anonKey) && anonKey !== serviceKey) keys.push(anonKey);

  return keys.map((key) => getOrCreateClient(parsedUrl.origin, key));
}

function getSupabaseClient(): SupabaseClient | null {
  const candidates = getSupabaseCandidates();
  if (candidates.length === 0) return null;
  if (verifiedClientKey) {
    const matched = candidates.find((c) => c.cacheKey === verifiedClientKey);
    if (matched) return matched.client;
  }
  return candidates[0].client;
}

function mapRowToDto(row: SubjectRow): SubjectDto {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    attended: row.attended,
    total: row.total,
    updatedAt: Number(row.updated_at) || Date.now(),
  };
}

function isValidSubjectId(id: unknown): id is string {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= 64 &&
    /^[a-zA-Z0-9_-]+$/.test(id)
  );
}

function validateSubjectInput(
  body: unknown
): { ok: true; data: { name: string; code: string; attended: number; total: number } } | { ok: false; error: string } {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, error: 'Invalid request payload.' };
  }

  const record = body as Record<string, unknown>;
  const rawName = typeof record.name === 'string' ? record.name.trim() : '';
  const rawCode = typeof record.code === 'string' ? record.code.trim().toUpperCase() : '';
  const attended = record.attended;
  const total = record.total;

  if (!rawName || rawName.length > 80) {
    return { ok: false, error: 'Subject name must be between 1 and 80 characters.' };
  }
  if (!rawCode || rawCode.length > 24) {
    return { ok: false, error: 'Subject code must be between 1 and 24 characters.' };
  }
  if (typeof attended !== 'number' || !Number.isInteger(attended) || attended < 0 || attended > 10000) {
    return { ok: false, error: 'Classes attended must be a whole number of 0 or more.' };
  }
  if (typeof total !== 'number' || !Number.isInteger(total) || total < 0 || total > 10000) {
    return { ok: false, error: 'Total classes conducted must be a whole number of 0 or more.' };
  }
  if (attended > total) {
    return { ok: false, error: 'Classes attended cannot exceed total classes conducted.' };
  }

  return {
    ok: true,
    data: {
      name: rawName,
      code: rawCode,
      attended,
      total,
    },
  };
}

function classifySupabaseError(
  err: { code?: string; message?: string; status?: number } | null | undefined,
  fallback: string
): { status: number; message: string; reason: string } {
  const code = err?.code || '';
  const msg = (err?.message || '').toLowerCase();

  if (
    code === 'PGRST205' ||
    code === '42P01' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist')
  ) {
    return {
      status: 503,
      reason: 'TABLE_MISSING',
      message: 'The "subjects" table was not found in Supabase. Run the SQL from supabase/schema.sql in your Supabase SQL Editor.',
    };
  }
  if (code === '42501' || msg.includes('row-level security')) {
    return {
      status: 403,
      reason: 'RLS_BLOCKED',
      message: 'Supabase Row Level Security blocked this request. Set SUPABASE_SERVICE_ROLE_KEY in Secrets.',
    };
  }
  if (
    msg.includes('invalid api key') ||
    msg.includes('jwt') ||
    err?.status === 401 ||
    err?.status === 403
  ) {
    return {
      status: 502,
      reason: 'INVALID_CREDENTIALS',
      message: 'Supabase API key was rejected. Check that SUPABASE_URL (https://<project-ref>.supabase.co) and SUPABASE_SERVICE_ROLE_KEY match the same Supabase project in Secrets.',
    };
  }
  if (
    msg.includes('fetch failed') ||
    msg.includes('enotfound') ||
    msg.includes('econnrefused') ||
    msg.includes('timed out')
  ) {
    return {
      status: 502,
      reason: 'NETWORK_ERROR',
      message: 'Could not reach Supabase from the server. Verify SUPABASE_URL in Secrets.',
    };
  }

  return {
    status: 502,
    reason: code || 'UPSTREAM_ERROR',
    message: fallback,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/subjects', async (_req: Request, res: Response) => {
    const candidates = getSupabaseCandidates();
    if (candidates.length === 0) {
      verifiedClientKey = null;
      return res.json({ configured: false, subjects: [] });
    }

    let lastError: { code?: string; message?: string; status?: number } | null = null;

    for (const candidate of candidates) {
      try {
        const { data, error } = await candidate.client
          .from('subjects')
          .select('id, name, code, attended, total, updated_at')
          .order('updated_at', { ascending: false });

        if (!error) {
          verifiedClientKey = candidate.cacheKey;
          const subjects = (data as SubjectRow[] | null)?.map(mapRowToDto) ?? [];
          return res.json({ configured: true, subjects });
        }

        lastError = error;
        const msg = (error.message || '').toLowerCase();
        if (!msg.includes('invalid api key') && !msg.includes('jwt')) {
          break;
        }
      } catch (err) {
        lastError = { message: err instanceof Error ? err.message : 'Unexpected error' };
      }
    }

    verifiedClientKey = null;
    const classified = classifySupabaseError(lastError, 'Unable to load subjects from Supabase.');
    console.warn(`Supabase sync unavailable (${classified.reason}): ${classified.message}`);
    return res.json({
      configured: false,
      subjects: [],
      warning: classified.message,
      reason: classified.reason,
    });
  });

  app.post('/api/subjects', async (req: Request, res: Response) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return res.status(503).json({ error: 'Supabase is not configured.' });
    }

    const validation = validateSubjectInput(req.body);
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    const bodyRecord = req.body as Record<string, unknown>;
    const id = isValidSubjectId(bodyRecord.id) ? bodyRecord.id : crypto.randomUUID();
    const updatedAt = Date.now();

    try {
      const { data, error } = await supabase
        .from('subjects')
        .insert({
          id,
          name: validation.data.name,
          code: validation.data.code,
          attended: validation.data.attended,
          total: validation.data.total,
          updated_at: updatedAt,
        })
        .select('id, name, code, attended, total, updated_at')
        .single();

      if (error || !data) {
        const classified = classifySupabaseError(error, 'Unable to create subject in Supabase.');
        console.warn(`Supabase insert warning (${classified.reason}):`, error?.message ?? '');
        return res.status(classified.status).json({ error: classified.message, reason: classified.reason });
      }

      return res.status(201).json({ subject: mapRowToDto(data as SubjectRow) });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const classified = classifySupabaseError({ message: msg }, 'Unable to create subject in Supabase.');
      console.warn(`Supabase insert warning (${classified.reason}):`, msg);
      return res.status(classified.status).json({ error: classified.message, reason: classified.reason });
    }
  });

  app.patch('/api/subjects/:id', async (req: Request, res: Response) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return res.status(503).json({ error: 'Supabase is not configured.' });
    }

    const id = req.params.id;
    if (!isValidSubjectId(id)) {
      return res.status(400).json({ error: 'Invalid subject identifier.' });
    }

    const validation = validateSubjectInput(req.body);
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    const updatedAt = Date.now();

    try {
      const { data, error } = await supabase
        .from('subjects')
        .update({
          name: validation.data.name,
          code: validation.data.code,
          attended: validation.data.attended,
          total: validation.data.total,
          updated_at: updatedAt,
        })
        .eq('id', id)
        .select('id, name, code, attended, total, updated_at')
        .maybeSingle();

      if (error) {
        const classified = classifySupabaseError(error, 'Unable to update subject in Supabase.');
        console.warn(`Supabase update warning (${classified.reason}):`, error.message);
        return res.status(classified.status).json({ error: classified.message, reason: classified.reason });
      }
      if (!data) {
        return res.status(404).json({ error: 'Subject not found.' });
      }

      return res.json({ subject: mapRowToDto(data as SubjectRow) });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const classified = classifySupabaseError({ message: msg }, 'Unable to update subject in Supabase.');
      console.warn(`Supabase update warning (${classified.reason}):`, msg);
      return res.status(classified.status).json({ error: classified.message, reason: classified.reason });
    }
  });

  app.delete('/api/subjects/:id', async (req: Request, res: Response) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return res.status(503).json({ error: 'Supabase is not configured.' });
    }

    const id = req.params.id;
    if (!isValidSubjectId(id)) {
      return res.status(400).json({ error: 'Invalid subject identifier.' });
    }

    try {
      const { error } = await supabase.from('subjects').delete().eq('id', id);
      if (error) {
        const classified = classifySupabaseError(error, 'Unable to delete subject from Supabase.');
        console.warn(`Supabase delete warning (${classified.reason}):`, error.message);
        return res.status(classified.status).json({ error: classified.message, reason: classified.reason });
      }

      return res.json({ deletedId: id });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const classified = classifySupabaseError({ message: msg }, 'Unable to delete subject from Supabase.');
      console.warn(`Supabase delete warning (${classified.reason}):`, msg);
      return res.status(classified.status).json({ error: classified.message, reason: classified.reason });
    }
  });

  app.post('/api/subjects/replace', async (req: Request, res: Response) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return res.status(503).json({ error: 'Supabase is not configured.' });
    }

    const body = req.body as { subjects?: unknown };
    if (!body || !Array.isArray(body.subjects) || body.subjects.length > 100) {
      return res.status(400).json({ error: 'Subjects must be an array of at most 100 items.' });
    }

    const rows: SubjectRow[] = [];
    for (const item of body.subjects) {
      const validation = validateSubjectInput(item);
      if (!validation.ok) {
        return res.status(400).json({ error: validation.error });
      }
      const record = item as Record<string, unknown>;
      const id = isValidSubjectId(record.id) ? record.id : crypto.randomUUID();
      const updatedAt =
        typeof record.updatedAt === 'number' && Number.isFinite(record.updatedAt)
          ? Math.trunc(record.updatedAt)
          : Date.now();

      rows.push({
        id,
        name: validation.data.name,
        code: validation.data.code,
        attended: validation.data.attended,
        total: validation.data.total,
        updated_at: updatedAt,
      });
    }

    try {
      const { error: deleteError } = await supabase
        .from('subjects')
        .delete()
        .neq('id', '');

      if (deleteError) {
        const classified = classifySupabaseError(deleteError, 'Unable to replace subjects in Supabase.');
        console.warn(`Supabase clear warning (${classified.reason}):`, deleteError.message);
        return res.status(classified.status).json({ error: classified.message, reason: classified.reason });
      }

      if (rows.length > 0) {
        const { error: insertError } = await supabase.from('subjects').insert(rows);
        if (insertError) {
          const classified = classifySupabaseError(insertError, 'Unable to insert subjects into Supabase.');
          console.warn(`Supabase bulk insert warning (${classified.reason}):`, insertError.message);
          return res.status(classified.status).json({ error: classified.message, reason: classified.reason });
        }
      }

      return res.json({ subjects: rows.map(mapRowToDto) });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const classified = classifySupabaseError({ message: msg }, 'Unable to replace subjects in Supabase.');
      console.warn(`Supabase replace warning (${classified.reason}):`, msg);
      return res.status(classified.status).json({ error: classified.message, reason: classified.reason });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
