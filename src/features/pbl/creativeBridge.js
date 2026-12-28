/**
 * Creative Space <-> PBL Studio Bridge
 *
 * Keeps Creative Space (3D TinkerStudio, Canva Studio, STEAM Simulations, My Universe)
 * 100% independently accessible while allowing a learner inside a PBL project stage to:
 *   1. Launch a Creative Space tool directly with project context & starter template
 *   2. Save their created artifact directly back to the PBL project (zero duplicate upload)
 *   3. Return to their exact PBL project stage and submit the artifact to their Mastery Portfolio.
 */

import { auth } from '../../firebase.js';
function owner() { return auth?.currentUser?.uid || null; }
function launchKey() { return 'spark.pbl.creativeLaunch.v2:' + encodeURIComponent(owner()); }
function artifactKey(programId) { return 'spark.pbl.creativeArtifacts.v2:' + JSON.stringify([owner(), programId]); }


function safeSessionStorage() {
  try { return window.sessionStorage; } catch { return null; }
}

function safeLocalStorage() {
  try { return window.localStorage; } catch { return null; }
}

export function startCreativeLaunch({
  programId,
  programTitle,
  phaseId = null,
  sessionNumber = null,
  sessionTitle = null,
  toolKind = 'tinker',
  starterTemplate = null,
  returnHash = null
}) {
  if (!owner() || !programId) return null;
  const payload = {
    ownerUid: owner(),
    programId,
    programTitle: programTitle || programId,
    phaseId,
    sessionNumber,
    sessionTitle,
    toolKind,
    starterTemplate,
    returnHash: returnHash || `#/pbl/programs/${encodeURIComponent(programId)}/plan`,
    launchedAt: Date.now()
  };
  const ss = safeSessionStorage();
  if (!ss) return null;
  try { ss.setItem(launchKey(), JSON.stringify(payload)); } catch { return null; }
  return payload;
}

export function getActiveCreativeLaunch() {
  const ss = safeSessionStorage();
  if (!owner() || !ss) return null;
  try {
    const raw = ss.getItem(launchKey());
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.ownerUid !== owner() || typeof parsed !== 'object' || !parsed.programId) return null;
    // Expire stale launch sessions after 6 hours
    if (parsed.launchedAt && Date.now() - parsed.launchedAt > 6 * 60 * 60 * 1000) {
      ss.removeItem(launchKey());
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearCreativeLaunch() {
  const ss = safeSessionStorage();
  if (ss) {
    try { ss.removeItem(launchKey()); } catch { /* ignore */ }
  }
}

export function getCreativeArtifacts(programId) {
  if (!owner() || !programId) return [];
  const ls = safeLocalStorage();
  if (!ls) return [];
  try {
    const raw = ls.getItem(`${artifactKey(programId)}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(a => a.ownerUid === owner()) : [];
  } catch {
    return [];
  }
}

export function saveCreativeArtifact({
  programId,
  phaseId = null,
  sessionNumber = null,
  toolKind = 'tinker',
  title,
  summary = '',
  link = '',
  metadata = {}
}) {
  if (!owner() || !programId) return null;
  const artifact = {
    ownerUid: owner(),
    id: `art_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    programId,
    phaseId,
    sessionNumber,
    toolKind,
    title: String(title || 'Creative Space Artifact').trim().slice(0, 140),
    summary: String(summary || '').trim().slice(0, 600),
    link: String(link || '').trim().slice(0, 500),
    metadata: metadata && typeof metadata === 'object' ? metadata : {},
    createdAt: Date.now()
  };

  const existing = getCreativeArtifacts(programId);
  const next = [artifact, ...existing.filter((a) => a.id !== artifact.id)].slice(0, 25);
  const ls = safeLocalStorage();
  if (!ls) return null;
  try { ls.setItem(artifactKey(programId), JSON.stringify(next)); }
  catch { return null; }
  return artifact;
}

export function removeCreativeArtifact(programId, artifactId) {
  if (!owner() || !programId || !artifactId) return [];
  const existing = getCreativeArtifacts(programId);
  const next = existing.filter((a) => a.id !== artifactId);
  const ls = safeLocalStorage();
  if (ls) {
    try { ls.setItem(`${artifactKey(programId)}`, JSON.stringify(next)); } catch { /* ignore */ }
  }
  return next;
}

/**
 * Converts a Creative Space artifact into a Mastery Portfolio evidence item
 * matching src/features/pbl/engine/pblProject.js addEvidence().
 */
export function artifactToPortfolioEvidence(artifact) {
  const kindMap = {
    tinker: 'media',
    canva: 'media',
    urbanHeat: 'data',
    plantLab: 'data',
    balanceLab: 'data',
    microbit: 'code'
  };
  return {
    sourceKey: `${artifact.programId || 'pbl'}:${artifact.phaseId || 'prototype'}:${artifact.toolKind || 'creative'}:${artifact.id || artifact.title}`,
    title: artifact.title,
    kind: kindMap[artifact.toolKind] || 'media',
    body: artifact.summary || `Created in Creative Space (${artifact.toolKind}) for ${artifact.programId}.`,
    link: /^https?:\/\//i.test(artifact.link || '') ? artifact.link : '',
    phase: artifact.phaseId || 'prototype',
    competencies: Array.isArray(artifact.metadata?.competencies) ? artifact.metadata.competencies : []
  };
}
