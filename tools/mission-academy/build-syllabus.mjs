// Writes docs/MISSION-ACADEMY-SYLLABUS.md from the lesson data. Run: node tools/mission-academy/build-syllabus.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ACADEMY_GAPS, ACADEMY_SUBJECTS, lessonsForGalaxy } from '../../src/features/universe/playground/missionAcademy.js';
import { CREW_GALAXIES, missionById, roleById } from '../../src/features/universe/playground/crewMissions.js';
import { missionMathsById } from '../../src/features/universe/playground/journeyMaths.js';
import { planetMissionById } from '../../src/features/universe/playground/planetMissions.js';

const gxName = (id) => id.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
const taskName = (mission, id) => {
  const [roleId, n] = id.split('-');
  return `${roleById(roleId).name} task ${n} (${mission.tasks[roleId][n - 1].subject})`;
};
const coverName = (mission, id) => planetMissionById(id)?.title || (missionMathsById(id) ? `${missionMathsById(id).title} (mission maths)` : taskName(mission, id));
const list = (items) => items.map((i) => `- ${i}`).join('\n');

export function buildSyllabus() {
  const out = [`# Mission Academy syllabus

Mathematics, Physics, Design and Human Health Science for My Universe.

**Status:** draft for educator review. Nothing here has been checked by a subject teacher yet.
This file is generated from \`src/features/universe/playground/missionAcademy.js\`; change the lessons there.

## About the course

Before each mission, learners visit Mission Academy to learn what that mission needs. There are four levels, one for each galaxy, and one lesson for each subject at each level: 16 lessons in all.

| Level | Galaxy and planet | Grades | Crew mission |
|---|---|---|---|
${CREW_GALAXIES.map((g) => { const m = missionById(g.missionId); return `| ${g.tier} · ${g.rank} | ${gxName(g.galaxyId)} · ${m.planet} | ${g.grades.replace('Grades ', '')} | ${m.title} |`; }).join('\n')}

## Big ideas

1. **Mathematics:** choose a model, calculate, then check that the answer makes sense.
2. **Physics:** forces, energy and light follow rules that work on every planet.
3. **Design:** a good plan is tested small, can be read by others and keeps people safe.
4. **Human Health Science:** a crew succeeds only if its people have safe water, food, air, warmth and rest.

## How each lesson works

1. The big idea and learning goals.
2. Key rules and one worked example.
3. A common mistake to avoid.
4. An optional hands-on activity.
5. Two quick checks with hints and worked solutions.

**Lessons are required:** a mission opens when every lesson it needs is done. A lesson is done when both checks are solved, and each lesson counts for every mission that needs it. Learners who already know the topic can go straight to the checks. If a learner is stuck, the worked solution appears and they can try again. There are no marks, time limits or credits. Lesson numbers differ from mission numbers, so lessons teach the method without giving the answer.

## Practices used throughout

- Use diagrams, tables and models.
- Use mathematics with correct units.
- Plan a fair test and collect data.
- Judge a result against a limit or a need.
- Explain a choice using evidence.
`];
  for (const g of CREW_GALAXIES) {
    const mission = missionById(g.missionId);
    out.push(`## Level ${g.tier}: ${gxName(g.galaxyId)} (${g.grades})\n\n**Crew mission:** ${mission.title} on ${mission.planet}. ${mission.brief}\n`);
    for (const s of ACADEMY_SUBJECTS) {
      const l = lessonsForGalaxy(g.galaxyId).find((x) => x.subject === s.id);
      out.push(`### ${s.name}: ${l.title}

${l.bigIdea}

**Topics**

${list(l.topics)}

**Learning goals**

${list(l.goals)}

**Key rules**

${list(l.rules)}

**Hands-on activity:** ${l.lab}

**Common mistake:** ${l.watchOut}

**Prepares for:** ${l.covers.map((c) => coverName(mission, c)).join('; ')}.
${l.ap ? `\n**Link to the sample AP Physics syllabus:** ${l.ap}.\n` : ''}`);
    }
  }
  out.push(`## What the missions need that this course does not cover

These crew tasks fall outside the four subjects:

${CREW_GALAXIES.map((g) => `- **${missionById(g.missionId).title}:** ${ACADEMY_GAPS[g.galaxyId].map((id) => taskName(missionById(g.missionId), id)).join('; ')}`).join('\n')}

They cover coding logic and fair decisions. A fifth strand, such as Technology and Society, would close the gap.

## How this compares with a full AP Physics course

The sample AP Physics 1 and 2 syllabus is a full algebra-based college course. Mission Academy teaches only the physics the missions use, at four grade levels, so it does not prepare learners for the AP exams. Missions do not yet use motion graphs, projectiles, momentum, rotation, simple harmonic motion, gas laws, circuits with several resistors, magnetism, lenses, relativity or nuclear physics. Each could become a new mission and lesson.
`);
  return out.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(new URL('../../docs/MISSION-ACADEMY-SYLLABUS.md', import.meta.url), buildSyllabus());
