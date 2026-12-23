# My Universe comic stories: character bible and art rules (Phase 2)

Status: **draft for Mani's approval** (Phase 2 gate: "Mani approves the cast and the style").
Written by Claude on 2026-12-04 from the first portraits Gemini made on `feature/universe-comic-art`.
Every image prompt repeats the house style line and the character's **look** text word for word, and
attaches that character's approved sheet as a reference image.

## Rules that apply to every image

1. **Original characters only.** Never name, copy or imitate an existing comic, film, game, studio or
   franchise, its characters, costumes, logos or emblems. No brand names in prompts, file names, code
   or docs.
2. **Every crew role has one hero face, whoever holds it.** Mani decided on 2026-12-04 that learners
   and classmates wear their role's AI hero portrait as an avatar, with their own name shown beside it.
   The heroes are original characters, never likenesses of real children: prompts never include a
   learner's name, photo or description.
3. **Age fit (grades 4–12).** No weapons, no injuries, no fear or horror imagery, no romance, nothing
   suggestive. Suits are practical work gear. Storms and danger are shown as weather, not as threats
   to a person.
4. **At most 3 characters per panel**, because consistency drops beyond that.
5. **No text in the image.** Captions, speech and sound effects are added by the app, so they can be
   read aloud, translated and edited.
6. **Every image is seen by a person before it ships** and is recorded in the art manifest
   (`src/features/universe/playground/story/art-manifest.json`; sheets use `kind: "sheet"`) with its prompt, model, date and review status.

## House style line (paste into every prompt)

> Original all-ages science-fiction comic-book illustration. Bold clean ink outlines, cel shading with
> soft gradients, subtle halftone dots, glowing neon accents, expressive friendly faces with large
> eyes, dynamic but calm poses. Deep navy night palette with one bright role colour per character.
> No text, no letters, no logos, no emblems from existing franchises.

## Fixed formats

| Asset | Size | Aspect | Folder |
| --- | --- | --- | --- |
| Character sheet (reference only, not shipped) | 2048 × 1024 | 2:1 | `tools/story-art/sheets/<id>.webp` |
| Portrait (shipped) | 384 × 384 | 1:1, head and shoulders, face in the top half | `public/cosmos/story/characters/<id>.webp` |
| Mood background (shipped) | 960 × 540 | 16:9, no characters | `public/cosmos/story/scenes/<mood>.webp` |
| Panel illustration (shipped) | 960 × 540 | 16:9, keep the bottom third calm for speech bubbles | `public/cosmos/story/panels/<storyId>/<sceneId>-<n>.webp` |

WebP, quality about 80. Total art per mission under 2 MB.

## Palette tokens

| Role | Colour | Accent |
| --- | --- | --- |
| Engineer | #f59e0b amber | #fde68a |
| Scientist | #22c55e green | #bbf7d0 |
| Systems Technologist | #22d3ee cyan | #cffafe |
| Designer | #f472b6 pink | #fbcfe8 |
| Navigator | #60a5fa blue | #bfdbfe |
| Community Envoy | #a78bfa violet | #ddd6fe |
| Health Officer | #f43f5e rose | #fecdd3 |
| Mission Control | #38bdf8 sky | #bae6fd |

## The cast

Each character is an AI crewmate: a friendly holographic helper with a human look. They are about
14–16 in appearance, never adults in charge of children and never younger than the learners.

### Kai, AI Engineer (engineer)
- **Look:** spiky black hair, warm brown eyes, amber flight goggles pushed up on the forehead,
  amber-and-charcoal armoured work suit with hexagon panels, one glowing amber glove holding a
  wrench of light.
- **Personality:** confident and practical, likes things that stay rigid. Says "Let's test it."
- **Never:** angry, or using the wrench as a weapon.

### Mira, AI Scientist (scientist)
- **Look:** long dark braid, brown skin, green lab goggles with round lenses on her head, green
  and silver lab suit with shoulder plates, holding a glowing sample vial.
- **Personality:** calm and curious, reads data before deciding. Says "What does the data say?"

### Byte, AI Systems Technologist (technologist)
- **Look:** short twisted locs, dark skin, navy hooded tech jacket with glowing cyan circuit lines,
  fingerless cyan gloves, floating rings of abstract light around both wrists, with no letters or
  numbers.
- **Personality:** quick and playful, loves sensors and rules. Says "If this, then that."

### Juno, AI Designer (designer)
- **Look:** black bob with magenta streaks, light skin, dark violet suit with a flowing pink scarf,
  holding a glowing stylus that draws pink light lines.
- **Personality:** imaginative and careful about scale. Says "Let's sketch it first."

### Orin, AI Navigator (navigator)
- **Look:** wavy brown hair, light skin, a cyan holographic monocle over one eye, blue flight suit
  with a gold collar ring and teal lights, star-map orbits around him.
- **Personality:** steady, thinks in routes and time. Says "Here's the safest way."

### Sela, AI Community Envoy (envoy)
- **Look:** long dark wavy hair, brown skin, lavender-and-white suit with a short violet cape and a
  four-point star badge on the chest (an original emblem, not a franchise one).
- **Personality:** warm and fair, makes sure nobody is left out. Says "Who haven't we asked?"

### Nira, AI Health Officer (medic)
Added 2026-12-13 for the 7th role. **Draft for Mani's approval.**
- **Look:** short curly copper-red hair in a high puff, medium-tan skin with light freckles,
  rose-and-white padded work suit with a soft collar, a glowing rose wrist band that projects a
  simple heartbeat line of light (no letters or numbers), a clear water flask clipped at the hip.
- **Personality:** gentle and alert, checks on everyone first. Says "Water, rest, then work."
- **Never:** needles, blood, wounds or hospital scenes. No cross emblem of any colour (the red cross
  is a protected symbol): health is shown with the heartbeat line and the water flask.

### Thalassa Control (control, the mission's radio voice)
- **Look:** short dark-blue hair, light skin, silver-and-white uniform, a glowing earpiece with a
  thin microphone, shown inside a round hologram frame. An adult (the only one in the cast) because
  this is mission control; always on a screen or radio, never on site.
- **Personality:** clear and encouraging. Never scolds.

## Character sheets

For each of the seven AI crew and Control, generate one sheet on the Pro image model: a turnaround
(front, side, back) and four expressions (happy, focused, surprised, encouraging), on a plain light
background. Generate up to five tries each, pick the best, and record it in the manifest with
`kind: "sheet"`. Mani approves one sheet per character before any panel is made. Portraits that do not
match the approved sheet are regenerated.

## Storm Shelter panel list

Phase 2 illustrates Storm Shelter panel by panel. Panels with characters use their sheet as a
reference. Every role is drawn as its hero, whether an AI or a learner holds it. Mood backgrounds stay as the
fallback for any panel that has no illustration yet.

| Panel | Shows |
| --- | --- |
| s1-1 | Landing pad beside a small sea settlement on a calm evening |
| s1-2 | Radio mast with a hologram of Thalassa Control |
| s2-1 | Storm clouds rolling in; Mira reading a pressure gauge |
| s2-2 | Settlers holding their hats in a gust; Sela with them |
| s3-1 | Map table: the high ridge and the low rock quarry; Orin pointing |
| s3-2 | Juno and Byte comparing the two sites on a hologram |
| s4-1 | Both sites marked on the map, Control hologram above it |
| s5-ridge-1 | Crew carrying frame parts up a windy ridge; Kai in front |
| s5-quarry-1 | Rainwater running into the quarry; Mira checking water tanks |
| s6-1 | Six glowing stations around a shelter plan, one hero at each (at most 3 in focus) |
| s6-2 | Sela giving a thumbs up |
| s7-1 | Shelter frame going up as the first rain falls |
| s8-fail-1 | Gust shaking the half-built shelter, parts wobbling, nobody hurt |
| s8-fail-2 | Sela encouraging the crew |
| s8-win-1 | Lightning over the finished shelter, warm light inside |
| s8-win-2 | Shelter standing firm on the ridge, waves below (ridge branch) |
| s8-win-3 | Shelter snug in the quarry, wind above (quarry branch) |
| s9-1 | Sunrise over a calm sea, settlers waving outside the shelter |
| s9-2 | Radio mast glowing in the morning, Control hologram smiling |

## Review checklist (per image)

- Matches the approved sheet: hair, suit colour, prop and face.
- Follows every rule above, especially no franchise look-alikes and no likeness of a real child.
- The bottom third is calm enough for speech bubbles; the image reads at phone width.
- Alt text in the story still describes what the image shows.
- Recorded in the manifest with prompt, model, date, `reviewStatus` and, once approved, `approvedBy`.
