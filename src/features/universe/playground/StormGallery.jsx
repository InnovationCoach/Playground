import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Share2, Trash2, Users } from 'lucide-react';
import { WIND_DIRS } from './stormModel.js';
import { GALLERY_TAGS, MAX_TAGS, miniMap, rankGallery, shareDraft, tagLabel } from './stormGallery.js';

const STATUS_TEXT = {
  loading: 'Loading the class gallery…',
  unavailable: "The class gallery isn't switched on for your class yet.",
  error: 'The gallery could not load. Try again in a moment.'
};

/** A 9×9 picture of a layout: pad, frames, shelter pods and other parts. */
export function MiniMap({ items, label }) {
  const rows = useMemo(() => miniMap(items), [items]);
  return <div className="sg-map" role="img" aria-label={label}>
    {rows.flat().map((cell, i) => <span key={i} className={`sg-cell is-${cell.kind}${cell.kind === 'frame' && cell.rot % 2 ? ' is-turned' : ''}`} />)}
  </div>;
}

/** Browse the class gallery for this site. Every layout is scored in the viewer's next storm. */
export function StormGallery({ store, site, windFrom, heights, meId, onUseAsA }) {
  const [state, setState] = useState({ status: 'loading', entries: [] });
  const [note, setNote] = useState('');
  const load = useCallback(() => {
    if (!store) return;
    setState((s) => ({ ...s, status: 'loading' }));
    store.list(site).then((r) => setState({ status: r.status, entries: r.entries || [] }));
  }, [store, site]);
  useEffect(() => { load(); }, [load]);
  const cards = useMemo(() => rankGallery(state.entries, { site, windFrom, heights, meId }), [state.entries, site, windFrom, heights, meId]);
  const wind = WIND_DIRS[windFrom]?.word || 'north';

  const removeMine = async () => {
    const r = await store.remove(site);
    setNote(r.status === 'ok' ? 'Your layout was taken out of the gallery.' : 'That did not work. Try again.');
    load();
  };

  return <section className="sg-gallery" aria-labelledby="sg-title">
    <div className="sg-head">
      <h3 id="sg-title"><Users size={15} aria-hidden="true" /> Class gallery</h3>
      <button type="button" className="su-icon" onClick={load} aria-label="Refresh the gallery"><RefreshCw size={14} aria-hidden="true" /></button>
    </div>
    <p className="sg-intro">Every layout is tested in <strong>your</strong> next storm, from the {wind}, so the scores are a fair test. Layouts with storm shelter pods come first; the others get a base score.</p>
    {state.status !== 'ok' && <p className="sg-status" role="status">{STATUS_TEXT[state.status]}</p>}
    {state.status === 'ok' && !cards.length && <p className="sg-status" role="status">Nobody has shared a layout here yet. Run a storm and be the first.</p>}
    {note && <p className="sg-status" role="status">{note}</p>}
    <ol className="sg-list">
      {cards.map((card, i) => <li key={card.id} className={`sg-card${card.mine ? ' is-mine' : ''}`}>
        <MiniMap items={card.items} label={`${card.authorName}'s layout: ${card.parts} parts, ${card.frames} storm frames, ${card.pods} shelter pods`} />
        <div className="sg-info">
          <div className="sg-row"><strong>{i + 1}. {card.mine ? 'Your layout' : card.authorName}</strong>{card.sample && <span className="sg-badge">Sample</span>}</div>
          <div className="sg-score">{card.scoreLabel}: <b>{card.score ?? '–'}</b> in your next storm</div>
          {card.worst && <div className="sg-worst">Hardest hit: {card.worst.name} {card.worst.damage}%</div>}
          {card.tags?.length > 0 && <ul className="sg-tags">{card.tags.map((t) => <li key={t}>{tagLabel(t)}</li>)}</ul>}
          {card.mine
            ? <button type="button" className="su-btn" onClick={removeMine}><Trash2 size={13} aria-hidden="true" /> Take mine out</button>
            : <button type="button" className="su-btn" onClick={() => onUseAsA(card)}>Use as Layout A</button>}
        </div>
      </li>)}
    </ol>
  </section>;
}

/** After a storm: share the layout that faced it, with up to 2 "what I tried" tags. */
export function ShareToGallery({ store, planetId, site, items, storm }) {
  const [tags, setTags] = useState([]);
  const [status, setStatus] = useState('idle');
  const toggle = (id) => setTags((t) => (t.includes(id) ? t.filter((x) => x !== id) : t.length < MAX_TAGS ? [...t, id] : t));
  const share = async () => {
    const draft = shareDraft({ planetId, site, items, tags, storm });
    if (!draft) { setStatus('empty'); return; }
    setStatus('sharing');
    const r = await store.share(draft);
    setStatus(r.status === 'ok' ? 'shared' : r.status);
  };
  const text = {
    shared: 'Shared to the class gallery. Sharing again replaces it.',
    unavailable: "The class gallery isn't switched on for your class yet.",
    error: 'Sharing did not work. Try again.',
    empty: 'There is nothing to share yet.'
  }[status];
  return <fieldset className="sg-share">
    <legend>Share with your class</legend>
    <p>What did you try? Pick up to {MAX_TAGS}.</p>
    <div className="sg-tag-pick">
      {GALLERY_TAGS.map((t) => <button key={t.id} type="button" className={`sg-tag${tags.includes(t.id) ? ' is-on' : ''}`} aria-pressed={tags.includes(t.id)}
        disabled={!tags.includes(t.id) && tags.length >= MAX_TAGS} onClick={() => toggle(t.id)}>{t.label}</button>)}
    </div>
    <button type="button" className="su-btn" onClick={share} disabled={status === 'sharing'}><Share2 size={14} aria-hidden="true" /> {status === 'shared' ? 'Share again' : 'Share this layout'}</button>
    {text && <p className="sg-status" role="status">{text}</p>}
  </fieldset>;
}
