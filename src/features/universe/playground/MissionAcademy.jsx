import { useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, Check, ChevronRight, FlaskConical, GraduationCap, X } from 'lucide-react';
import { ACADEMY_SUBJECTS, academySubject, lessonById, lessonDone, lessonSolvedIds, lessonsForGalaxy, lessonsForStep, lessonsToDo } from './missionAcademy.js';
import { CREW_GALAXIES, galaxyInfo } from './crewMissions.js';
import { STEP_INFO } from './journey.js';
import { planetMissionById } from './planetMissions.js';
import { useDialogFocus } from '../pilot/dialogFocus.js';
import { ComfortButton, ReadAloudButton } from './ComfortKit.jsx';
import { MathsProblem } from './JourneyMaths.jsx';
import './journey.css';
import './missionAcademy.css';

const stepTitle = (stepId) => STEP_INFO[stepId]?.title || planetMissionById(stepId)?.title || '';
const lessonSpeech = (l) => [l.title, l.bigIdea, 'You will learn to:', ...l.goals, 'Worked example.', l.example.question, ...l.example.steps, 'Watch out.', l.watchOut].join('. ');

function LessonCard({ lesson, state, onOpen }) {
  const done = lessonDone(state, lesson);
  const solved = lessonSolvedIds(state, lesson).length;
  return (
    <li className={`ma-card is-${lesson.subject}${done ? ' is-done' : ''}`}>
      <span className="ma-subject">{academySubject(lesson.subject).name}</span>
      <strong>{lesson.title}</strong>
      <span className="ma-topics">{lesson.topics.join(' · ')}</span>
      <span className="ma-foot">
        <span>{done ? <><Check size={14} aria-hidden="true" /> Done</> : `${solved} of ${lesson.practice.length} checks solved`}</span>
        <button type="button" className="jy-go is-small" onClick={() => onOpen(lesson.id)} aria-label={`${done ? 'Review' : 'Start'}: ${lesson.title}`}>{done ? 'Review' : 'Start'} <ChevronRight size={13} aria-hidden="true" /></button>
      </span>
    </li>
  );
}

function Lesson({ lesson, state, onSolve }) {
  const solved = new Set(lessonSolvedIds(state, lesson));
  // Show the checks one at a time: the next opens when the one before is solved.
  const firstOpen = lesson.practice.findIndex((p) => !solved.has(p.id));
  const shown = firstOpen === -1 ? lesson.practice.length : firstOpen + 1;
  const [openAt, setOpenAt] = useState(Math.min(shown, lesson.practice.length) - 1);
  const problem = lesson.practice[openAt];
  return (
    <div className="ma-lesson">
      <p className="ma-idea">{lesson.bigIdea}</p>
      <ReadAloudButton text={lessonSpeech(lesson)} />
      <section>
        <h3>You will learn to</h3>
        <ul>{lesson.goals.map((g) => <li key={g}>{g}</li>)}</ul>
      </section>
      <section className="ma-rules">
        <h3>Key rules</h3>
        <ul>{lesson.rules.map((r) => <li key={r}>{r}</li>)}</ul>
      </section>
      <section>
        <h3>Worked example</h3>
        <p>{lesson.example.question}</p>
        <ol>{lesson.example.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      </section>
      <p className="ma-watch"><AlertTriangle size={16} aria-hidden="true" /> <span><strong>Watch out.</strong> {lesson.watchOut}</span></p>
      <details className="ma-lab">
        <summary><FlaskConical size={14} aria-hidden="true" /> Try it for real (optional)</summary>
        <p>{lesson.lab}</p>
      </details>
      <section aria-label="Quick checks" className="ma-checks">
        <h3>Quick check {openAt + 1} of {lesson.practice.length}</h3>
        <MathsProblem key={problem.id} problem={problem} solved={solved.has(problem.id)} onSolve={onSolve} okText="Correct!" />
        {solved.has(problem.id) && openAt + 1 < lesson.practice.length && (
          <button type="button" className="jy-go" onClick={() => setOpenAt(openAt + 1)}>Next check <ChevronRight size={14} aria-hidden="true" /></button>
        )}
        {openAt > 0 && <button type="button" className="jy-link" onClick={() => setOpenAt(openAt - 1)}><ArrowLeft size={14} aria-hidden="true" /> Check {openAt}</button>}
      </section>
    </div>
  );
}

/**
 * Mission Academy: the lessons for one mission step (`stepId`), or the whole syllabus.
 * The lessons are required before a mission (academyLock). Already know it? Both quick checks can be answered straight away, which finishes the lesson.
 */
export function MissionAcademyModal({ state, galaxyId: startGalaxy, stepId = null, galaxyNames = {}, onSolve, onClose }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const onKey = useDialogFocus(dialogRef, onClose, closeRef);
  const [galaxyId, setGalaxyId] = useState(startGalaxy || CREW_GALAXIES[0].galaxyId);
  const [lessonId, setLessonId] = useState(null);
  const [whole, setWhole] = useState(!stepId);
  const bodyRef = useRef(null);
  const show = (id) => { setLessonId(id); bodyRef.current?.scrollTo?.(0, 0); closeRef.current?.focus(); };
  const lesson = lessonById(lessonId);
  const lessons = whole ? lessonsForGalaxy(galaxyId) : lessonsForStep(startGalaxy, stepId);
  const left = stepId ? lessonsToDo(state, startGalaxy, stepId) : [];
  const nextLesson = lesson && lessonDone(state, lesson) ? left.find((l) => l.id !== lesson.id) : null;
  const gxName = (id) => galaxyNames[id] || id.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  const heading = lesson ? lesson.title : whole ? 'Syllabus' : `Get ready: ${stepTitle(stepId)}`;

  return (
    <div className="jm-overlay" role="dialog" aria-modal="true" aria-labelledby="ma-title" ref={dialogRef} onKeyDown={onKey}>
      <div className="jm-card ma-modal" ref={bodyRef}>
        <header className="jm-head">
          <div>
            <span className="jy-eyebrow"><GraduationCap size={14} aria-hidden="true" /> Mission Academy{lesson ? ` · ${academySubject(lesson.subject).name} · ${galaxyInfo(lesson.galaxyId).grades}` : ''}</span>
            <h2 id="ma-title">{heading}</h2>
          </div>
          <ComfortButton />
          <button type="button" className="jy-icon" ref={closeRef} onClick={onClose} aria-label="Close Mission Academy"><X size={16} aria-hidden="true" /></button>
        </header>

        {lesson ? (
          <>
            <button type="button" className="jy-link" onClick={() => show(null)}><ArrowLeft size={14} aria-hidden="true" /> All lessons</button>
            <Lesson key={lesson.id} lesson={lesson} state={state} onSolve={onSolve} />
            {lessonDone(state, lesson) && (
              <div className="ma-done" role="status">
                <p><Check size={15} aria-hidden="true" /> Lesson done.</p>
                {nextLesson
                  ? <button type="button" className="jy-go" onClick={() => show(nextLesson.id)}>Next: {nextLesson.title} <ChevronRight size={14} aria-hidden="true" /></button>
                  : <button type="button" className="jy-go" onClick={stepId ? onClose : () => show(null)}>{stepId ? 'Back to the mission' : 'Back to the syllabus'} <ChevronRight size={14} aria-hidden="true" /></button>}
              </div>
            )}
          </>
        ) : (
          <>
            <p>{whole
              ? 'Learn the skills each galaxy’s missions need. Every lesson has a worked example and two quick checks.'
              : left.length
                ? 'Finish these lessons to open the mission. Know it already? Go straight to the quick checks.'
                : 'You have finished every lesson for this mission. You are ready!'}</p>
            {whole && (
              <div className="ma-galaxies" role="group" aria-label="Choose a galaxy">
                {CREW_GALAXIES.map((g) => (
                  <button key={g.galaxyId} type="button" aria-pressed={g.galaxyId === galaxyId} onClick={() => setGalaxyId(g.galaxyId)}>{gxName(g.galaxyId)} <small>{g.grades}</small></button>
                ))}
              </div>
            )}
            <ul className="ma-list">
              {ACADEMY_SUBJECTS.flatMap((s) => lessons.filter((l) => l.subject === s.id)).map((l) => <LessonCard key={l.id} lesson={l} state={state} onOpen={show} />)}
            </ul>
            {stepId && <button type="button" className="jy-link" onClick={() => { setWhole(!whole); setGalaxyId(startGalaxy); }}>{whole ? 'Only this mission’s lessons' : 'See the whole syllabus'}</button>}
          </>
        )}
      </div>
    </div>
  );
}
