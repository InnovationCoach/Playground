/**
 * Each program's own picture and a short, plain way to say what it is, for Skyline's
 * cards. The full official title stays on the program's page. Pictures are our own
 * 3D scenes. Pure, tested in tests/skyline.test.jsx.
 *
 * A mission with new artwork has a `view`: how its Projects cover shows it. `place` is
 * the real setting, `studio` the product taken apart with its parts labelled, `science`
 * a close-up or data picture. `place` also names the picture of the setting, for Today;
 * `aside` moves that picture right when its subject would sit under the words.
 */
import campus from './art/campus.webp?url&no-inline';
import geckoCover from './art/covers/biomechanics.webp?url&no-inline';
import brainCover from './art/covers/brain.webp?url&no-inline';
import ecocoolCover from './art/covers/ecocool.webp?url&no-inline';
import productCover from './art/covers/product.webp?url&no-inline';
import roboBuddyCover from './art/covers/robo-buddy.webp?url&no-inline';
import solarCover from './art/covers/solar.webp?url&no-inline';
import vitalFlowCover from './art/covers/vital-flow.webp?url&no-inline';
import voyagerCover from './art/covers/voyager.webp?url&no-inline';
import microgrid from './art/microgrid.webp?url&no-inline';
import bunker from './art/missions/bunker.webp?url&no-inline';
import geckoPlace from './art/places/biomechanics.webp?url&no-inline';
import brainPlace from './art/places/brain.webp?url&no-inline';
import ecocoolPlace from './art/places/ecocool.webp?url&no-inline';
import exodus from './art/places/exodus.webp?url&no-inline';
import genesis from './art/places/genesis.webp?url&no-inline';
import hexCity from './art/places/hex-city.webp?url&no-inline';
import kinetic from './art/places/kinetic.webp?url&no-inline';
import neoBangkok from './art/places/neo-bangkok.webp?url&no-inline';
import passion from './art/places/passion.webp?url&no-inline';
import roboBuddyPlace from './art/places/robo-buddy.webp?url&no-inline';
import solarPlace from './art/places/solar.webp?url&no-inline';
import streetpaws from './art/places/streetpaws.webp?url&no-inline';
import vitalFlowPlace from './art/places/vital-flow.webp?url&no-inline';
import voyagerPlace from './art/places/voyager.webp?url&no-inline';
import robot from './art/robot.webp?url&no-inline';

/** Part name, the point on the picture and where its label sits, in percent of a 16:10 picture. */
const CAR_PARTS = [['Clear cover', 68, 13.5, 79, 9], ['Solar cells', 62, 22, 79, 20], ['Batteries', 61, 47.8, 79, 38], ['Motor', 42.1, 59.8, 8, 80], ['Wheel', 74, 70.5, 82, 86]];
const ROBOT_PARTS = [['Head', 63, 18, 79, 10], ['Micro:bit', 59, 37, 79, 30], ['Distance sensor', 60, 52, 79, 48], ['Batteries', 26, 57, 6, 40], ['Motors', 60, 72, 79, 70], ['Foot', 63, 85, 79, 90]];
const TRUCK_PARTS = [['Printed body', 62, 16, 80, 8], ['Solar panel', 30, 42, 6, 28], ['Battery', 57, 64, 88, 56], ['Wheel', 72, 82, 84, 91]];
const LIGHT_PARTS = [['Cardboard model', 18, 63, 4, 53], ['Printed model', 42, 58, 24, 47], ['Case', 55, 24, 48, 9], ['Battery', 65, 28, 60, 9], ['Lights', 74, 28, 76, 9], ['Lens', 92, 28, 90, 9]];

const MISSIONS = {
  'kinetic-smart-energy-2026': { picture: kinetic, view: 'place', theme: 'Smart cities', title: 'Turn movement into electricity', line: 'Find out if footsteps can power a small light.', learn: 'site research, energy testing and costs.' },
  'ecocool-smart-garden-2026': { picture: ecocoolCover, view: 'science', place: ecocoolPlace, scale: ['Cool', 'Hot'], caption: 'Heat in a garden. Illustration.', theme: 'Climate engineering', title: 'EcoCool: design a cooler city', line: 'Protect a community garden from extreme heat.', learn: 'sensors, heat data and saving water.' },
  'solar-motion-solar-car-2026': { picture: solarCover, view: 'studio', place: solarPlace, aside: true, parts: CAR_PARTS, theme: 'Physics and engineering', title: 'Solar Motion: build a solar-powered car', line: 'Test how sunlight, angle and shade change the power you get.', learn: 'solar power, forces and fair testing.' },
  'interstellar-ark-horizon-2026': { picture: exodus, view: 'place', theme: 'Space exploration', title: 'Project Exodus: a new home in space', line: 'Keep a crew healthy on a long trip to a distant planet.', learn: 'closed-loop farming and habitat design.' },
  'hex-city-thailand-2026': { picture: hexCity, view: 'place', theme: 'Climate adaptation', title: 'Hex-City: design a floating city', line: 'Build a community that makes its own food, water and energy.', learn: 'modular design and storm resilience.' },
  'neo-bangkok-2040-2026': { picture: neoBangkok, view: 'place', theme: 'Future cities', title: 'Neo-Bangkok 2040: redesign a city block', line: 'Keep a real Bangkok block cool, safe from floods and fun for everyone.', learn: 'city design and clean energy.' },
  'robo-buddy-companion-2026': { picture: roboBuddyCover, view: 'studio', place: roboBuddyPlace, parts: ROBOT_PARTS, theme: 'Robotics', title: 'Robo-Buddy: build a walking desk pet', line: 'Design, print and code a small robot that reacts to touch and light.', learn: '3D design, servo motors and coding.' },
  'biomechanics-robotics-2026': { picture: geckoCover, view: 'science', place: geckoPlace, caption: 'Tiny hairs under a gecko’s toe. Illustration.', theme: 'Robotics and biology', title: 'Build robots that move like animals', line: 'Study how animals move, then build and code a robot that copies them.', learn: 'forces, electronics and micro:bit coding.' },
  'project-voyager-rc-solar-2026': { picture: voyagerCover, view: 'studio', place: voyagerPlace, parts: TRUCK_PARTS, theme: 'Mechanical engineering', title: 'Project Voyager: a truck that charges in the sun', line: 'Design a truck body and a solar bay to charge its battery.', learn: '3D design, solar power and track testing.' },
  'project-vital-flow-2026': { picture: vitalFlowCover, view: 'science', place: vitalFlowPlace, scale: ['Slow', 'Fast'], caption: 'Blood speed. Illustration.', theme: 'Biomedical engineering', title: 'Vital Flow: keep the blood moving', line: 'Design a leak-proof system that carries oxygen to fingers and toes.', learn: 'circulation, pressure and stress testing.' },
  'streetpaws-animal-rescue-2026': { picture: streetpaws, view: 'place', theme: 'App design', title: 'StreetPaws: an app to help street animals', line: 'Help your community feed, heal and adopt animals safely.', learn: 'interviews, app design and user testing.' },
  'entrepreneurship-product-creation-2026': { picture: productCover, view: 'studio', parts: LIGHT_PARTS, theme: 'Business', title: 'Invent a product people want', line: 'Find an everyday problem, build a first version and pitch it.', learn: 'customer research, costs and pitching.' },
  'storytelling-genesis-2026': { picture: genesis, view: 'place', theme: 'Storytelling', title: 'Genesis Engine: build your own movie universe', line: 'Create the characters, the world and the story.', learn: 'world building and scriptwriting.' },
  'passion-project-blueprint-2026': { picture: passion, view: 'place', theme: 'Your own idea', title: 'Passion Project: start from what you love', line: 'Turn an interest into a real project that helps someone.', learn: 'planning, making and using feedback.' },
  'level-up-your-brain-2026': { picture: brainCover, view: 'science', place: brainPlace, caption: 'Pathways in a brain. Illustration.', theme: 'How you learn', title: 'Level Up Your Brain', line: 'Turn focus, visual thinking and gaming habits into a toolkit that helps different minds.' },
  'net-zero-microgrid': { picture: microgrid },
  'project-arachne': { picture: robot }
};
const ACTIVITY_PICTURES = { bunker, solar: solarCover, hexgrid: hexCity };

const missionOf = (id) => (Object.hasOwn(MISSIONS, id || '') ? MISSIONS[id] : {});

/** A program without its own picture shows the campus, never another program's picture. */
export const pictureFor = (programId) => missionOf(programId).picture || campus;
export const activityPicture = (id) => (Object.hasOwn(ACTIVITY_PICTURES, id || '') ? ACTIVITY_PICTURES[id] : null);

const firstText = (...values) => values.find((text) => typeof text === 'string' && text.trim())?.trim() || '';

/** What a card says. A program a coach wrote keeps its own title and question. */
export function missionWords(program) {
  const own = missionOf(program.id);
  return {
    picture: own.picture || campus,
    place: own.place || own.picture || campus, aside: own.aside || false,
    view: own.view || null, parts: own.parts || null, scale: own.scale || null, caption: own.caption || '',
    theme: own.theme || '',
    title: own.title || firstText(program.title),
    line: own.line || firstText(program.drivingQuestion, program.description),
    learn: own.learn || ''
  };
}
