import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import manifest from '../../src/features/universe/playground/story/art-manifest.json';
import { CHARACTER_ART } from '../../src/features/universe/playground/story/storyArt.js';
import { manifestProblems, releaseBlockers } from '../../src/features/universe/playground/story/artManifest.js';

// Phase 2 review page: read-only. Approvals are recorded in art-manifest.json, not here.
const KIND_LABEL = { portrait: 'Character portraits', scene: 'Mood backgrounds', panel: 'Story panels', sheet: 'Character sheets (reference only)' };
const KINDS = ['sheet', 'portrait', 'scene', 'panel'];

function Field({ label, value }) {
  return <><dt>{label}</dt><dd>{value ? value : <span className="ar-missing">not recorded</span>}</dd></>;
}

function AssetCard({ a }) {
  const ch = a.character ? CHARACTER_ART[a.character] : null;
  const src = a.kind === 'sheet' ? null : a.file;
  return (
    <article className="ar-card" style={{ '--c': ch?.color }}>
      {src ? <img src={src} alt="" loading="lazy" /> : <p className="ar-note">Sheets are kept in {a.file} and are not served by the app.</p>}
      <div className="ar-head">
        <strong>{ch ? `${ch.heroName} · ${ch.roleTitle}` : a.mood ? `Mood: ${a.mood}` : a.id}</strong>
        <span className={`ar-pill is-${a.reviewStatus}`}>{a.reviewStatus}</span>
      </div>
      {ch && <span className="ar-tag">{ch.tagline}</span>}
      <dl>
        <Field label="File" value={a.file} />
        <Field label="Made by" value={a.generatedBy && `${a.generatedBy}, ${a.generatedAt || 'date unknown'}`} />
        <Field label="Model" value={a.model} />
        <Field label="Prompt" value={a.prompt} />
        {a.reviewStatus === 'approved' && <Field label="Approved" value={a.approvedBy && `${a.approvedBy}, ${a.approvedAt}`} />}
      </dl>
      {a.notes && <p className="ar-note">{a.notes}</p>}
    </article>
  );
}

function Review() {
  const [status, setStatus] = useState('all');
  const problems = manifestProblems(manifest);
  const blockers = releaseBlockers(manifest);
  const shown = manifest.assets.filter((a) => status === 'all' || a.reviewStatus === status);
  const count = (s) => manifest.assets.filter((a) => a.reviewStatus === s).length;
  return (
    <main className="ar">
      <h1>Comic art review</h1>
      <p className="ar-sub">Phase 2 gate: Mani approves the cast and the style. Rules and the cast are in docs/UNIVERSE-COMIC-CHARACTER-BIBLE.md. Every crew role shows its hero portrait, whoever holds it; portraits are never likenesses of real children.</p>
      <div className="ar-sum">
        <span className={`ar-chip ${blockers.length ? 'is-block' : 'is-ok'}`}>{blockers.length ? `${blockers.length} images not approved yet` : 'All shipped art approved'}</span>
        <div className="ar-filters" role="group" aria-label="Filter by review status">
          {['all', 'pending', 'approved', 'rejected'].map((s) => (
            <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)}>
              {s === 'all' ? `All (${manifest.assets.length})` : `${s[0].toUpperCase()}${s.slice(1)} (${count(s)})`}
            </button>
          ))}
        </div>
      </div>
      {problems.length > 0 && <div className="ar-problems"><strong>Manifest problems</strong><ul>{problems.map((p) => <li key={p}>{p}</li>)}</ul></div>}
      {KINDS.map((k) => {
        const items = shown.filter((a) => a.kind === k);
        if (!items.length) return null;
        return (
          <section key={k}>
            <h2>{KIND_LABEL[k]} ({items.length})</h2>
            <div className={`ar-grid${k === 'portrait' ? '' : ' is-wide'}`}>{items.map((a) => <AssetCard key={a.id} a={a} />)}</div>
          </section>
        );
      })}
    </main>
  );
}

createRoot(document.getElementById('root')).render(<Review />);
