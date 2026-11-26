// Metres, seconds and radians throughout the simulation.
export const CONFIG = Object.freeze({
  seed: 731927, worldSize: 4600, terrainSegments: 184,
  seaLevel: 0, runway: { x: -420, z: 250, width: 44, length: 780, y: 18 },
  cruiseSpeed: 66, stallSpeed: 29, maxSpeed: 96, landingSpeed: 45,
  maxPitch: 0.43, maxBank: 0.95, pitchRate: 0.48, rollRate: 1.25,
  fuelDrain: 1.05, ringFuel: 5, ringRadius: 42,
  cameraNear: 36, cameraFar: 57, maxDelta: 0.045,
  safeDescent: 3.5, hardDescent: 8, maxWorldRadius: 3900,
  colors: { ivory: 0xffefd0, coral: 0xe75435, ink: 0x183d43, cyan: 0x65eddf, gold: 0xffc976 },
});
export const ROUTE = [
  { name: 'Coast departure', x: -420, y: 150, z: -240 },
  { name: 'Palm passage', x: -1050, y: 175, z: -760 },
  { name: 'Northern cape', x: -730, y: 250, z: -1450 },
  { name: 'Ember ridge', x: 350, y: 350, z: -1420 },
  { name: 'Eastwater turn', x: 1210, y: 195, z: -440 },
  { name: 'Lagoon skim', x: 1050, y: 105, z: 730 },
  { name: 'Homeward arc', x: -420, y: 140, z: 1680 },
  { name: 'Final approach', x: -420, y: 70, z: 1140 },
];
