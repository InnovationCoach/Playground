/**
 * Shared Portfolio Maker & Competency Bridge for PBL Programs.
 *
 * Ensures EVERY learner entry saved from a PBL stage, embedded lab, toolkit,
 * session checklist, or multi-modal submission maps cleanly into one of the
 * 7 canonical Portfolio Maker stages (`#/journey`) with valid school
 * competencies attached.
 */
import { PHASES } from '../content/pblModel.js';
import { competencyById } from '../content/competencies.js';
import { resolveCompetencyId } from './catalog.js';

export const PORTFOLIO_PHASE_IDS = PHASES.map((p) => p.id);

const PHASE_BY_ID = Object.fromEntries(PHASES.map((p) => [p.id, p]));

/**
 * Maps any program stage object or stage id (including `showcase`, `reflect`,
 * or Solar Motion's `stage-1-discover-define` .. `stage-8-reflection-portfolio`)
 * to one of the 7 canonical Portfolio Maker stages.
 */
export function resolvePortfolioPhase(phaseOrId) {
  const raw = typeof phaseOrId === 'object' && phaseOrId !== null
    ? (phaseOrId.portfolioPhaseId || phaseOrId.id || phaseOrId.phaseId || '')
    : (phaseOrId || '');
  const key = String(raw).trim().toLowerCase();

  if (PORTFOLIO_PHASE_IDS.includes(key)) return key;
  if (!key) return 'explore';

  if (['showcase', 'reflect', 'reflection', 'exhibit', 'exhibition', 'pitch'].includes(key)) return 'share';
  if (/stage[-_]?8/.test(key)) return 'share';
  if (/stage[-_]?1/.test(key)) return 'explore';
  if (/stage[-_]?2/.test(key)) return 'empathise';
  if (/stage[-_]?3/.test(key)) return 'define';
  if (/stage[-_]?4/.test(key)) return 'ideate';
  if (/stage[-_]?5/.test(key)) return 'prototype';
  if (/stage[-_]?[67]/.test(key)) return 'test';

  if (key.includes('empathis') || key.includes('empathiz')) return 'empathise';
  if (key.includes('prototype') || key.includes('build')) return 'prototype';
  if (key.includes('define')) return 'define';
  if (key.includes('ideat') || key.includes('design')) return 'ideate';
  if (key.includes('test') || key.includes('validat') || key.includes('evaluat')) return 'test';
  if (key.includes('share') || key.includes('showcase') || key.includes('reflect') || key.includes('present')) return 'share';
  if (key.includes('explore') || key.includes('discover')) return 'explore';

  return 'explore';
}

function normaliseCompetencyList(list = []) {
  const out = [];
  const seen = new Set();
  for (const raw of list) {
    if (typeof raw !== 'string') continue;
    const id = resolveCompetencyId(raw) || (competencyById(raw) ? raw : null);
    if (id && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/**
 * Resolves valid school competency IDs for any stage/session entry.
 * Always falls back to the mapped Portfolio Maker stage's core competencies so
 * entries are never saved without competencies attached.
 */
export function resolveStageCompetencies({ phase = null, session = null, explicitCompetencies = [] } = {}) {
  const candidates = [];

  if (Array.isArray(explicitCompetencies) && explicitCompetencies.length > 0) {
    candidates.push(...explicitCompetencies);
  }
  if (Array.isArray(session?.evidenceToCollect?.targetCompetencies)) {
    candidates.push(...session.evidenceToCollect.targetCompetencies);
  }
  if (Array.isArray(phase?.competencies)) {
    candidates.push(...phase.competencies);
  }
  if (Array.isArray(phase?.sessions)) {
    for (const s of phase.sessions) {
      if (Array.isArray(s?.evidenceToCollect?.targetCompetencies)) {
        candidates.push(...s.evidenceToCollect.targetCompetencies);
      }
    }
  }

  const valid = normaliseCompetencyList(candidates);
  if (valid.length > 0) return valid.slice(0, 8);

  const fallbackPhaseId = resolvePortfolioPhase(phase || session?.phaseId);
  const fallback = PHASE_BY_ID[fallbackPhaseId]?.competencies || PHASES[0].competencies;
  return normaliseCompetencyList(fallback).slice(0, 8);
}

/**
 * Cleans template strings (e.g. "Brief: [Problem & Driving Question] | Criteria (3)")
 * into crisp, teen-friendly deliverable labels with zero raw brackets or pipes.
 */
export function cleanDeliverableLabels(list = []) {
  const out = [];
  const seen = new Set();
  for (const raw of list || []) {
    const parts = String(raw || '').split('|');
    for (const part of parts) {
      const cleaned = part
        .replace(/:\s*\[[^\]]*\]/g, '')
        .replace(/\[[^\]]*\]/g, '')
        .replace(/\s*\([^)]*ONE only[^)]*\)/gi, '')
        .replace(/[:–-]\s*$/, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
      const key = cleaned.toLowerCase();
      if (cleaned && !seen.has(key)) {
        seen.add(key);
        out.push(cleaned);
      }
    }
  }
  return out;
}

/**
 * Builds a normalized Portfolio Maker evidence item guaranteed to carry a
 * canonical `phase` and non-empty valid `competencies` array.
 */
export function buildPortfolioEntry({
  program,
  phase = null,
  session = null,
  title,
  kind = 'note',
  body = '',
  link = '',
  sourceKey = '',
  competencies = []
}) {
  const rawPhaseId = phase?.id || phase?.phaseId || session?.phaseId || 'explore';
  return {
    sourceKey: sourceKey || `${program?.id || 'pbl'}:${rawPhaseId}:${kind}`,
    phase: resolvePortfolioPhase(phase || session?.phaseId),
    kind,
    title: String(title || `${phase?.title || session?.title || 'Stage'} Evidence`).trim().slice(0, 120),
    body: String(body || '').trim(),
    link: String(link || '').trim(),
    competencies: resolveStageCompetencies({ phase, session, explicitCompetencies: competencies }),
    ...(program?.id ? { programId: String(program.id).slice(0, 80) } : {}),
    ...(program?.title ? { programTitle: String(program.title).slice(0, 140) } : {})
  };
}
