import { Bell, Check, X } from 'lucide-react';
import { galaxyInfo, missionById, roleById } from './crewMissions.js';
import './crewDeck.css';

/**
 * The notification an invited learner sees anywhere in My Universe. They accept or decline
 * the role; with no answer it disappears when the invite runs out (60 seconds).
 */
export function CrewInviteToast({ invite, now = Date.now(), galaxyNames = {}, onAccept, onDecline, more = 0 }) {
  if (!invite) return null;
  const mission = missionById(invite.missionId);
  const role = roleById(invite.roleId);
  const info = galaxyInfo(invite.galaxyId);
  const secs = Math.max(0, Math.ceil((invite.expiresAt - now) / 1000));
  return (
    <div className="cd-toast" role="alertdialog" aria-labelledby="cd-toast-h" aria-describedby="cd-toast-d">
      <p id="cd-toast-h" className="cd-toast-h"><Bell size={15} aria-hidden="true" /> {invite.captainName} invites you to their crew</p>
      <p id="cd-toast-d" className="cd-toast-d">
        Role: <strong>{role?.name}</strong> ({role?.subjects.join(' and ')})<br />
        Mission: {mission?.title} on {mission?.planet}{info ? ` · ${galaxyNames[invite.galaxyId] || invite.galaxyId} · ${info.rank}` : ''}
      </p>
      <div className="cd-toast-actions">
        <span className="cd-muted">{secs}s to answer{more ? ` · ${more} more invite${more === 1 ? '' : 's'}` : ''}</span>
        <button type="button" className="bb-btn" onClick={() => onDecline(invite)}><X size={14} aria-hidden="true" /> Decline</button>
        <button type="button" className="bb-btn bb-btn-primary" onClick={() => onAccept(invite)}><Check size={14} aria-hidden="true" /> Accept</button>
      </div>
    </div>
  );
}
