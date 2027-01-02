/** The way back for a learner whose project sent them to My Universe. Shown only while that project is waiting. */
import { hrefFor } from '../../app/routes.js';
import { clearCreativeLaunch, getActiveCreativeLaunch, saveCreativeArtifact } from './creativeBridge.js';
import './projectReturnBar.css';

export function ProjectReturnBar() {
  const launch = getActiveCreativeLaunch();
  if (!launch) return null;
  const goBack = () => {
    const dest = launch.returnHash || hrefFor.program(launch.programId, 'plan');
    clearCreativeLaunch();
    window.location.hash = dest;
  };
  const save = () => {
    if (getActiveCreativeLaunch()?.ownerUid !== launch.ownerUid || !saveCreativeArtifact({
      programId: launch.programId,
      phaseId: launch.phaseId,
      toolKind: 'universe',
      title: `My Universe & Maths Lab Mission (${launch.sessionTitle || launch.phaseId})`,
      summary: `Universe workspace opened for ${launch.programTitle}.`,
      link: '#/dashboard/universe'
    })) {
      window.alert('Could not save this work. Keep this tab open and check your account and browser storage.');
      return;
    }
    goBack();
  };
  return <div role="region" aria-label="Active PBL project bridge" className="pr-bar">
    <span><strong>PBL Project Quest:</strong> {launch.programTitle}{launch.phaseId ? ` · Stage: ${launch.phaseId}` : ''}</span>
    <div>
      <button type="button" className="pr-save" onClick={save}>Bookmark &amp; return to project</button>
      <button type="button" className="pr-back" onClick={goBack}>Back to Project</button>
    </div>
  </div>;
}
