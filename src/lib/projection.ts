// Mercator projection matching the coordinates of src/assets/land.json.
const SCALE = 700;
const CENTER = { lon: -3, lat: 16 };
const RADIANS = Math.PI / 180;

const mercator = (lat: number): number => Math.log(Math.tan(Math.PI / 4 + (lat * RADIANS) / 2));

export const project = (lat: number, lon: number): { x: number; y: number } => ({
  x: SCALE * (lon - CENTER.lon) * RADIANS,
  y: -SCALE * (mercator(lat) - mercator(CENTER.lat)),
});
