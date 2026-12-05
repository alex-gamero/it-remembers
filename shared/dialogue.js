export const lineGroups = [
  'intro', 'card', 'curse', 'left', 'right', 'up', 'down',
  'firewall', 'popups', 'viruses', 'phaseTwo', 'playerDead', 'bossDead',
];

export function cleanPack(value) {
  const pack = {};
  for (const group of lineGroups) {
    if (!Array.isArray(value?.[group])) continue;
    const lines = value[group].filter(line => typeof line === 'string')
      .map(line => line.trim().toUpperCase())
      .filter(line => /^[A-Z0-9 .,!'%?:-]{1,34}$/.test(line) && /[A-Z]/.test(line));
    if (lines.length) pack[group] = [...new Set(lines)].slice(0, 4);
  }
  return Object.keys(pack).length ? pack : null;
}
