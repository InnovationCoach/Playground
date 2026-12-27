# SPARK Explorer: audit and design for ages 11–14

2026-12-27 · Mani

**Recommendation:** turn SPARK’s existing 11–14 layout into My Day, with one clear next action, one help button and comfort settings the learner controls. Most parts already exist, so this needs no second version of SPARK.

- **Biggest problem:** learners get three different answers to “what do I do now?”, and on the live site they cannot start a conversation with a coach.
- **Biggest opportunity:** a calmer four-section layout is already built and switched off.
- **For January 7:** seven small changes, led by fixing coach approval and showing one next step.
- **For later:** Ask Spark for a pilot group, comfort settings everywhere, and Solar Motion as the model mission.

**Status:** design direction approved on 2026-12-27. See [BRIEF-AND-APPROVAL.md](BRIEF-AND-APPROVAL.md) for the scope.

> Safeguarding details are held privately and are left out of this public repository. Ask Mani for access before working on safeguarding.

## 1. Current experience audit

SPARK has strong learning tools, but a learner has to find the next step, the right tool and the right person on their own. That is hardest for learners who need help with starting, organising or asking.

### Three findings that matter most

1. **SPARK gives three answers to “what do I do now?”** For one test learner, the dashboard said The Passion Project Blueprint, Home said “Write your How-might-we problem” for the term project, and Goals suggested three other projects.
2. **A learner on the live site has no direct way to start a conversation with a coach.** Messages says “Your coach will start a chat with you or your class”. The dashboard’s “Ask my coach” link leads to that same page. The working “Ask my coach” button is inside Ask Spark, which is switched off in the live build.
3. **A calmer layout for ages 11–14 is already built, and nobody can see it.** It has four sections, a Calm mode switch and one main action. The server already sends the age check it needs, but the app ignores it.

### How much is on each screen

Counted on a 385 × 812 phone screen with one test learner. “Controls” are links, buttons and fields.

| Screen | Controls before scrolling | Controls on the page | Length in phone screens |
|---|---|---|---|
| Mission page (Passion Project) | 18 | 50 | 3.0 |
| My project | 15 | 54 | 4.1 |
| Portfolio maker | 15 | 33 | 2.8 |
| My Dashboard | 14 | 105, including slides out of view | Slides, each scrolls |
| Creative Space (My space) | 14 | 51 | 7.4 |
| Goals | 11 | 61 | 4.9 |
| **Unused 11–14 dashboard** | **12** | **20** | **2.5** |

### The ten areas

| Area | What works | Unnecessary load | Missing | Simplify |
|---|---|---|---|---|
| Login and onboarding | Clear sign-in; the tour can be skipped and replayed | A welcome page, then a four-step tour before any real work; the tour names coaches who are made up | A first small success; a choice of comfort settings | Replace the tour with one two-minute real task |
| Student dashboard | One clear project button; finished work is shown | Five slides, a sidebar, All tools and 14 controls before scrolling | How long the step takes and why it matters | Lead with one action; move the rest down |
| Daily learning activities | Goal steps can repeat daily, weekly or once | Goals, quests, map and courses each make their own list | One plan for today | One list with three rows |
| My Quest and PBL | Read Aloud, Easy-Read, a five-minute timer, sentence starters, resubmission | Tabs, stage cards, support bar and steps stack up before the task | Photo upload in the evidence form (it takes a link); time per step | Show one step; keep supports behind one button |
| My Creative Space | Real making tools: 3D, Canva, micro:bit, labs | 7.4 phone screens, separate from the mission that needs it | A reason to open each tool today | Open the right tool from the mission |
| My Universe | Best comfort settings in SPARK: read aloud, no countdown, calm visuals, easier reading | Its settings do not apply anywhere else | A link back to today’s plan | Use its comfort settings everywhere |
| Goal setting | Strengths list and “What helps me”; never asks about a diagnosis | 61 controls; level, streak, charge and sound beside each goal | The learner’s “what helps me” choices do not change any other screen | One goal and one step first |
| My Progress and portfolio | Says it shows what is done, not speed or comparison | Progress, Portfolio, Portfolio maker, My space and Competencies overlap | One place for coach feedback | One section with work, feedback and skills |
| AI Tutor and coaching | Ask Spark gives hints in five levels and does not write final answers | Two assistants, both with floating buttons that cover content on a phone | Help me start as its own mode, challenge me, help me organise | One assistant |
| Learner to coach | Coach feedback and revision requests arrive as notifications | Feedback sits at the end of a mission page | A learner-started question to a coach | One help button that ends with a person |

### What this means for different twice-exceptional learners

These are needs, not types of child. One learner may have several, and they change from day to day.

| Need | Where SPARK helps today | Where it gets in the way |
|---|---|---|
| Starting a task | Five-minute timer, sentence starters | Three competing next steps |
| Organising | Mission stages, goal steps | Work spread over five overlapping places |
| Attention | Focus sounds and timers, as an optional dashboard widget | Moving, floating and stacked elements |
| Communication | Voice messages; “say it instead of writing” in goals | Cannot open the conversation |
| Emotional regulation | Check-in, “Stuck, or not feeling this one?” | The check-in does not lead to a coach |
| Advanced ability | “Stretch Inquiry”, extension tasks | Stretch is described as harder content, not more open problems |

**Live site and my engagement branch.** The branch (`ad0b9d1`) adds the “Look what you did” panel, a goals button that covers nothing, clearer wording and working finished goals. It does not change the findings above.

## 2. Existing feature inventory

Most of the brief can be built from parts SPARK already has. The work is mainly connecting and removing, not adding.

| Existing feature | State today | Use it for |
|---|---|---|
| 11–14 layout (Dashboard, Learning, Universe, Portfolio, Calm mode) | Built, off for every account; its page heading is dark text on dark blue | The shell for My Day |
| Age and layout check from the server | Sent by the server code; not read by the app; I found no staff screen to set it | Choosing who sees the layout |
| “Start here” logic | Live on the dashboard | The single next action |
| Four-step mission cockpit | Live | The mission player |
| Pace choices: Visual & Guided, Independent Builder, Stretch Inquiry | Live; remembered on one device | Support and challenge as separate choices |
| Read Aloud, Easy-Read, five-minute timer | Live, inside missions only | Comfort settings |
| My Universe comfort settings | Live, My Universe only | Comfort settings for all of SPARK |
| Focus sounds and 15/25/45-minute timers | Live as an optional widget, off the main path | Optional focus timer |
| Goals: strengths and “What helps me” | Live; the coach can see it | Personalising by the learner’s own choice |
| Ask Spark companion | Built; off in the live build | The Spark companion |
| Older ✨ Spark AI Assistant | Live | Retire once Ask Spark is approved |
| Evidence, coach review, revision, notification | Live; approval can fail (see section 9) | Show it, coach feedback |
| Portfolio maker uploads | Live | Photo evidence |
| Messages with files and voice | Live; coaches start chats | Coach conversation |
| Solar Motion program and six tools | Draft on Gemini’s branch; not live | The reference mission |
| Font size, contrast, difficulty and pace form | In the code; not connected to any screen | Do not revive: it asks learners to pick a level |

## 3. Educational gap analysis

The largest gap is executive function support at the moment of starting. The content itself is rich enough.

| What good practice asks for | SPARK today | Gap | Strength of evidence |
|---|---|---|---|
| Help learners set goals, plan for challenges, organise and monitor progress ([UDL 3.0](https://udlguidelines.cast.org/more/frequently-asked-questions/)) | Separate tools for each | Not joined into one daily routine | Widely used framework |
| Start from strengths and interests, with support for uneven profiles ([2025 review](https://www.frontiersin.org/articles/10.3389/feduc.2025.1696805/full)) | Strengths are collected in Goals | Not used when suggesting work | Widely recommended; outcome studies are few |
| Familiar design, few distractions, no reliance on memory ([W3C](https://www.w3.org/TR/coga-usable/design_guide.html)) | Good inside one mission step | Navigation asks learners to remember where things live | Accessibility guidance |
| Plans in the form “if this happens, I will do that” ([Gawrilow et al.](https://www.socmot.uni-konstanz.de/sites/default/files/Gawrilow_Gollwitzer_Oettingen_Executive_Function_JSCP_2011.pdf)) | None | No “if I get stuck, I will…” prompt | Small lab studies with children with ADHD; starting tasks was not measured directly |
| AI that guides instead of answering ([Bastani et al., 2025](https://papers.ssrn.com/abstract=4895486)) | Ask Spark is built this way | The live assistant is the older one | One school, maths; the guided version largely removed the harm to later unaided work |
| Game elements used lightly ([meta-analysis](https://link.springer.com/article/10.1007/s11423-023-10337-7)) | XP, levels, streaks, badges, credits, charge | Too many systems at once | Small positive effect, mostly in older students |

**Challenge and support are mixed together.** A learner can need short instructions and a very hard problem at the same time. Today “Visual & Guided” and “Stretch Inquiry” sit on one scale, so choosing one means giving up the other.

**Some wording labels learners.** The mission “Level Up Your Brain: Focus, Dyslexia & Gaming Superpower” speaks to “your ADHD brain”, and My Universe has a “2e Comfort & Focus” button. That assumes something about whoever opens it. A coach can still offer the mission to a learner who wants it.

## 4. Proposed navigation

Use the four-section layout that already exists for ages 11–14 and rename three sections. No new version of SPARK is needed.

My Day, My Quest, My Universe and My Progress, plus two tools that are always in the same place: **I need help** and **More**.

- **Names.** My Dashboard becomes My Day, My Learning becomes My Quest, and My Portfolio becomes My Progress.
- **Creative Space** opens from the mission step that needs it. It also stays under More for free making.
- **More** holds courses, community, messages and account settings.
- **Every existing address keeps working**, so saved links and coach links do not break.
- **Learners aged 15 and over** keep the current layout.

## 5. Dashboard wireframes

My Day opens on one action with its reason and its length. The wireframes are proposals and have not been tested with learners.

Phone and desktop, top to bottom: greeting; the next-action card (title, why it matters, length when recorded, first small step, one main button); what is finished today; the coach’s latest feedback; one help button. Pictures of the wireframes are in the private design document.

**How the next action is chosen**, in this order: a coach’s revision request, the mission step in progress, a goal step due today, then a suggestion. (As built, a goal step the learner chose for today still comes before the mission step. See EXP-001 in the backlog.) It uses the existing “Start here” logic, so Home and Goals must show the same answer.

**States to design:** no class yet, nothing started, waiting for a coach, everything done today, and could not load. “Waiting for a coach” offers something useful to do meanwhile.

**Left out on purpose:** streaks, countdowns, rankings, unread totals and anything that counts what was missed. XP and badges stay in My Progress.

## 6. A 12-year-old’s learning day

Kai is an invented learner: 12, strong at physics ideas, finds it hard to start and to write at length. The day uses Solar Motion Stage 2, “Investigate solar energy”, in one 90-minute session. The timings are a proposal.

| Time | What Kai does | Where in SPARK | Ready today? |
|---|---|---|---|
| 0–5 min | Opens My Day, reads one card and taps “Start with one small step” | My Day | Partly: one main action exists, without length or reason |
| 5–10 | Looks at a picture of a tilted panel and says a prediction aloud to a partner | Mission, step 1 | Partly: the introduction is text and an activity list |
| 10–20 | Learns the idea: a panel gets most light when it faces the light directly | Mission, step 1, with Read Aloud | Yes, in the draft mission |
| 20–35 | Tries tilts of 0°, 15°, 30° and 45° in the Solar & Circuit Lab; rows are marked “Simulated” | Creative Space tool, opened from the mission | Yes, in the draft mission |
| 35–40 | Takes a break; the step is saved | Optional timer | Partly: the timer is separate |
| 40–65 | Sets a real low-voltage panel on a stand and measures it at the same tilts, with an adult present | Hands-on; rows are marked “Measured” | Yes, in the draft mission |
| 65–75 | Chooses how to show it: photo, table, sketch or short talk with a partner | Mission, step 4 | Partly: table and link yes; photo upload is only in Portfolio |
| 75–80 | Completes “I expected… I found… because…” | Mission, step 4 | Yes |
| 80–85 | Checks the summary and sends it to the coach | Mission, step 4 | Yes |
| 85–90 | Sees what is finished and what comes next | My Day | Partly |
| Later | The coach names one strength and one next question; it appears first on My Day | Notification, then My Day | Partly: a notification only |

**When Kai gets stuck** at the second measurement, “I need help” opens Spark at that step. Spark asks what Kai kept the same, then offers a hint. If that does not help, Spark drafts a message to the coach, and Kai edits it before sending.

**When Kai wants more**, the challenge is open: “At what tilt would the power fall to half? Predict it, then test it.” The simple model predicts 60°. Choosing it does not remove any support.

**Safety stays with people.** This is a test stand, not the car. Building the car waits for the Stage 4 coach approval, and powering its motor waits for the Stage 6 adult check. Spark cannot give either approval.

## 7. Mission framework and Spark companion

Every mission uses the same four steps, so learners only have to learn the pattern once. The steps rename the four that the mission page already has.

Understand → Learn and try → Make → Show and reflect. One step is open at a time, with hints, Read Aloud and “Go further” beside it.

### Mission template

| Part | What the author writes | Already in Solar Motion |
|---|---|---|
| Challenge | One question worth solving, with no single right answer | Yes, the driving question |
| Visual introduction | One picture or a clip under 90 seconds, with a text version | To add |
| Learning goals | Up to three, starting “I can…” | Yes, needs shorter wording |
| Steps | Three to six; each has one action, a length and a clear finish | Partly: written as 90-minute sessions |
| Hints | Three, from a question to a worked example with different numbers | Partly: worked example and Spark’s hint levels |
| Go further | An open extension on the same idea | Yes, but tied to ages 15–18 |
| Practical activity | Something made or measured, materials, a no-kit option, safety and approval points | Yes |
| Evidence | At least three ways to show the same goal | Partly |
| Reflection | One prompt; type, say or draw | Yes, as text |
| Coach feedback | One strength, one question, one next step | Review exists; this format is new |

**One change to Solar Motion:** offer its “Advanced” work to any learner who chooses it. It is currently labelled for ages 15–18, which sets challenge by age.

### Spark companion

Build on Ask Spark. It already guides rather than answers, and lets learners edit what they send to a coach.

| Mode | Today | What to do |
|---|---|---|
| Help me start | “I’m stuck” is close | New prompt: name the first two-minute action |
| Explain differently | Exists | Offer picture, example or shorter words |
| Give me a hint | Exists | Keep |
| Challenge me | Missing | New prompt: a harder question, never the answer |
| Help me organise | Missing | New prompt: turn the learner’s own words into up to three steps |
| Help me reflect | “Review my thinking” is close | Use the mission’s reflection prompt |
| Help me ask my coach | “Ask my coach” exists | Offer it at every point, with a draft to edit |

Show three modes at first, chosen by the step: starting, working or finishing. The rest sit behind “More ways to help”. The new modes need changes on the server, which Gemini owns.

## 8. Accessibility and safeguarding

Learners choose their own supports, can change them at any time, and never have to explain why.

### Comfort settings

| Setting | Rule | Today |
|---|---|---|
| Calm view | No decorative motion, fewer pictures, fewer cards | In the unused 11–14 layout and in My Universe |
| Text size | Three sizes on every screen, with nothing cut off | Missing |
| Easier reading | Wider spacing and shorter lines | Missions and My Universe only |
| Shorter instructions | Same task and goal, fewer words, written by the author | Missing |
| Read aloud | Any instruction, with a visible stop | Missions and My Universe only |
| Picture schedule | Today’s steps as icons with words | Missing |
| Focus timer | Off until chosen; counts up or down; no penalty | Exists |
| Ways to show work | Photo, table, sketch, text, or voice where allowed | Partly |
| Challenge | Chosen for each task, separate from support | Mixed with pace today |

Settings follow the learner’s account, not one device. New screens meet WCAG 2.2 level AA: keyboard use, visible focus, 4.5:1 text contrast and no meaning by colour alone. Touch targets are at least 44 pixels, which is stricter than AA.

### Safeguarding and privacy

1. **No diagnosis.** SPARK never asks for, guesses or displays one, and never sets a level from age.
2. **No hidden watching.** The code includes a tracker that treats pauses and clicks as signs of struggle and can open the assistant by itself. It is on by default. I found nothing that sends it clicks, so it is probably inactive. Remove it, along with the “SEN” wording.
3. **Openness.** Learners see that a coach can see how Spark helped them, before they type.
4. **More items are held privately.** They cover the safety check on AI messages, voice, and review before Ask Spark is turned on.

## 9. Prioritised backlog

January 7 is 11 days away, so that list holds small changes to screens that already exist. All of it belongs on the one agreed January release branch.

### A. Reuse as it is

- The 11–14 layout, Calm mode and the “Start here” logic
- The four-step mission page with Read Aloud, Easy-Read and the five-minute timer
- Goals: strengths and “What helps me”
- Coach review, revision requests and notifications
- Portfolio uploads, and the My Universe comfort settings as the model for all of SPARK

### B. Small improvements for January 7

| Order | Change | Why | Size | Owner |
|---|---|---|---|---|
| 1 | Fix coach approval, which fails when a mission stage lists no competencies (42 of 98 built-in stages) | Without it, feedback breaks for those stages | Small | Gemini |
| 2 | One next action: Home, dashboard and Goals show the same step | Ends the three competing answers | Small to medium | Claude |
| 3 | Add why, length where the mission states one, and a first small step to that card | Helps with starting | Small | Claude |
| 4 | Be honest about messaging, and have coaches open a chat with each pilot learner before launch | Gives every learner a person to ask | Small, no server change | Claude and coaches |
| 5 | Show one assistant button only, clear of content; remove the self-opening tracker | Less distraction | Small | Claude |
| 6 | Replace wording that labels learners | Dignity | Small | Claude, with a coach |
| 7 | Fix the 11–14 layout’s unreadable heading and covered menu, rename its sections, and prepare a pilot switch that stays off | Makes My Day possible for a small named group | Medium | Claude; Mani approves who sees it |

**Correction, 2026-12-27:** item 7 first said to connect the layout to the server’s check. Draft pull request 46 lists blockers that must be settled first, so the layout is only prepared and stays off.

Item 7 should slip if testing is not finished by January 4. Items 1 to 6 help every learner without it.

### C. Larger improvements for later

| Order | Change | Depends on |
|---|---|---|
| 1 | Ask Spark for a pilot group, replacing the older assistant | Safety review, Mani’s approval, server setting |
| 2 | Learners can start a conversation with their own coach | Access rules from Gemini, school policy |
| 3 | Comfort settings on every screen, saved to the account | Saved-settings contract from Gemini |
| 4 | Solar Motion rebuilt to the mission template | Coach review of kit and safety; server deploy for its AI modes |
| 5 | Photo upload in the evidence form | Storage contract from Gemini |
| 6 | Four new Spark modes | Items 1 and 4; Gemini |
| 7 | Support and challenge as separate choices | Shorter instructions and open extensions for each mission |
| 8 | Picture schedule and “if I get stuck, I will…” prompt | Testing with learners |
| 9 | Merge Portfolio, Portfolio maker, My space and Competencies into My Progress | Item 7 of the January list |

### Decisions for Mani

- Which learners see the 11–14 layout first, and who confirms their age. Setting this changes real accounts, so it needs its own approval.
- Whether Solar Motion stays a draft on January 7. I recommend that it does, because no coach has yet reviewed its kit and safety rules.
- Whether the older assistant stays on until Ask Spark passes review. I recommend yes, without the self-opening tracker.

## 10. Acceptance criteria and testing plan

The design works if learners can start, find help and show their work without an adult explaining the screen. The learner targets are starting points to adjust after the first session.

### Acceptance criteria

| Area | It is done when |
|---|---|
| Next action | Home, My Day and Goals name the same step for the same learner, in all five states |
| Next action | The card shows a reason, and a length whenever the mission has one; it never invents a length |
| Focus | One main button before scrolling; no more than 10 controls before scrolling on a 385-pixel phone (12 in the unused layout today) |
| Help | One help button on every learner screen, covering nothing; a person is at most two taps away |
| Challenge | Every support can be on while “Go further” is open |
| Access | Works by keyboard and screen reader, at 200% zoom, with reduced motion, in English, Thai and Chinese |
| Wording | No diagnosis words, streak losses, rankings or countdowns in the learner view |
| Privacy | No new data is collected, and coaches see nothing learners have not been told about |
| Everyone else | Learners outside the group, coaches and parents see no layout change; old links still work |
| Checks | All existing tests and the build pass; new behaviour has its own tests |

### Testing plan

1. **Before any preview:** automated tests, keyboard and screen reader checks, and phone, tablet and desktop checks with made-up accounts on local test servers.
2. **Coach review:** two coaches walk Kai’s day and mark any wording, safety or workload problem.
3. **Learner sessions:** five to eight learners aged 11–14 with different needs. Parents agree and learners say yes. Sessions last 30 minutes, with a familiar adult, and can stop at any time.
4. **Small pilot:** one class for two weeks, with a named coach and a way to switch back to the current layout.

| Learner task | First target |
|---|---|
| “Show me what you would do now” | Starts the right step within 60 seconds, without help |
| “You are stuck. What would you do?” | Finds help within two taps |
| “Make this easier to read” | Changes a comfort setting without help |
| “Show your coach what you did” | Sends evidence in a form they chose |
| “Is this too easy, right or too hard?” | Nobody reports that using support made the work too easy |

Ask how it felt as well as whether it worked. Do not compare learners, and do not use time on screen as a measure of success.

## Sources and limits

- **Versions.** Screens were seen running on `ad0b9d1`, the live version `9b0f481` plus learner-screen fixes, with made-up accounts. Live was checked signed out and through its published code. No real learner account was opened.
- **Solar Motion** was read as code on `integration/solar-motion-live-baseline` (`e845f91`), not run.
- **The unused 11–14 layout** was switched on only in a private local copy.
- **Not checked on screen:** the live site signed in, Thai and Chinese layouts, screen readers, and coach screens in this round.
- **Research** was read as search results and summaries, not full papers. I found no good study of visual schedules for this age group, so that idea needs testing.
- **Nothing was changed** in the product, its data, its rules or any branch for this work.

Further reading: [UDL graphic organiser](https://udlguidelines.cast.org/static/udlg3-graphicorganizer-digital-nonumbers-nobullets-prea11y.pdf), [twice-exceptional learners](https://link.springer.com/chapter/10.1007/978-3-319-77004-8_20), [strengths-based approaches](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12189878/), [gamification over time](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10448467/).
