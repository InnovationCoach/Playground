# Living Universe across four galaxies

In My Universe, select an unlocked world you steward, choose a crew role and open 3D Build Bay. Save a connected Field Lab or Crew Pod. Thalassa starts its mission when demand exceeds supply. The other worlds start a survey on the first save with a connected consumer, even if the base already has power.

| Galaxy | Planet | Survey target |
| --- | --- | --- |
| Lyra | Thalassa | Restore the connected power grid |
| Lyra | Ignis | Two seismic anchors beside the lab |
| Lyra | Boreas | Eight hours of storage at current demand |
| Lyra | Pelagos | Rain gauge three steps from the pad |
| Lyra | Cinder | Four columns between wind sensors |
| Aurora | Aurelia | Two solar-shaded crew pods |
| Aurora | Glaciera | Four steps between gauge and anchor |
| Aurora | Pyros | Two anchors touching the pad |
| Aurora | Umbrion | Two battery banks touching the lab |
| Aurora | Veridia | Wind and rain instruments beside the lab |
| Cygnus | Nyxara | Seismic coverage along both pad axes |
| Cygnus | Koralis | Three corridor branches from the pad |
| Cygnus | Frostholm | Four beds beside geothermal anchors |
| Cygnus | Zephyria | Wind samples in northern and southern jetstreams |
| Cygnus | Obsidian Reach | Five steps between battery banks |
| Helix | Tempestra | Two wind sensors with adjacent backup |
| Helix | Vulcara | Three corridor exits from one pod |

These are fictional design rules. Distances count horizontal and vertical steps. The original gap is the target minus the initial reading, with a minimum of zero. For Thalassa, subtract original supply from demand. Save a connected, powered layout meeting the local target and submit the gap, explanation and reflection. Each learner earns 60 credits once per world. A role change does not reset that award.

The server uses the galaxy crew role, falling back to the learner's general role. Gemini receives simulation readings, role task, connected part names and limited progress context. It supplies only a title, question and hint. Invalid or unavailable responses leave a role-specific field mission in place. The server checks assignment, galaxy access, layout, readings, mission ID and version. Existing Thalassa clients may omit the planetId query parameter.

## Local verification

Run the following from the workspace checkout with a disposable Firestore emulator on port 8276.

```sh
FIRESTORE_EMULATOR_HOST=127.0.0.1:8276 node --test tests/living-planet.node.mjs
```

For the controlled Chrome flow, start the local SPARK emulators and use a fresh numeric fixture ID for both commands. Omit --boreas from both to test Thalassa.

```sh
FIRESTORE_EMULATOR_HOST=127.0.0.1:8088 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 GCLOUD_PROJECT=demo-hearisland-local node tests/integration/seed-living-thalassa.mjs 9001 --boreas
node tests/integration/living-student.mjs 9001 --boreas
```
