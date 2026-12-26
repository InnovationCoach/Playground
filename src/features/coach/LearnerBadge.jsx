import { Avatar } from '../shell/Avatar.jsx';

// Legacy profiles store an emoji. Custom profiles store avatar settings.
export function avatarText(value) {
  return typeof value === 'string' && value.trim() ? value : '👤';
}

export function LearnerBadge({ avatar, name }) {
  return avatar && typeof avatar === 'object'
    ? <Avatar avatar={avatar} name={name} size={32} />
    : avatarText(avatar);
}
