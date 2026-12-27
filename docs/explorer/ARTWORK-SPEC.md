# Explorer artwork: final specification

For ChatGPT, who draws the pictures, and Claude, who adds them to the app. It covers the wide scene on My Day. The measurements come from the built screen at commit `bf53f49`, from 320px phones to 1600px computers. If that screen's layout changes, check them again.

**Style:** cinematic, stylized 3D. Mani approved the Neo-Bangkok 3D concept as the style reference on 2026-12-27. Give ChatGPT that picture along with each prompt. This replaces the earlier flat vector style.

The prompt wording was written before Claude had the picture. Where the two differ, follow the picture.

The approval covers the look. The Neo-Bangkok file itself still has to pass the checks below before it goes into the app.

## Prompt

Join three parts: the opening, one scene, then the ending.

**Opening:** Cinematic, stylized 3D illustration, very wide 2:1 format, like a frame from an animated film. Soft dawn light from low on the right, long gentle shadows and light haze in the distance. Smooth, slightly simplified shapes with clean, matte materials, not photorealistic. Pale sky blue at the top fading to pale apricot near the horizon. Leaf green planting, with purple #8250A0 and navy #003C69 accents. Few large forms and clear depth: simple foreground, sharp landmark, hazy background.

**Ending:** The left half is calm: only pale open sky above, with a low, simple strip of land or water along the very bottom. The landmark stands in the right half, in the lower half of the picture, and stays clear of the right edge. The top of the picture is plain pale blue sky with no strong clouds. Original artwork. No text, letters, numbers or logos. No real people or existing characters. Anyone shown is a teenager, not a small child.

## Scenes

| Program | Scene | Landmark | When |
| --- | --- | --- | --- |
| Neo-Bangkok 2040 | A riverside Bangkok district with green roofs, purple solar shade sails, a raised flood-safe walkway and an original temple-inspired spire. One bare street glows apricot in the heat. Calm river along the bottom. | Purple sails under the spire | Now |
| Shared scene | Rounded green hills and pale blue mountains. A cream path winds from the bottom centre up to a small purple flag on a hill. A few round trees. | Purple flag at the end of the path | Now |
| EcoCool | A community garden in strong heat. A purple shade sail protects thriving seedlings beside a post with a small sensor box. The unshaded row next to it droops. Low Bangkok shop-houses in the distance. | Shade sail over the seedlings | Now |
| Hex-City Thailand | Five hexagon platforms float on wide calm flood water, joined by flexible bridges. Each holds a small Thai-inspired house with a purple or apricot roof and a garden. One platform rides slightly higher. Nobody is in danger. | The linked hexagons | Now |
| Level Up Your Brain | A teenager seen from behind at a wide desk by a large window, adjusting three big dials for light, sound and time, like a studio engineer. Headphones, a plant and an open notebook. Quiet morning city outside. No brain pictures and nothing that suggests a diagnosis. | The three dials | Now |
| Solar Motion | A small student-built solar car with a tilted purple solar panel on a quiet test road. One strip of the panel is in the shadow of a single tree. Rounded green hills and blue mountains behind. | Tilted panel | When the program joins main |
| Mission Academy | A calm training deck on a small moon, open to a very pale dawn sky. Four open bays hold a star chart, a pendulum, a drafting table and a plant with a water filter. One crew seat is empty. | Empty crew seat | When the program joins main |
| My Creative Space | A long open worktop with a half-drawn comic page, a small architectural model, a camera and a sound recorder, each clearly mid-project. Tall windows and a soft apricot sky. | Half-built model | Hold: no Horizon screen uses it yet |
| App Development Studio | No scene until Mani describes the program. | To be decided | Hold: needs a description |

## File names

All files go in `src/features/lowerSecondary/`.

| Program | Program ID | File |
| --- | --- | --- |
| Neo-Bangkok 2040 | `neo-bangkok-2040-2026` | `art/neo-bangkok-2040-2026.webp` |
| Shared scene | (any program without its own) | `art/shared.webp` |
| EcoCool | `ecocool-smart-garden-2026` | `art/ecocool-smart-garden-2026.webp` |
| Hex-City Thailand | `hex-city-thailand-2026` | `art/hex-city-thailand-2026.webp` |
| Level Up Your Brain | `level-up-your-brain-2026` | `art/level-up-your-brain-2026.webp` |
| Solar Motion | `solar-motion-solar-car-2026` | `art/solar-motion-solar-car-2026.webp` |
| Mission Academy | No program ID yet | None yet |
| My Creative Space | Not a program | None yet |
| App Development Studio | Not found in SPARK | None yet |

Every other program shows the shared scene, never another program's picture.

## Where things go

| Part | Area | Rule | Why |
| --- | --- | --- | --- |
| Words | Left 52% | Only pale sky above the bottom 28%. Low, simple land or water is fine below that. No bright glare, dark cloud or fine detail. | Titles and the button sit here on computers. |
| Landmark | 56% to 92% across, 48% to 92% down | The whole landmark fits inside. | This part shows at every screen size. |
| Top | Upper 44% | Plain sky. A tall tip, such as a spire, may reach into it. | Tablets cut this part off. |
| Top edge | Full width | Fades to plain #D6ECFF. | On phones it meets a panel of that exact colour. |
| Left and right edges | Left 18%, right 5% | Nothing important. | The narrowest phones cut these off. |

Sky colours behind the words must be no darker than #B9CFE6. That keeps the navy text at about 8 to 1 contrast.

## File

| Item | Rule |
| --- | --- |
| Finished size | 2400 × 1200 pixels, 2:1. Make it as wide as the tool allows, then crop. |
| Format | WebP, sRGB, no transparency |
| File size | 220 KB or less. If that visibly harms the picture, Claude reports it instead of lowering the quality. |
| Name | The program ID, as in the table |
| Send to Claude | The original file at its largest size, not a screenshot or a chat preview. Add the exact prompt, the tool and the date. |
| Enlarging | An original narrower than 2400 pixels has to be enlarged, which softens it. Claude reports by how much. |

## Check before accepting

- Shrink it to 320 pixels wide. The landmark is still clear.
- Cut off the top 44%. The scene still makes sense.
- Cover the left half. Nothing important is lost.
- Squint. The landmark stands out, not the sky or the sun.
- There are no stray letters, extra fingers or copied buildings.
- Lime #96D700 isn’t used for anything big. It belongs to the main button.
- It looks like the same world as Neo-Bangkok: same light, materials and amount of detail.
- The sky has no visible bands or blocks after compression.
- Edges on the landmark stay crisp at full size.
- Someone who knows Thailand has checked the Thai details.

## Not needed now

- Dark versions. Explorer only has a light look today.
- A separate phone picture. Phones use the same file, cropped.
- Alt text. On this screen the picture is decoration, so screen readers skip it. A picture used anywhere else needs alt text in all three languages.
- Mission cards and achievement marks. No built screen uses them yet.

## Adding a picture

1. ChatGPT sends the files and details above to Mani.
2. Mani accepts or returns each picture.
3. Claude adds the file and one line in `missionScene.js`, then checks it on phone, tablet and computer sizes, in calm view and in three languages.

Calm view never loads the picture.
