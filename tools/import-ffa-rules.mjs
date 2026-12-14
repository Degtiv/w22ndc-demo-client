import { readFileSync, writeFileSync } from 'node:fs';

const source = process.argv[2];
if (!source) throw new Error('Provide the public /pvp/ffa/calculations.json file or URL');
const report = JSON.parse(source.startsWith('https://')
    ? await fetch(source).then(response => {
        if (!response.ok) throw new Error('FFA rules: HTTP ' + response.status);
        return response.text();
    })
    : readFileSync(source, 'utf8'));
if (report.edition !== 3 || !report.economy || Object.keys(report.economy).length!==39) throw new Error('Unsupported FFA rules edition');
const caches = report.piles.map(({id, depth, offset, zone, guaranteed}) => ({id, depth, offset, zone, guaranteed}));
const rules = {caches, economy:report.economy, terrain:report.terrain, weapons:report.weapons, arena:{
    size:report.arena.size, spawnRadius:report.arena.spawnRadius, sight:report.arena.sight
}};
writeFileSync(new URL('../public/ffa-rules.js', import.meta.url),
    '// Source: https://w22ndc.sknt.ru/pvp/ffa/calculations.json\nexport const ffaRules = ' +
    JSON.stringify(rules, null, 2) + ';\n');
