// Wave scheduling: flattens a wave definition into a deterministic spawn
// timeline of { type, at } entries (seconds relative to combat start).
// Groups run sequentially: the first spawn of a group happens one interval
// after the last spawn of the previous group.

import { WAVES } from '../config.js';

export function getWaveGroups(waveNumber) {
  return WAVES[waveNumber - 1] ?? [];
}

export function buildSpawnSchedule(waveNumber) {
  const groups = getWaveGroups(waveNumber);
  const schedule = [];
  let cursor = 0;
  for (const group of groups) {
    for (let i = 0; i < group.count; i += 1) {
      schedule.push({ type: group.type, at: cursor });
      cursor += group.interval;
    }
  }
  return schedule;
}
