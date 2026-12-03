/**
 * Approved comic stories, one per crew mission. Phase 1 ships Storm Shelter only; missions
 * without a story run exactly as before.
 * Stories are small JSON files bundled with the app. Illustrations come later (Phase 2) as
 * static files; until then each panel draws its scene from its `mood`.
 */
import stormShelter from './stories/crew-storm-shelter.json';

export const STORIES = [stormShelter].filter((s) => s.status === 'approved');

export const storyForMission = (missionId) => STORIES.find((s) => s.missionId === missionId) || null;
