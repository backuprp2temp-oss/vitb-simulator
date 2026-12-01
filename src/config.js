// ---------------------------------------------------------------------------
// VIT Bhopal campus model — built from real OpenStreetMap geometry.
//
// Footprints, roads, footpaths, ponds and the sports field are generated from
// OSM data (see campus-osm.js) and projected onto a local tangent plane at
// 23.0755N, 76.8555E. Coordinates are metres: +X east, +Z south. The academic
// blocks, hostels, messes, food court and grounds sit where they actually are
// on the ground.
//
// Still an unofficial fan project: the campus is simplified to boxes for the
// game engine, a few amenities OSM does not map are placed approximately, and
// the boundary wall is a schematic outline rather than a survey of the fence.
// ---------------------------------------------------------------------------

import {
  OSM_BUILDINGS, OSM_ROADS, OSM_PATHS, OSM_PONDS, OSM_PITCHES,
} from './campus-osm.js';

// Drawing / map extent. The walkable campus is the polygon below.
export const BOUNDS = { minX: -700, maxX: 610, minZ: -430, maxZ: 430 };

// ---------------------------------------------------------------------------
// Campus boundary, traced clockwise from the north-west corner. The western
// edge follows the public approach road that runs past the entrance; the
// segment from the gate is left open so the gate arch can stand in the gap.
// ---------------------------------------------------------------------------
export const CAMPUS_POLY = [
  [-690, -430],
  [600, -430],
  [600, 430],
  [-470, 430],
  [-505, 300],
  [-522, 231],
  [-548, 160],
  [-570, 92],   // gate jamb (south side of the entrance)
  [-588, 56],   // gate jamb (north side)
  [-614, -10],
  [-655, -80],
  [-690, -150],
];

export const GATE_SEGMENT = 7; // CAMPUS_POLY[7] -> CAMPUS_POLY[8] is the gate

// The gate arch straddles the entrance, aligned with the boundary wall.
export const GATE = {
  x: -579, z: 74, rot: -1.15, width: 40,
};

// Just inside the gate, looking east up the spine road.
export const SPAWN = { x: -512, z: 80, yaw: Math.PI / 2 };

export const PLAYER = {
  walk: 5.4,
  run: 9.6,
  height: 1.68,
  jump: 7.2,
  gravity: 22,
  radius: 0.42,
};

// --- water ------------------------------------------------------------------

const offsetLoop = (pts, d) => {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return pts.map(([x, z]) => {
    const dx = x - cx;
    const dz = z - cz;
    const len = Math.hypot(dx, dz) || 1;
    return [x + (dx / len) * d, z + (dz / len) * d];
  });
};

const bbox = (pts) => {
  const xs = pts.map((p) => p[0]);
  const zs = pts.map((p) => p[1]);
  return {
    minX: Math.min(...xs), maxX: Math.max(...xs),
    minZ: Math.min(...zs), maxZ: Math.max(...zs),
  };
};

export const PONDS = OSM_PONDS.map((p, i) => ({
  ...p,
  ...bbox(p.pts),
  id: i === 0 ? 'pond' : 'pond2',
  short: i === 0 ? 'Pond' : 'North Pond',
}));
export const POND = PONDS[0];
export const POND_LOOP = offsetLoop(POND.pts, 12);

// --- roads / paths ----------------------------------------------------------

const EXTRA_ROADS = [
  // the public approach road continuing west of the OSM extract, so the
  // entrance does not sit at the edge of the world
  { a: [-940, -130], b: [-815, -101], w: 12 },
  { a: [-815, -101], b: [-700, -65.6], w: 12 },
  // short spur from the spine down to the Academic Block 2 forecourt
  { a: [-14, 52], b: [-16, 150], w: 7 },
  { a: [-16, 150], b: [64, 160], w: 7 },
  // service spur into the lab cluster
  { a: [-470, 92], b: [-486, -60], w: 6 },
];

export const ROADS = [...OSM_ROADS, ...EXTRA_ROADS];
export const PATHS = [...OSM_PATHS];

// --- buildings --------------------------------------------------------------

const META = {
  1367916190: {
    key: 'ab2', name: 'Academic Block 2', short: 'AB-2', h: 24, floors: 5,
    style: 'academic', accent: '#1f5fae', category: 'academic',
    tags: ['Studios', 'Lecture halls', 'Atrium'],
    desc: 'The main teaching block on the southern side of campus, with the circular courtyard at its centre. Studios, lecture halls and the school offices — the busiest corner of campus between 9 and 5.',
  },
  'ab1-relation': {
    key: 'ab1', name: 'Academic Block 1', short: 'AB-1', h: 24, floors: 5,
    style: 'academic', accent: '#2f6fd0', category: 'academic', poly: true,
    tags: ['Studios', 'Faculty offices', 'Library'],
    desc: 'The large teaching complex on the north side of campus, next to the Lab Complex and Architecture Building. Studio classrooms, faculty offices and the Central Library reading floors share the block.',
  },
  1369776496: {
    key: 'boys1', name: 'Boys Hostel Block 1', short: 'B-1', h: 26, floors: 7,
    style: 'hostel', accent: '#facc15', category: 'residential', poly: true,
    tags: ['Residence', 'Mess nearby'],
    desc: "The big quadrangle at the northern end of the men's hostel cluster, a short walk from the cricket nets and volleyball court. Rooms range from shared to single, with study areas in the block.",
  },
  1367916185: {
    key: 'girls2', name: 'Girls Hostel Block 2', short: 'G-2', h: 26, floors: 7,
    style: 'hostel', accent: '#c084fc', category: 'residential', poly: true,
    tags: ['Residence', 'Study area'],
    desc: "The larger of the two women's residence blocks, on the western side of campus between Academic Block 1 and the pond. Wi-Fi runs around the clock and RO-filtered drinking water is on the residential supply.",
  },
  1369776493: {
    key: 'mayuri-hall', name: 'Mayuri Dining Hall', short: 'Mayuri', h: 12, floors: 2,
    style: 'academic', accent: '#f59e0b', category: 'food', poly: true,
    tags: ['Dining hall', 'Mess', 'Food court'],
    desc: 'The large dining hall on the southern edge of the hostel cluster. Breakfast, lunch and dinner run in shifts here, and the Mayuri café, Bistro and AB Dakshin counters cluster around it.',
  },
  1424605478: {
    key: 'boys8', name: 'Boys Hostel Block 8', short: 'B-8', h: 26, floors: 7,
    style: 'hostel', accent: '#a3e635', category: 'residential',
    tags: ['Residence', 'Mess nearby'],
    desc: "The southernmost of the men's residence blocks, next to the dining hall and the basketball courts.",
  },
  1120859272: {
    key: 'girls1', name: 'Girls Hostel Block 1', short: 'G-1', h: 26, floors: 7,
    style: 'hostel', accent: '#f9a8d4', category: 'residential',
    tags: ['Residence', 'Women security'],
    desc: "One of the women's residence blocks, with its own entrance, staff and round-the-clock women security staff. Every block has a study area and a warden.",
  },
  1120857899: {
    key: 'lab', name: 'Lab Complex', short: 'Labs', h: 18, floors: 4,
    style: 'glass', accent: '#38bdf8', category: 'academic', poly: true,
    tags: ['Gaming studio', 'Aerospace', 'Bio labs'],
    desc: 'The glass-and-white laboratory complex at the north-west corner. The gaming studio and interactive media lab, aerospace and IoT laboratories, bioengineering wet labs and computing studios all sit here.',
  },
  1120859271: {
    key: 'workshop', name: 'Multi-purpose Hall', short: 'Workshop', h: 14, floors: 3,
    style: 'workshop', accent: '#64748b', category: 'academic', poly: true,
    tags: ['Chemistry lab', 'Mechanical workshop', 'Indoor games'],
    desc: 'A big, practical building near the west entrance: chemistry laboratories, the mechanical workshop and space for indoor games under one roof.',
  },
  1369776504: {
    key: 'boys6', name: 'Boys Hostel Block 6', short: 'B-6', h: 26, floors: 7,
    style: 'hostel', accent: '#f472b6', category: 'residential', poly: true,
    tags: ['Residence', 'Mess nearby'],
    desc: "One of the eight men's residence blocks in the eastern hostel cluster.",
  },
  1369776501: {
    key: 'boys4', name: 'Boys Hostel Block 4', short: 'B-4', h: 26, floors: 7,
    style: 'hostel', accent: '#38bdf8', category: 'residential',
    tags: ['Residence'], desc: "One of the eight men's residence blocks in the eastern hostel cluster.",
  },
  1369776500: {
    key: 'boys2', name: 'Boys Hostel Block 2', short: 'B-2', h: 26, floors: 7,
    style: 'hostel', accent: '#22c55e', category: 'residential',
    tags: ['Residence'], desc: "One of the eight men's residence blocks in the eastern hostel cluster.",
  },
  1369776502: {
    key: 'boys5', name: 'Boys Hostel Block 5', short: 'B-5', h: 26, floors: 7,
    style: 'hostel', accent: '#eab308', category: 'residential',
    tags: ['Residence'], desc: "One of the eight men's residence blocks in the eastern hostel cluster.",
  },
  1369776498: {
    key: 'boys3', name: 'Boys Hostel Block 3', short: 'B-3', h: 26, floors: 7,
    style: 'hostel', accent: '#f97316', category: 'residential',
    tags: ['Residence'], desc: "One of the eight men's residence blocks in the eastern hostel cluster.",
  },
  1422511298: {
    key: 'boys7', name: 'Boys Hostel Block 7', short: 'B-7', h: 26, floors: 7,
    style: 'hostel', accent: '#a855f7', category: 'residential',
    tags: ['Residence'], desc: "One of the eight men's residence blocks in the eastern hostel cluster.",
  },
  1369776499: {
    key: 'mess', name: 'Boys Hostel Mess', short: 'Mess', h: 10, floors: 2,
    style: 'academic', accent: '#fb923c', category: 'food',
    tags: ['Dining hall', 'Mess'],
    desc: 'The main mess for the eastern hostel cluster, with the Mayuri food counters next door.',
  },
  1367916186: {
    key: 'chancellor', name: "Chancellor's Residence", short: 'Residence', h: 10, floors: 2,
    style: 'academic', accent: '#b07cff', category: 'amenity',
    tags: ['Residence', 'Private'],
    desc: "The Chancellor's residence on the western side of campus, screened by trees and set back from the academic road.",
  },
  1369776503: {
    key: 'hostel-office', name: 'Central Hostel Office', short: 'Hostel Office', h: 9, floors: 2,
    style: 'academic', accent: '#0ea5e9', category: 'amenity',
    tags: ['Administration', 'Wardens'],
    desc: 'The hostel administration office: wardens, room allocations, laundry tokens and the lost-and-found for the residential cluster.',
  },
  1367916187: {
    key: 'architecture', name: 'Architecture Building', short: 'Architecture', h: 14, floors: 3,
    style: 'academic', accent: '#8b5cf6', category: 'academic',
    tags: ['Studios', 'Model shop'],
    desc: 'The architecture studios and model shop, next to the Lab Complex. Long drafting tables, a laser cutter and walls of drawings.',
  },
  1367916184: {
    key: 'package', name: 'Package Collection Area', short: 'Parcels', h: 6, floors: 1,
    style: 'shop', accent: '#f59e0b', category: 'amenity',
    tags: ['Parcels', 'Courier'],
    desc: 'The parcel and courier collection point near the west entrance, where online orders and family packages are held for collection.',
  },
  1367916188: {
    key: 'underbelly', name: 'The Underbelly', short: 'Underbelly', h: 5, floors: 1,
    style: 'container', accent: '#f59e0b', category: 'food',
    tags: ['Food court', 'Open mic'],
    desc: 'The food court built out of recycled shipping containers on the west side of campus. Street-food counters by day, and on some evenings a student band or an open-mic set under the string lights.',
  },
  1367916189: {
    key: 'mayuri-cafe', name: 'Mayuri Café', short: 'Mayuri Café', h: 5, floors: 1,
    style: 'shop', accent: '#fb923c', category: 'food',
    tags: ['Café', 'Snacks'],
    desc: 'The Mayuri café beside the Underbelly, for chai, rolls and a quick plate between studio sessions.',
  },
  1369794827: {
    key: 'safal', name: 'Safal Mart', short: 'Safal Mart', h: 5, floors: 1,
    style: 'shop', accent: '#22c55e', category: 'food',
    tags: ['Groceries', 'Daily needs'],
    desc: 'The campus grocery store: snacks, stationery, toiletries and the daily-needs run for the hostels.',
  },
};

const shortFor = (name) => {
  const map = {
    'Academic Block 1': 'AB-1', 'Academic Block 2': 'AB-2',
    'Lab Complex': 'Labs', 'Multi-purpose Hall': 'Workshop',
    'Architecture Building': 'Architecture', 'Central Hostel Office': 'Hostel Office',
    "Chancellor's Residence": 'Residence', 'Package Collection Area': 'Parcels',
    'The Underbelly': 'Underbelly', 'Mayuri Café': 'Mayuri Café',
    'Safal Mart': 'Safal Mart', 'Boys Hostel Mess': 'Mess',
    'Mayuri Dining Hall': 'Mayuri',
  };
  if (map[name]) return map[name];
  const m = name.match(/Boys Hostel Block (\d)/i);
  if (m) return `B-${m[1]}`;
  const g = name.match(/Girls Hostel Block (\d)/i);
  if (g) return `G-${g[1]}`;
  return name.length > 14 ? name.slice(0, 14) : name;
};

const fromOsm = OSM_BUILDINGS
  .filter((b) => b.id !== 1367916191) // Open Air Auditorium is built as an amphitheatre
  .map((b) => {
    const m = META[b.id] || {};
    const name = m.name || b.name || 'Campus Building';
    return {
      id: m.key || `osm-${b.id}`,
      name,
      short: m.short || shortFor(name),
      x: b.x, z: b.z, w: b.w, d: b.d, rot: b.rot,
      poly: m.poly ? b.poly : null,
      h: m.h || 14, floors: m.floors || 3,
      style: m.style || 'academic', accent: m.accent || '#4f8ef7',
      category: m.category || 'academic',
      tags: m.tags || [], desc: m.desc || '',
    };
  });

// A small security cabin at the entrance; its exact footprint is approximate.
const MANUAL = [
  {
    id: 'security', name: 'Main Gate & Security', short: 'Gate',
    x: -556, z: 46, w: 11, d: 8, rot: -1.15, h: 5, floors: 1,
    style: 'shop', accent: '#0ea5e9', category: 'gate',
    tags: ['Security', 'Visitor passes'],
    desc: 'The security cabin beside the main gate on the western approach. Visitor passes, deliveries and the late-night return queue all pass through here.',
  },
];

export const BUILDINGS = [...fromOsm, ...MANUAL];

// --- non-building landmarks -------------------------------------------------

export const EXTRA_LANDMARKS = [
  {
    id: 'gate', name: 'Main Gate', short: 'Gate', x: GATE.x, z: GATE.z,
    category: 'gate', r: 42, tags: ['Arrivals', 'Bhopal–Indore road'],
    desc: 'The main entrance on the western edge of campus, where the approach road from the Bhopal–Indore highway meets the campus spine. The VIT Bhopal sign stands on the lawn alongside.',
  },
  {
    id: 'library', name: 'Central Library', short: 'Library', x: -424, z: -214,
    category: 'academic', r: 46, tags: ['Stacks', 'Study floors'],
    desc: 'The Central Library reading floors and print collection, housed in the Academic Block 1 complex on the north side of campus. Silent study is upstairs; the ground floor is where group work and the printer queue happen.',
  },
  {
    id: 'admin', name: 'Administration & Admissions', short: 'Admin', x: -500, z: 140,
    category: 'amenity', r: 34, tags: ['Admissions', 'Accounts', 'Bank branch'],
    desc: 'Admissions, accounts, the registrar and the bank branch, near the western entrance. If a form needs a signature or a fee needs a receipt, this is where to go.',
  },
  {
    id: 'health', name: 'Health Centre', short: 'Health', x: 430, z: 166,
    category: 'amenity', r: 30, tags: ['Clinic', 'Pharmacy', 'Ambulance'],
    desc: 'The campus health centre: consultation rooms, a pharmacy counter and an ambulance on call around the clock, between the hostels and the sports courts.',
  },
  {
    id: 'incubation', name: 'Incubation Centre', short: 'Incubation', x: -470, z: -302,
    category: 'academic', r: 30, tags: ['Startups', 'Mentoring'],
    desc: 'The university incubation centre: desk space, mentors and a room to pitch in for student teams turning a project into a company, next to the labs.',
  },
  {
    id: 'gym', name: 'Gym & Fitness Centre', short: 'Gym', x: 490, z: 246,
    category: 'sports', r: 20, tags: ['Gym', 'Instructor'],
    desc: 'The campus gym in the hostel cluster, with an instructor on duty and slots posted by the door.',
  },
  {
    id: 'salon', name: 'Salon & ATM', short: 'Salon', x: 491, z: 254,
    category: 'food', r: 16, tags: ['Salon', 'ATM', 'Vending'],
    desc: 'A haircut, an ATM and a vending machine without leaving campus. Small, useful, and busiest on a Sunday afternoon.',
  },
  {
    id: 'pond', name: 'Campus Pond', short: 'Pond', x: POND.x, z: POND.z,
    category: 'nature', r: 62, tags: ['Walking loop', 'Quiet'],
    desc: 'The pond at the heart of the academic side of campus, with a walking loop that goes around it rather than over it. The bank is a good place to read when the studios get loud.',
  },
  {
    id: 'pond2', name: 'North Pond', short: 'North Pond', x: PONDS[1].x, z: PONDS[1].z,
    category: 'nature', r: 46, tags: ['Quiet', 'Birds'],
    desc: 'The long, narrow pond beside the Underbelly and the Multi-purpose Hall on the north-west side of campus.',
  },
  {
    id: 'cricket', name: 'Cricket Ground', short: 'Cricket', x: -180, z: 155,
    category: 'sports', r: 88, tags: ['Cricket', 'Football', 'Athletics'],
    desc: 'The main ground in the middle of campus, used for cricket matches and football practice, with the practice nets up by the hostels. Inter-department tournaments run here through the season.',
  },
  {
    id: 'basketball', name: 'Basketball Courts', short: 'Basketball', x: 449, z: 241,
    category: 'sports', r: 30, tags: ['Basketball', 'Evening games'],
    desc: 'Outdoor basketball courts inside the hostel cluster, beside Boys Hostel Block 3. Full-court games pick up after the last class of the day.',
  },
  {
    id: 'volleyball', name: 'Volleyball Court', short: 'Volleyball', x: 484, z: 107,
    category: 'sports', r: 22, tags: ['Volleyball', 'Evening games'],
    desc: 'The volleyball court beside the cricket practice nets in the eastern sports corner.',
  },
  {
    id: 'cricketnets', name: 'Cricket Practice Nets', short: 'Nets', x: 452, z: 93,
    category: 'sports', r: 20, tags: ['Cricket', 'Practice'],
    desc: 'The cricket practice nets, a short walk from Boys Hostel Block 1.',
  },
  {
    id: 'amphi', name: 'Open Air Auditorium', short: 'Amphitheatre', x: -455, z: 129,
    category: 'amenity', r: 40, tags: ['Performances', 'Open air'],
    desc: 'The stepped open-air auditorium on the western side of campus, used for cultural nights, club showcases and the occasional film screening. The best seats are the top row at sunset.',
  },
  {
    id: 'lovers', name: "Lover's Point", short: "Lover's Point", x: -481, z: -170,
    category: 'nature', r: 28, tags: ['Quiet', 'Garden'],
    desc: 'The shaded garden corner beside the Underbelly and the north pond, known on campus as Lover\'s Point.',
  },
  {
    id: 'bistro', name: 'Bistro', short: 'Bistro', x: 201, z: 303,
    category: 'food', r: 20, tags: ['Café', 'Snacks'],
    desc: 'A café counter by the Mayuri dining hall, good for a coffee and a sandwich between hostel and class.',
  },
  {
    id: 'abdakshin', name: 'AB Dakshin', short: 'AB Dakshin', x: 169, z: 332,
    category: 'food', r: 22, tags: ['South Indian', 'Dining'],
    desc: 'The South Indian counter in the southern food court, beside the Mayuri dining hall.',
  },
  {
    id: 'dining2', name: 'Dining Hall 2', short: 'Dining 2', x: 405, z: 347,
    category: 'food', r: 24, tags: ['Dining hall', 'Hostel mess'],
    desc: 'The second dining hall serving the eastern hostel blocks, next to Boys Hostel Block 8.',
  },
];

export const ALL_LANDMARKS = [
  ...BUILDINGS.map((b) => ({
    id: b.id, name: b.name, short: b.short, x: b.x, z: b.z,
    category: b.category, tags: b.tags, desc: b.desc,
    w: b.w, d: b.d, rot: b.rot, poly: b.poly,
  })),
  ...EXTRA_LANDMARKS,
];

// --- sports / pitch polygons (for the map and the fields) -------------------

export const PITCHES = OSM_PITCHES;

// ---------------------------------------------------------------------------
// Time-of-day presets. Colours are CSS hex; the sky class converts them.
export const TIMES = {
  day: {
    label: 'Day',
    top: '#2e6fd6', horizon: '#c3e4ff', bottom: '#e9f4ff',
    sunColor: '#fff4d6', sunDir: [0.42, 0.8, 0.43], sunIntensity: 2.6,
    hemiSky: '#bcd9ff', hemiGround: '#71845c', hemiIntensity: 1.05,
    ambient: 0.22, fog: '#cfe4f7', fogDensity: 0.00105,
    exposure: 1.0, stars: 0, window: 0, lamp: 0, cloud: '#ffffff',
  },
  golden: {
    label: 'Golden hour',
    top: '#27407e', horizon: '#ffbe86', bottom: '#ffe2c0',
    sunColor: '#ffcf9a', sunDir: [-0.62, 0.28, 0.73], sunIntensity: 2.1,
    hemiSky: '#ffd6b0', hemiGround: '#6b5a44', hemiIntensity: 0.85,
    ambient: 0.18, fog: '#f2c9a6', fogDensity: 0.00125,
    exposure: 1.05, stars: 0.15, window: 0.35, lamp: 0.4, cloud: '#ffd9bd',
  },
  night: {
    label: 'Night',
    top: '#050b22', horizon: '#182a55', bottom: '#0a1226',
    sunColor: '#c3d2ff', sunDir: [-0.35, 0.62, 0.7], sunIntensity: 1.05,
    hemiSky: '#5b78b4', hemiGround: '#233247', hemiIntensity: 1.55,
    ambient: 0.44, fog: '#101a32', fogDensity: 0.0014,
    exposure: 1.18, stars: 1, window: 1, lamp: 1, cloud: '#2b3556',
  },
};

export const TIME_ORDER = ['day', 'golden', 'night'];
