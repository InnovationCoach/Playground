/**
 * The learner's own portfolio: their work first, editing in a panel
 * at the side. Settings, uploads, audiences and approvals are the same code and the same
 * rules as before (features/personalization); only the layout is new.
 *
 * "See it as" anyone else shows what is saved, not an unsaved draft, because the saved
 * version is what those people would open.
 */
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Box, Code2, Eye, FileText, Link as LinkIcon, Lock, Mic, Pencil, Plus, Users, X } from 'lucide-react';
import { hrefFor } from '../../app/routes.js';
import { loadSignals } from '../dashboard/dashboardModel.js';
import { deviceStorage, useCloudProject, useDashboardPrefs } from '../dashboard/dashboardStore.js';
import { newerProject } from '../dashboard/useNextAction.js';
import '../lowerSecondary/lowerSecondary.css';
import { MediaImage, MediaVideo, mediaKind } from '../media/MediaViewer.jsx';
import { readiness } from '../pbl/engine/pblProject.js';
import { PHASES } from '../pbl/content/pblModel.js';
import { CompetencyChips } from '../pbl/ProjectJourney.jsx';
import { Feedback, SettingsEditor, WorkEditor } from '../personalization/Personalization.jsx';
import { AUDIENCES, BACKGROUNDS, KINDS, PALETTES, previewItems, safeProjectLink } from '../personalization/personalizationModel.js';
import { usePersonalization } from '../personalization/usePersonalization.js';
import campus from './art/campus.webp?url&no-inline';
import { useSkylineText } from './skylineText.js';
import './skyline.css';
import './skylinePages.css';
import './skylineDark.css';

const TILE = { code: Code2, model: Box, writing: FileText, recording: Mic, image: FileText };

/** The learner's own heading; a new portfolio's stock heading becomes their name. */
export const headingOf = (portfolio, name, x) => {
  const own = portfolio.heading?.trim();
  return own && own !== 'My portfolio' ? own : name ? x('portfolioOf', { name }) : own || 'My portfolio';
};

export function sharedWith(audiences, x) {
  const who = audiences.map((id) => x(`who${id}`));
  if (!who.length) return x('privateOnly');
  return x('sharedWith', { who: who.length > 1 ? x('and', { list: who.slice(0, -1).join(', '), last: who.at(-1) }) : who[0] });
}

function Work({ item, owner, onEdit }) {
  const x = useSkylineText();
  let link = ''; try { link = safeProjectLink(item.link); } catch { /* an unsafe link is never shown */ }
  const Tile = TILE[item.kind] || FileText, url = item.media?.url;
  const video = item.kind === 'recording' && url && mediaKind(item.media) === 'video';
  const Who = item.audiences.length ? Users : Lock;
  return <li className="sky-piece" data-kind={item.kind}>
    <div className="sky-piece-top">
      {item.kind === 'image' && url ? <MediaImage src={url} alt={item.title} />
        : video ? <MediaVideo src={url} title={item.title} />
          : item.kind === 'code' && item.body ? <pre tabIndex={0} aria-label={item.title}><code>{item.body}</code></pre>
            : item.kind === 'writing' && item.body ? <p className="sky-piece-words" tabIndex={0}>{item.body}</p>
              : <span className="sky-piece-tile"><Tile size={44} aria-hidden="true" /></span>}
    </div>
    <div className="sky-piece-copy">
      <p className="sky-soft">{KINDS[item.kind]}</p>
      <h3>{item.title}</h3>
      {item.body && !['code', 'writing'].includes(item.kind) && <p className="sky-piece-body">{item.body}</p>}
      {item.kind === 'recording' && url && !video && <audio controls preload="metadata" src={url} aria-label={item.title} />}
      {['model', 'code', 'writing'].includes(item.kind) && url && <a className="sky-link" href={url} download={item.media.name}>Download {item.media.name}</a>}
      {link && <a className="sky-link" href={link} target="_blank" rel="noopener noreferrer">Open project link ↗<span className="ls-sr"> {item.title}</span></a>}
      {owner && <div className="sky-piece-foot"><span className="sky-soft"><Who size={17} aria-hidden="true" />{sharedWith(item.audiences, x)}</span>
        <button type="button" className="sky-link" onClick={(e) => onEdit(item, e.currentTarget)}>{x('editWork')}<span className="ls-sr"> {item.title}</span></button></div>}
    </div>
  </li>;
}

/** Editing. Closing with half-typed work or a running recording asks first; saved settings changes stay as a draft. */
function EditPanel({ space, uid, start, changed, onClose }) {
  const x = useSkylineText();
  const [tab, setTab] = useState(start.tab), [work, setWork] = useState({ dirty: false, recording: false }), [asking, setAsking] = useState(false);
  const panel = useRef(null), heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const close = () => (work.dirty || work.recording ? setAsking(true) : onClose());
  const closing = useRef(close); closing.current = close;
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !e.defaultPrevented) closing.current(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  /** Tab stays in the panel; the page behind it is inert and the menu is reached by closing. */
  const keepInside = (e) => {
    if (e.key !== 'Tab') return;
    const stops = [...panel.current.querySelectorAll('a[href], button, input, select, textarea, audio, video')].filter((el) => !el.disabled && !el.closest('fieldset:disabled') && el.offsetParent !== null);
    if (!stops.length) return;
    const first = stops[0], last = stops.at(-1);
    if (e.shiftKey && (document.activeElement === first || document.activeElement === heading.current)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  return <div className="sky-drawer">
    <div className="sky-scrim" onClick={close} aria-hidden="true" />
    <section ref={panel} className="sky-panel" role="dialog" aria-modal="true" aria-labelledby="sky-edit" onKeyDown={keepInside}>
      <div className="sky-panel-head"><h2 id="sky-edit" ref={heading} tabIndex={-1}>{x('editPortfolio')}</h2><button type="button" className="sky-round" aria-label={x('close')} onClick={close}><X size={22} aria-hidden="true" /></button></div>
      <div className="sky-switcher" role="group" aria-label={x('editPortfolio')}>
        {[['look', 'tabIntro'], ['work', 'tabWork']].map(([id, label]) => <button key={id} type="button" aria-pressed={tab === id} disabled={work.recording && tab !== id} onClick={() => setTab(id)}>{x(label)}</button>)}
      </div>
      <div className="sky-panel-body lp-owner">
        <Feedback space={space} />
        <div hidden={tab !== 'look'}><SettingsEditor space={space} uid={uid} surfaceKey="portfolio" hideActions /></div>
        <div hidden={tab !== 'work'}><WorkEditor space={space} uid={uid} compact startWith={start.item} adding={start.adding} onState={setWork} /></div>
      </div>
      <div className="sky-panel-foot">
        {asking && <div className="sky-ask" role="alert"><p>This work isn’t saved yet.</p><div><button type="button" className="sky-solid" onClick={() => setAsking(false)}>Keep editing</button><button type="button" className="sky-plain" onClick={onClose}>Close without saving</button></div></div>}
        <p className="sky-soft"><Lock size={18} aria-hidden="true" />{x('neverShown')}</p>
        {tab === 'look' && <div className="sky-panel-actions">
          <button type="button" className="sky-solid" disabled={space.busy || !changed} onClick={space.save}>{space.busy ? 'Saving…' : 'Save'}<span className="ls-sr"> introduction</span></button>
          <button type="button" className="sky-plain" disabled={space.busy || !space.history.length} onClick={space.undo}>Undo<span className="ls-sr"> last change</span></button>
          <button type="button" className="sky-plain" disabled={space.busy || !changed} onClick={space.discard}>Discard<span className="ls-sr"> unsaved changes</span></button>
        </div>}
      </div>
    </section>
  </div>;
}

function Ready({ uid }) {
  const x = useSkylineText();
  const cloud = useCloudProject(uid);
  const [local] = useState(() => loadSignals(uid, deviceStorage()).project);
  const project = newerProject(local, cloud), ready = project?.updatedAt ? readiness(project) : null;
  const entries = Array.isArray(project?.evidence) ? project.evidence : [];
  const entryCount = entries.length;
  const stageTitle = (id) => PHASES.find((p) => p.id === id)?.title || id;
  return <>
    {entryCount > 0 && (
      <section className="sky-block sky-pbl-work" aria-labelledby="sky-project-work">
        <div className="sky-head">
          <h2 id="sky-project-work">From your projects</h2>
          <a className="sky-link" href={hrefFor.journey()}>Open Portfolio Maker<ArrowRight size={18} aria-hidden="true" /></a>
        </div>
        <ul className="sky-pbl-entries">
          {entries.slice(0, 6).map((entry) => (
            <li key={entry.id} className="sky-pbl-entry">
              <div className="sky-pbl-meta">
                <span>{entry.programTitle || 'Project'}</span>
                <span className="sky-pbl-stage">{stageTitle(entry.phase)}</span>
              </div>
              <h4>{entry.title}</h4>
              {entry.body && <p>{entry.body.length > 160 ? `${entry.body.slice(0, 157)}…` : entry.body}</p>}
              {entry.competencies?.length > 0 && <CompetencyChips ids={entry.competencies} />}
            </li>
          ))}
        </ul>
      </section>
    )}
    <section className="sky-ready" aria-labelledby="sky-ready">
      <div><h2 id="sky-ready">{x('showcase')}</h2>
        {ready ? <><div className="sky-parts" aria-hidden="true">{ready.checks.map((c) => <i key={c.id} className={c.ok ? 'is-on' : undefined} />)}</div><p>{x('ready', ready)}</p></> : <p>{x('readyNone')}</p>}
        {entryCount > 0 && <p className="sky-soft">{entryCount} project {entryCount === 1 ? 'entry' : 'entries'} with competencies saved in Portfolio Maker</p>}</div>
      <div className="sky-ready-links">
        <a className="sky-link" href={ready ? hrefFor.pbl('portfolio') : hrefFor.pbl()}>{x(!ready ? 'start' : ready.done < ready.total ? 'missing' : 'allReady')}<ArrowRight size={18} aria-hidden="true" /></a>
        <a className="sky-link" href={hrefFor.journey()}>{x('maker')}<ArrowRight size={18} aria-hidden="true" /></a>
      </div>
    </section>
  </>;
}

export function PortfolioStudio({ uid, name, isPrimary = false }) {
  const x = useSkylineText();
  const space = usePersonalization(uid);
  const calm = useDashboardPrefs(uid).prefs.calm;
  const [as, setAs] = useState('owner'), [copied, setCopied] = useState(''), [editing, setEditing] = useState(null);
  const opener = useRef(null), editButton = useRef(null);
  const page = (body) => <main className="ls-shell sky-shell sky-page">{body}</main>;
  if (space.loading) return page(<div className="sky-wrap"><div className="sky-title"><h1>{x('portfolio')}</h1></div><p className="sky-quiet" role="status">{x('portfolioLoading')}</p></div>);
  if (!space.saved) return page(<div className="sky-wrap"><div className="sky-title"><h1>{x('portfolio')}</h1></div><p className="ls-note ls-note-warn" role="alert">{space.error}<button type="button" className="ls-retry" onClick={space.reload}>{x('retry')}</button></p></div>);

  const owner = as === 'owner';
  const shown = owner ? space.draft : space.saved, look = shown.portfolio, items = previewItems(shown.items, as);
  const changed = JSON.stringify(space.draft.portfolio) !== JSON.stringify(space.saved.portfolio);
  const heading = headingOf(look, name, x), picture = look.appearance.picture?.url, cover = look.appearance.cover?.url;
  const open = (start, from) => { opener.current = from; setEditing(start); };
  const close = () => { setEditing(null); setTimeout(() => (opener.current?.isConnected ? opener.current : editButton.current)?.focus(), 0); };
  async function copy() {
    const link = `${window.location.href.split('#')[0]}#/portfolio/${encodeURIComponent(uid)}`;
    try { await navigator.clipboard.writeText(link); setCopied(x('copied')); } catch { setCopied(x('linkIs', { link })); }
  }

  return page(<>
    <div className="sky-wrap" {...(editing ? { inert: '' } : {})} style={{ '--sky-accent': PALETTES[look.appearance.accent]?.accent }}>
      <div className="sky-cover" data-tint={look.appearance.background} style={{ '--sky-cover': BACKGROUNDS[look.appearance.background] }}>
        {cover ? <img className="sky-cover-art" src={cover} alt="" /> : !calm ? <img className="sky-cover-art is-campus" src={campus} alt="" width="2560" height="880" /> : <div className="sky-cover-art" />}
        <div className="sky-cover-copy">
          {picture ? <img className="sky-face" src={picture} alt="" /> : <span className="sky-face" aria-hidden="true">{(name || heading).slice(0, 1).toUpperCase()}</span>}
          <div className="sky-cover-words"><h1>{heading}</h1>{look.introduction && <p>{look.introduction}</p>}{look.interests && <p><strong>{x('interests')}:</strong> {look.interests}</p>}</div>
          {owner && <button ref={editButton} type="button" className="sky-solid" onClick={(e) => open({ tab: 'look' }, e.currentTarget)}><Pencil size={18} aria-hidden="true" />{x('editPortfolio')}</button>}
        </div>
      </div>

      {changed && <div className="ls-note ls-note-warn"><span>{x('unsaved')}</span><button type="button" className="ls-retry" onClick={(e) => open({ tab: 'look' }, e.currentTarget)}>{x('finishEditing')}</button></div>}

      <section className="sky-see" aria-label={x('seeAs')}>
        <div><label><Eye size={20} aria-hidden="true" />{x('seeAs')}<select value={as} onChange={(e) => setAs(e.target.value)}><option value="owner">{x('me')}</option>{Object.entries(AUDIENCES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
          <button type="button" className="sky-link" onClick={copy}><LinkIcon size={18} aria-hidden="true" />{x('copyLink')}</button></div>
        <p role="status">{x(`${as}Note`)}</p>
        <p role="status" className={copied ? undefined : 'ls-sr'}>{copied}</p>
      </section>

      <section className="sky-block" aria-labelledby="sky-work">
        <div className="sky-head"><h2 id="sky-work">{x('work')}</h2>{owner && <button type="button" className="sky-link" onClick={(e) => open({ tab: 'work', adding: true }, e.currentTarget)}><Plus size={20} aria-hidden="true" />{x('addWork')}</button>}</div>
        {items.length ? <ul className={`sky-pieces is-${look.layout}`}>{items.map((item) => <Work key={item.id} item={item} owner={owner} onEdit={(it, from) => open({ tab: 'work', item: it }, from)} />)}</ul>
          : <p className="sky-quiet">{x(owner ? 'workNone' : 'workNoneAudience')}</p>}
      </section>
      {owner && !isPrimary && <Ready uid={uid} />}
    </div>
    {editing && <EditPanel space={space} uid={uid} start={editing} changed={changed} onClose={close} />}
  </>);
}
