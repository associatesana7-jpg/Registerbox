import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const source = readFileSync(new URL('../src/lib/pin-distance.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const { pinDistance } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
const areas = JSON.parse(readFileSync(new URL('../public/pin-areas.json', import.meta.url)));
test('PIN coverage, distance and direction', () => {
  assert.ok(Object.keys(areas).length >= 18000);
  for (const [pin, [lat,lon]] of Object.entries(areas)) {
    assert.match(pin, /^[1-9]\d{5}$/);
    assert.ok(lat >= 6 && lat <= 37.6 && lon >= 68 && lon <= 97.6);
  }
  const trip = pinDistance('560001','600001',areas);
  assert.match(trip.from,/Bengaluru/i);
  assert.match(trip.to,/Chennai/i);
  assert.ok(+trip.km > 280 && +trip.km < 305);
  assert.equal(trip.km,pinDistance('600001','560001',areas).km);
});
test('invalid, identical, missing or indistinguishable PINs never give a fictitious distance', () => {
  for (const bad of ['56000','056001','56a001','560001','5600017','999999']) {
    assert.throws(() => pinDistance('560001',bad,areas));
  }
  assert.throws(() => pinDistance('110001','110002',{'110001':[28,77,'Delhi'],'110002':[28,77,'Delhi']}));
});
