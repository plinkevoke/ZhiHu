import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DOCUMENTS_DIR || path.join(__dirname, 'data', 'documents');

const ID_PATTERN = /^[a-zA-Z0-9_-]{1,100}$/;

async function ensureDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

function docPath(id) {
  return path.join(DATA_DIR, `${id}.json`);
}

function isValidId(id) {
  return typeof id === 'string' && ID_PATTERN.test(id);
}

function error(res, status, code, message, retryable = false) {
  return res.status(status).json({ error: { code, message, details: null, retryable } });
}

function normalizeParagraphs(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((p) => p && typeof p.id === 'string' && typeof p.text === 'string')
    .map((p) => ({ id: p.id, text: p.text }));
}

const router = Router();

// POST /api/documents —— 新建（或按给定 id 保存）
router.post('/', async (req, res) => {
  const body = req.body || {};
  if (typeof body.title !== 'string' || body.title.trim().length === 0) {
    return error(res, 400, 'INVALID_INPUT', 'title 不能为空');
  }
  if (body.id !== undefined && !isValidId(body.id)) {
    return error(res, 400, 'INVALID_INPUT', 'id 只能是字母、数字、下划线或连字符，且不超过 100 字');
  }

  const now = new Date().toISOString();
  const document = {
    id: body.id && isValidId(body.id) ? body.id : randomUUID(),
    title: body.title.trim(),
    kicker: typeof body.kicker === 'string' ? body.kicker : '',
    paragraphs: normalizeParagraphs(body.paragraphs),
    createdAt: now,
    updatedAt: now,
  };

  try {
    await ensureDir();
    await fs.writeFile(docPath(document.id), JSON.stringify(document, null, 2), 'utf8');
  } catch (err) {
    console.error('[bff] documents write error:', err);
    return error(res, 500, 'INTERNAL_ERROR', '文档保存失败');
  }

  return res.status(201).json({ id: document.id, updatedAt: document.updatedAt });
});

// GET /api/documents/:id
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) {
    return error(res, 400, 'INVALID_INPUT', '文档 id 不合法');
  }
  try {
    const raw = await fs.readFile(docPath(id), 'utf8');
    return res.json(JSON.parse(raw));
  } catch (err) {
    if (err?.code === 'ENOENT') {
      return error(res, 404, 'DOCUMENT_NOT_FOUND', `文档不存在：${id}`);
    }
    console.error('[bff] documents read error:', err);
    return error(res, 500, 'INTERNAL_ERROR', '文档读取失败');
  }
});

// PUT /api/documents/:id —— 全量更新，支持乐观锁
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) {
    return error(res, 400, 'INVALID_INPUT', '文档 id 不合法');
  }
  const body = req.body || {};
  if (typeof body.title !== 'string' || body.title.trim().length === 0) {
    return error(res, 400, 'INVALID_INPUT', 'title 不能为空');
  }

  let existing = null;
  try {
    const raw = await fs.readFile(docPath(id), 'utf8');
    existing = JSON.parse(raw);
  } catch (err) {
    if (err?.code === 'ENOENT') {
      return error(res, 404, 'DOCUMENT_NOT_FOUND', `文档不存在：${id}`);
    }
    console.error('[bff] documents read error:', err);
    return error(res, 500, 'INTERNAL_ERROR', '文档读取失败');
  }

  if (body.updatedAt && body.updatedAt !== existing.updatedAt) {
    return error(res, 409, 'DOCUMENT_CONFLICT', '文档已被修改，请刷新后重试', true);
  }

  const now = new Date().toISOString();
  const updated = {
    ...existing,
    title: body.title.trim(),
    kicker: typeof body.kicker === 'string' ? body.kicker : existing.kicker,
    paragraphs: normalizeParagraphs(body.paragraphs),
    updatedAt: now,
  };

  try {
    await ensureDir();
    await fs.writeFile(docPath(id), JSON.stringify(updated, null, 2), 'utf8');
  } catch (err) {
    console.error('[bff] documents write error:', err);
    return error(res, 500, 'INTERNAL_ERROR', '文档保存失败');
  }

  return res.json({ id: updated.id, updatedAt: updated.updatedAt });
});

export default router;
