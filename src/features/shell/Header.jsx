import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Settings, LogOut, Menu, Compass, Sparkles } from 'lucide-react';
import { SparkWordmark } from '../spark/SparkMark.jsx';
import { useLocale } from '../../app/i18n/LocaleProvider.jsx';
import { hrefFor } from '../../app/routes.js';
import { LOGO_URL } from '../../app/brand.js';
import { Avatar } from './Avatar.jsx';
import { ProfileEditorModal } from './ProfileEditorModal.jsx';
import { NotificationBell } from '../studentProfile/NotificationBell.jsx';
import { QuickTourButton } from '../../components/Onboarding/StudentOnboardingModal.jsx';

/**
 * Top bar for every signed-in screen: logo on the left, the account menu on
 * the right (name, role, Settings, Sign out). Signed out, it shows the logo only.
 */
export function Header({ email, displayName, avatar = null, onProfileSaved, role, uid, onSignOut, onHome, onMenu, menuOpen = false, goals = null, assistant = null }) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const wrapRef = useRef(null);
  const name = displayName || email?.split('@')[0] || '';

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!wrapRef.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <header className="gh-topbar">
      {onMenu && (
        <button type="button" className="gh-menu-btn" onClick={onMenu} aria-controls="gh-sidebar" aria-expanded={menuOpen}
                aria-label={t(menuOpen ? 'nav.closeMenu' : 'nav.openMenu')}>
          <Menu size={22} aria-hidden="true" />
        </button>
      )}
      <button type="button" className="gh-brand" onClick={onHome} aria-label={`WeLearn ${t('nav.home')}`}>
        {!logoFailed && <img src={LOGO_URL} alt="WeLearn" onError={() => setLogoFailed(true)} />}
        {!logoFailed && <span className="gh-brand-divider" aria-hidden="true" />}
        <span className="gh-brand-name"><SparkWordmark full={logoFailed} /></span>
      </button>

      {email && (
        <div className="gh-topbar-right" ref={wrapRef}>
          {goals}
          {assistant}
          {role === 'student' && <QuickTourButton />}
          {uid && <NotificationBell uid={uid} />}
          <button type="button" className="gh-user-btn" aria-label={name || email} aria-haspopup="menu" aria-expanded={open}
                  onClick={() => setOpen((o) => !o)}>
            <Avatar name={name} seed={uid || email} size={30} avatar={avatar} />
            <span className="gh-user-name">{name}</span>
            <ChevronDown size={16} aria-hidden="true" />
          </button>
          {open && (
            <div className="gh-menu" role="menu">
              <div className="gh-menu-head">
                <Avatar name={name} seed={uid || email} size={36} avatar={avatar} />
                <div style={{ minWidth: 0 }}>
                  <strong>{name}</strong>
                  <span>{email}</span>
                  {role && <span>{t(`role.${role}`)}</span>}
                </div>
              </div>
              {uid && (
                <button
                  type="button"
                  role="menuitem"
                  className="gh-menu-item"
                  onClick={() => {
                    setOpen(false);
                    setEditingProfile(true);
                  }}
                >
                  <Sparkles size={17} aria-hidden="true" />Edit Profile &amp; Avatar
                </button>
              )}
              {role === 'student' && (
                <button
                  type="button"
                  role="menuitem"
                  className="gh-menu-item"
                  onClick={() => {
                    setOpen(false);
                    window.dispatchEvent(new CustomEvent('spark:open-tour'));
                  }}
                >
                  <Compass size={17} aria-hidden="true" />Guided Tour
                </button>
              )}
              <a role="menuitem" className="gh-menu-item" href={hrefFor.settings()} onClick={() => setOpen(false)}>
                <Settings size={17} aria-hidden="true" />{t('common.settings')}
              </a>
              <button type="button" role="menuitem" className="gh-menu-item gh-danger" onClick={() => { setOpen(false); onSignOut(); }}>
                <LogOut size={17} aria-hidden="true" />{t('common.signOut')}
              </button>
            </div>
          )}
        </div>
      )}
      {editingProfile && uid && (
        <ProfileEditorModal
          uid={uid}
          initialName={displayName || name}
          initialAvatar={avatar}
          onClose={() => setEditingProfile(false)}
          onSaved={onProfileSaved}
        />
      )}
    </header>
  );
}
