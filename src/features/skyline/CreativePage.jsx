/**
 * Creative Space: every making tool in one place, with the learner's notes and the
 * focus timer from the dashboard it replaces. The tools open their own pages; nothing
 * here is a copy of one.
 */
import { ArrowRight, BookOpenCheck, Bot, Box, Palette, Route } from 'lucide-react';
import { hrefFor } from '../../app/routes.js';
import { useLocale } from '../../app/i18n/LocaleProvider.jsx';
import { NotesWidget } from '../dashboard/NotesWidget.jsx';
import { FocusWidget } from '../focus/FocusWidget.jsx';
import '../admin/admin.css';
import '../dashboard/myDashboard.css';
import { useSkylineText } from './skylineText.js';

const TOOLS = [
  { id: 'studio', Icon: Box, href: hrefFor.tinker() },
  { id: 'robot', Icon: Bot, activity: 'coding' },
  { id: 'canva', Icon: Palette, href: hrefFor.canva() },
  { id: 'maker', Icon: Route, href: hrefFor.journey() },
  { id: 'evidence', Icon: BookOpenCheck, href: hrefFor.pbl('portfolio') }
];

export function CreativePage({ uid, onOpenActivity }) {
  const x = useSkylineText();
  const { t } = useLocale();
  return <main className="ls-shell sky-shell sky-page" data-theme="light">
    <div className="sky-wrap">
      <div className="sky-title"><h1>{t('explorer.creative')}</h1><p>{x('creativeIntro')}</p></div>
      <ul className="sky-making">{TOOLS.map(({ id, Icon, href, activity }) => {
        const body = <><Icon size={26} aria-hidden="true" /><span><strong>{x(`make_${id}`)}</strong><span>{x(`make_${id}_line`)}</span></span><ArrowRight size={18} aria-hidden="true" /></>;
        return <li key={id}>{href ? <a className="sky-make" href={href}>{body}</a> : <button type="button" className="sky-make" onClick={() => onOpenActivity(activity)}>{body}</button>}</li>;
      })}</ul>
      <div className="sky-desk">
        <section className="sky-block" aria-labelledby="sky-notes"><h2 id="sky-notes">{x('creativeNotes')}</h2><div className="sky-desk-card"><NotesWidget uid={uid} /></div></section>
        <section className="sky-block" aria-labelledby="sky-focus"><h2 id="sky-focus">{x('creativeFocus')}</h2><div className="sky-desk-card"><FocusWidget /></div></section>
      </div>
    </div>
  </main>;
}
