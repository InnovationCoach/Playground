/**
 * The new menus on every page outside My Dashboard, in place of the old top bar
 * and side menu, so a learner always has the same way around and the same way back.
 */
import { useLayoutEffect, useRef } from 'react';
import { useLocale } from '../../app/i18n/LocaleProvider.jsx';
import { ExplorerBar } from '../lowerSecondary/ExplorerBar.jsx';
import { SkylineBar } from '../skyline/SkylineBar.jsx';
import { currentTab, DESIGNS } from './learnerNav.js';
import './learnerFrame.css';

export function LearnerFrame({ design, route, uid, profile, isPrimary = false, onSignOut }) {
  const { t } = useLocale();
  const frame = useRef(null);
  const skyline = design === DESIGNS.SKYLINE;
  const Bar = skyline ? SkylineBar : ExplorerBar;

  useLayoutEffect(() => {
    document.body.classList.add('has-learner-bar');
    return () => document.body.classList.remove('has-learner-bar');
  }, []);

  const skip = (e) => {
    e.preventDefault();
    const main = frame.current?.nextElementSibling;
    if (!main) return;
    if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
    main.focus();
  };
  return <div ref={frame} className={`ls-shell ls-frame${skyline ? ' sky-shell' : ''}`} data-theme={skyline ? undefined : 'light'}>
    <a className="ls-skip" href="#ls-content" onClick={skip}>{t('explorer.skip')}</a>
    <Bar uid={uid} profile={profile} isPrimary={isPrimary} current={currentTab(design, route, isPrimary)} onSignOut={onSignOut} />
  </div>;
}
