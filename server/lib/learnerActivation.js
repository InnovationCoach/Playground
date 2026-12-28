/**
 * Server-authoritative first-sign-in activation for coach-provisioned learners.
 *
 * A coach-created student starts with `status: 'pending'` and a server-only
 * `userLayoutAuthority/{uid}.onboardingApproval` record created atomically by
 * POST /api/coach/students (clients cannot write `userLayoutAuthority`).
 *
 * When that student redeems their private Firebase setup link (setting a
 * password via Firebase Auth) and signs in with `password`, this helper
 * verifies live Auth + Firestore approval inside a transaction and activates
 * the account without requiring an administrator password reset.
 *
 * Other pending accounts (including any pending account that merely has a
 * password, admin-created pending accounts without `onboardingApproval`,
 * Microsoft access requests, suspended/rejected accounts, or learners whose
 * school/class was suspended/archived) are NEVER activated here.
 */

export async function maybeActivateCoachProvisionedLearner(db, auth, { uid, decoded, userData }) {
  if (
    !uid
    || typeof uid !== 'string'
    || userData?.status !== 'pending'
    || userData?.role !== 'student'
    || decoded?.firebase?.sign_in_provider !== 'password'
  ) {
    return { activated: false, userData };
  }

  try {
    const account = await auth.getUser(uid);
    if (!account || account.disabled) {
      return { activated: false, userData };
    }
    const hasPasswordProvider = Array.isArray(account.providerData)
      && account.providerData.some((provider) => provider?.providerId === 'password');
    if (!hasPasswordProvider) {
      return { activated: false, userData };
    }

    const userRef = db.collection('users').doc(uid);
    const authorityRef = db.collection('userLayoutAuthority').doc(uid);
    const now = new Date().toISOString();

    const activatedRecord = await db.runTransaction(async (tx) => {
      const [userSnap, authoritySnap] = await Promise.all([
        tx.get(userRef),
        tx.get(authorityRef)
      ]);
      if (!userSnap.exists || !authoritySnap.exists) return null;

      const u = userSnap.data() || {};
      const authDoc = authoritySnap.data() || {};
      const approval = authDoc.onboardingApproval;

      if (u.status !== 'pending' || u.role !== 'student') return null;
      if (!approval || approval.mode !== 'coach-provisioned' || approval.consumed === true) return null;

      const orgId = typeof approval.orgId === 'string' && approval.orgId.trim() ? approval.orgId.trim() : null;
      const schoolId = typeof approval.schoolId === 'string' && approval.schoolId.trim() ? approval.schoolId.trim() : null;
      const classId = typeof approval.classId === 'string' && approval.classId.trim() ? approval.classId.trim() : null;
      if (!orgId || !schoolId || !classId) return null;

      if (
        u.orgId !== orgId
        || !Array.isArray(u.schoolIds) || !u.schoolIds.includes(schoolId)
        || !Array.isArray(u.classIds) || !u.classIds.includes(classId)
      ) {
        return null;
      }

      const [schoolSnap, classSnap] = await Promise.all([
        tx.get(db.collection('schools').doc(schoolId)),
        tx.get(db.collection('classes').doc(classId))
      ]);
      if (!schoolSnap.exists || !classSnap.exists) return null;

      const school = schoolSnap.data() || {};
      const cls = classSnap.data() || {};
      if (school.status === 'suspended' || school.orgId !== orgId) return null;
      if (cls.schoolId !== schoolId || cls.status === 'archived') return null;

      tx.update(userRef, {
        status: 'active',
        activatedAt: now,
        'onboarding.activatedAt': now,
        updatedAt: now
      });
      tx.update(authorityRef, {
        'onboardingApproval.consumed': true,
        'onboardingApproval.activatedAt': now,
        updatedAt: now
      });
      tx.create(db.collection('schools').doc(schoolId).collection('auditEvents').doc(), {
        actorUid: uid,
        action: 'STUDENT_ACTIVATED_VIA_SETUP',
        entityId: uid,
        classId,
        approvedBy: approval.approvedBy || null,
        createdAt: now
      });

      return {
        ...userData,
        ...u,
        status: 'active',
        activatedAt: now,
        onboarding: {
          ...(u.onboarding && typeof u.onboarding === 'object' ? u.onboarding : {}),
          activatedAt: now
        },
        updatedAt: now
      };
    });

    if (!activatedRecord) {
      return { activated: false, userData };
    }
    return { activated: true, userData: activatedRecord };
  } catch (err) {
    console.warn('[LearnerActivation] Skipped automatic activation:', err?.message || err);
    return { activated: false, userData };
  }
}
