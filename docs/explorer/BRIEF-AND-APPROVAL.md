# SPARK Explorer: master prompt and approval

Both texts are the owner’s own instructions, given on 2026-12-27. Only the formatting was changed.

## 1. Master prompt

SPARK Explorer — Educational Experience Transformation
### Your role
Act as a senior educational product designer, learning experience architect, twice-exceptional education specialist and frontend engineer.
### Our mission
Transform SPARK into a practical, engaging and personalized learning environment for twice-exceptional learners aged 11–14, beginning with the experience of a 12-year-old learner.
We are not building a conventional LMS. We are building an environment where learners discover their strengths, develop independence and solve meaningful real-world problems.
### Educational principles

- Personalize support without unnecessarily reducing intellectual challenge.
- Design for uneven cognitive and executive-function abilities.
- Reduce cognitive overload.
- Encourage curiosity, creativity and independence.
- Provide meaningful choices without overwhelming learners.
- Avoid childish interfaces and punitive gamification.
- Use Universal Design for Learning principles.
- Keep human coaches central to the learning experience.

### Phase 1: Audit the existing SPARK experience
Inspect the current verified production baseline and your engagement branch.
Review the entire learner journey:

1. Login and onboarding.
2. Student dashboard.
3. Daily learning activities.
4. My Quest and PBL.
5. My Creative Space.
6. My Universe.
7. Goal setting.
8. My Progress and portfolio.
9. AI Tutor and coaching.
10. Learner-to-coach communication.

For each area, identify what already works, what creates unnecessary cognitive load, what is missing and what can be simplified.
Evaluate the experience for learners who may have advanced intellectual abilities but need support with task initiation, organization, attention, communication or emotional regulation.
Do not assume all twice-exceptional learners have the same needs.
### Phase 2: Design SPARK Explorer
Propose an adaptable interface for ages 11–14 using the existing SPARK backend and resources.
### My Day
Design a dashboard that answers:

- What should I do now?
- Why am I doing it?
- How long might it take?
- What have I accomplished?
- Where can I get help?

Prioritize one clear next action.
### My Quest
Transform existing PBL activities into manageable learning missions.
Each mission should include:

- A meaningful challenge.
- A short visual introduction.
- Clear learning objectives.
- Small actionable steps.
- Optional hints and scaffolding.
- Extension challenges for advanced learners.
- A practical activity.
- Evidence submission.
- Reflection and coach feedback.

### SPARK Companion
Audit the existing AI Tutor and propose contextual support modes:

- Help me start.
- Explain differently.
- Give me a hint.
- Challenge me.
- Help me organize.
- Help me reflect.
- Help me ask my coach.

Maintain age-appropriate safeguarding and privacy controls.
### Accessibility and personalization
Propose configurable support for:

- Reduced visual stimulation.
- Adjustable text size.
- Shorter instructions.
- Visual schedules.
- Optional focus timers.
- Flexible evidence formats.
- Progressive disclosure.
- Adjustable intellectual challenge.

Do not infer diagnoses or automatically assign ability levels based on age.
### Phase 3: Practical learner journey
Use Solar Motion PBL as the reference project.
Design an example learning day showing how a 12-year-old moves from the dashboard into a mission, learns a scientific concept, uses a Creative Space tool, builds a physical prototype, records evidence and receives coach feedback.
### Phase 4: Deliverables
Produce:

1. Current experience audit.
2. Existing feature inventory.
3. Educational gap analysis.
4. Proposed navigation structure.
5. Dashboard wireframes.
6. Complete 12-year-old learner journey.
7. Reusable mission design framework.
8. Accessibility and safeguarding requirements.
9. Prioritized implementation backlog.
10. Acceptance criteria and testing plan.

Separate recommendations into:

- Existing functionality that can be reused.
- Small improvements suitable for January 7.
- Larger improvements for later releases.

### Engineering restrictions
Complete the version alignment audit before proposing code changes.
Do not create another independent SPARK version.
Do not duplicate existing functionality, change production data, modify security rules, merge branches or deploy.
This assignment begins with educational research, product design and a read-only audit.
Wait for approval before implementation.

## 2. Approval and scope

SPARK Explorer — Educational Design Approval
Your educational audit and overall design direction are approved.
We agree that SPARK should reduce cognitive overload, provide one clear next action and personalize support without reducing intellectual challenge.
### First: GitHub coordination
Save your complete audit, approved design, master prompt, implementation backlog and acceptance criteria in the shared GitHub AI team documentation.
Coordinate with GPT/Codex, which is establishing the repository governance structure.
Do not create competing project management documentation.
### Approved implementation scope
### EXP-001 — Unified next action
Ensure Home, My Day and Goals consistently identify the same next learning action.
Reuse existing logic rather than creating another recommendation engine.
### EXP-002 — Task initiation
Show the purpose of the next action, its duration when available and a manageable first step.
Never invent task durations.
### EXP-003 — Learner support
Simplify access to existing coach communication and explain its current limitations honestly.
Do not introduce new messaging permissions without security review.
### EXP-004 — Reduce distractions
Remove unnecessary floating controls and investigate removal of the self-opening assistant tracker.
Preserve safeguarding detection and escalation functionality.
### EXP-005 — Inclusive language
Remove unnecessary diagnostic assumptions and punitive gamification language.
Preserve optional educational resources about neurodiversity.
### EXP-006 — Explorer layout
Repair the existing 11–14 layout, improve contrast, resolve navigation problems and prepare its four-section experience:

- My Day
- My Quest
- My Universe
- My Progress

Keep Creative Space accessible through missions and More.
Prepare the layout behind a controlled pilot mechanism.
Do not change real learner accounts or enable the layout for production users.
### Educational requirements

- Support and intellectual challenge must remain independent.
- One clear next action.
- Optional learner-controlled accommodations.
- No automatic diagnosis or ability classification.
- Accessible navigation.
- No punitive engagement mechanics.
- Existing URLs must continue working.
- Preserve existing higher-secondary functionality.

### Coordination requirements
Gemini owns Creator and practical innovation workflows.
GPT owns native Mastery architecture and technical integration.
Do not modify shared components without coordination.
The coach approval defect must be handed to Gemini with a reproducible test case.
### Testing
Use synthetic learner accounts.
Test all five dashboard states, phone and tablet layouts, keyboard navigation, screen readers, reduced motion and English, Thai and Chinese interfaces.
Verify that the new experience does not affect older learners, coaches or parents.
### Release restrictions
Before editing, confirm the approved baseline, current branch, worktree and GitHub task assignments.
Work only on your approved feature branch.
Do not merge, deploy, change production data, activate Ask Spark or modify security rules.
Save a daily report containing completed work, commits, test results, blockers and proposed next tasks.
If Explorer is not ready by January 4, defer its activation rather than compromise quality.
Proceed with the approved implementation scope once GitHub coordination and branch alignment are confirmed.
