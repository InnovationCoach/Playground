// Pending coach pilot. A notebook or cached tool value is never a safety decision.
import { SOLAR_MOTION_PROGRAM_ID as program } from '../../../../shared/solarMotionAiModes.js';

const stages = {4:'stage-4-design-communicate',6:'stage-6-inspect-test'};
function refs(db, learner, stage) {
  if (![4,6].includes(stage) || !learner || learner.includes('/')) throw Error('Unknown review');
  const enrolment = db.doc('enrolments/' + learner + '_' + program);
  return [enrolment, enrolment.collection('phaseProgress').doc(stages[stage])];
}
function verify(enrolment, learner) {
  if (enrolment?.learnerId !== learner || enrolment.programId !== program || enrolment.status !== 'active')
    throw Error('Active Solar Motion enrolment required');
}
export function approvedReview(row, stage, designId = null) {
  const decision = row?.coachFeedback;
  return Boolean(row?.status === 'reviewed' && row?.evidence?.revision &&
    decision?.stage === stage && decision.approved === true && decision.coachId &&
    decision.revision === row.evidence.revision && decision.designId === designId);
}
export async function submitInspection(db, learner, stage, note) {
  if (!note?.trim()) throw Error('Describe the item being inspected');
  const [enrolment, ref] = refs(db, learner, stage);
  const revision = db.collection('enrolments').doc().id;
  return db.runTransaction(async tx => {
    verify((await tx.get(enrolment)).data(), learner);
    let designId = null;
    if (stage === 6) {
      const design = (await tx.get(refs(db, learner, 4)[1])).data();
      if (!approvedReview(design,4)) throw Error('Design approval required');
      designId = design.coachFeedback.revision;
    }
    tx.set(ref,{status:'submitted',evidence:{revision,designId,note:note.trim()},updatedAt:Date.now()},{merge:true});
    return revision;
  });
}
export async function decideInspection(db, learner, stage, revision, approved, note) {
  const [enrolment, ref] = refs(db, learner, stage);
  const coachId = db.app.auth().currentUser?.uid;
  if (!coachId || !note?.trim() || typeof approved !== 'boolean') throw Error('Signed coach decision required');
  return db.runTransaction(async tx => {
    verify((await tx.get(enrolment)).data(), learner);
    const row = (await tx.get(ref)).data();
    if (!revision || row?.status !== 'submitted' || row.evidence?.revision !== revision)
      throw Error('Request changed. Review again.');
    const designId = row.evidence.designId ?? null;
    if (stage === 6) {
      const design = (await tx.get(refs(db,learner,4)[1])).data();
      if (!approvedReview(design,4) || design.coachFeedback.revision !== designId)
        throw Error('New design inspection required');
    }
    tx.update(ref,{status:'reviewed',coachFeedback:{coachId,stage,revision,designId,approved,note:note.trim()},updatedAt:Date.now()});
  });
}
export async function inspectionStatus(db,learner) {
  const [enrolment,design] = refs(db,learner,4);
  const safety = refs(db,learner,6)[1];
  return db.runTransaction(async tx => {
    verify((await tx.get(enrolment)).data(),learner);
    const d = (await tx.get(design)).data();
    const s = (await tx.get(safety)).data();
    const designApproved = approvedReview(d,4);
    return {designApproved,safetyApproved:designApproved && approvedReview(s,6,d.coachFeedback.revision)};
  });
}
