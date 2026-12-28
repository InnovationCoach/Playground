/**
 * Hooks for Coach PBL Studio: real classes and real learners.
 * Contract: docs/data-contract.md
 * Owned by Gemini 3.8.
 */

import { useState, useEffect, useCallback } from 'react';
import { getAuthClaims } from '../../../firebase.js';
import { fetchCoachRoster } from '../../../services/coachRoster.js';
import { loadClasses } from '../classCodes.js';
import { isTestAccount } from '../learners/rosterFilter.js';

const STAFF_ROLES = new Set(['teacher', 'coach', 'admin', 'supervisor', 'parent']);

/**
 * Loads the classes assigned to the signed-in coach.
 */
export function useCoachClasses(coachUser = null) {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchClasses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const claims = await getAuthClaims().catch(() => ({}));
      const classIds = (Array.isArray(claims.classIds) && claims.classIds.length > 0)
        ? claims.classIds.filter(Boolean)
        : (Array.isArray(coachUser?.classIds) ? coachUser.classIds.filter(Boolean) : []);

      if (classIds.length === 0) {
        setClasses([]);
        setLoading(false);
        return;
      }

      const loaded = await loadClasses(classIds);
      setClasses(loaded.filter((c) => !c.missing && !c.error));
    } catch (err) {
      console.warn('[useCoachClasses] Error loading coach classes:', err?.message);
      setError(err?.message || 'Failed to load classes');
    } finally {
      setLoading(false);
    }
  }, [coachUser?.classIds]);

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  return { classes, loading, error, reload: fetchClasses };
}

/**
 * Loads learners for a specific class (or all coach classes),
 * strictly filtered to role == 'learner' and excluding test accounts unless requested.
 *
 * @param {string} classId - Target class ID
 * @param {object} options - { includeTest: boolean }
 */
export function useClassLearners(classId, { includeTest = false, fallbackClassIds = [] } = {}) {
  const [learners, setLearners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fallbackKey = (fallbackClassIds || []).join('|');

  const fetchLearners = useCallback(async () => {
    if (!classId) {
      setLearners([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      let targetClassIds = [];
      if (classId === 'all') {
        // Fetch for all coach classIds
        const claims = await getAuthClaims().catch(() => ({}));
        let ids = (claims.classIds || []).filter(Boolean);
        if (ids.length === 0 && fallbackKey) {
          ids = fallbackKey.split('|').filter(Boolean);
        }
        if (ids.length === 0) {
          setLearners([]);
          setLoading(false);
          return;
        }
        targetClassIds = ids.slice(0, 10);
      } else {
        targetClassIds = [classId];
      }

      const rosterItems = await fetchCoachRoster({ classIds: targetClassIds });
      const list = [];
      const seen = new Set();

      rosterItems.forEach((data) => {
        const docId = data.uid || data.id;
        if (!docId || seen.has(docId)) return;
        seen.add(docId);

        // Privilege & role check: strictly learners (or legacy student)
        const role = data.role;
        if (STAFF_ROLES.has(role)) return;
        if (role && role !== 'learner' && role !== 'student') return;

        // Status check: must be active
        if (data.status && data.status !== 'active') return;

        // Filter out test accounts unless explicitly enabled
        const testAccount = isTestAccount(data);

        if (!includeTest && testAccount) {
          return;
        }

        const rawTraits = Array.isArray(data.diagnosisTraits)
          ? data.diagnosisTraits
          : (data.diagnosisTraits ? [data.diagnosisTraits] : []);
        const rawHurdles = Array.isArray(data.executiveFunctionHurdles)
          ? data.executiveFunctionHurdles
          : (data.executiveFunctionHurdles ? [data.executiveFunctionHurdles] : []);
        const rawPassions = Array.isArray(data.consumingPassions)
          ? data.consumingPassions.join(', ')
          : (data.consumingPassions || data.interests || '');

        list.push({
          id: docId,
          uid: docId,
          name: data.displayName || data.email?.split('@')[0] || 'Learner',
          displayName: data.displayName || data.email?.split('@')[0] || 'Learner',
          email: data.email || '',
          avatar: data.avatar || '👤',
          classIds: Array.isArray(data.classIds) ? data.classIds : [],
          grade: data.gradeLevel ? `Grade ${data.gradeLevel}` : (data.yearLevel || data.grade || (data.ageBand === 'higher-secondary' ? 'Year 12 (Higher Secondary)' : (data.ageBand || 'Secondary'))),
          yearLevel: data.yearLevel || data.grade || '',
          cohort: data.cohortId || data.cohort || '',
          cohortId: data.cohortId || data.cohort || '',
          ageBand: data.ageBand || '11-16',
          isTest: testAccount,
          status: data.status || 'active',
          diagnosisTraits: rawTraits,
          traitBadges: Array.isArray(data.traitBadges) && data.traitBadges.length > 0 ? data.traitBadges : rawTraits,
          consumingPassions: rawPassions,
          executiveFunctionHurdles: rawHurdles,
          hurdleBadges: Array.isArray(data.hurdleBadges) && data.hurdleBadges.length > 0 ? data.hurdleBadges : rawHurdles,
          appliedAccommodations: Array.isArray(data.appliedAccommodations) ? data.appliedAccommodations : []
        });
      });

      setLearners(list);
    } catch (err) {
      console.warn('[useClassLearners] Error loading learners:', err?.message);
      setError(err?.message || 'Failed to load learners');
    } finally {
      setLoading(false);
    }
  }, [classId, includeTest, fallbackKey]);

  useEffect(() => {
    fetchLearners();
  }, [fetchLearners]);

  return { learners, loading, error, reload: fetchLearners };
}
