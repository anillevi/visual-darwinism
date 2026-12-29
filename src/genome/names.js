/**
 * Deterministic specimen & taxonomy name generator from genome seed and biome.
 */

const PREFIXES = [
  'Aether', 'Boreal', 'Caldera', 'Chiral', 'Cinder', 'Corvus', 'Cryo', 'Dorsal',
  'Echelon', 'Ferro', 'Gilded', 'Halcyon', 'Helio', 'Hyper', 'Kaelic', 'Litho',
  'Lumen', 'Marrow', 'Nacre', 'Ochre', 'Orphic', 'Pallas', 'Pelagic', 'Pyro',
  'Quartz', 'Rift', 'Sable', 'Selenic', 'Silica', 'Solis', 'Strata', 'Tecton',
  'Thalass', 'Umbral', 'Vesper', 'Vortex', 'Xeno', 'Zenith',
];

const NOUNS = [
  'Acropolis', 'Atoll', 'Basilica', 'Cairn', 'Canopy', 'Canyon', 'Cenotaph', 'Chasm',
  'Citadel', 'Colonnade', 'Conduit', 'Crown', 'Crucible', 'Dome', 'Filament', 'Grotto',
  'Hive', 'Labyrinth', 'Lattice', 'Monolith', 'Nautilus', 'Nexus', 'Obelisk', 'Orrery',
  'Ossuary', 'Pylon', 'Reef', 'Reliquary', 'Sanctum', 'Skein', 'Spire', 'Terrace',
  'Vault', 'Vessel', 'Ziggurat',
];

export function generateSpecimenName(seed, biome = '') {
  const h1 = Math.abs((seed * 2654435761) | 0);
  const h2 = Math.abs(((seed ^ 0x9e3779b9) * 2246822519) | 0);
  const prefix = PREFIXES[h1 % PREFIXES.length];
  const noun = NOUNS[h2 % NOUNS.length];
  const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][
    Math.abs((seed >>> 4) % 10)
  ];
  // Avoid duplicating a word already in biome if possible
  const bWord = biome.split(' ')[0] || '';
  if (bWord && prefix.toLowerCase() === bWord.toLowerCase()) {
    return `${PREFIXES[(h1 + 7) % PREFIXES.length]} ${noun} ${roman}`;
  }
  return `${prefix} ${noun} ${roman}`;
}
