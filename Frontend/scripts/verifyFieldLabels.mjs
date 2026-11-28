import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const labels = JSON.parse(readFileSync(new URL('../src/shared/scanFieldLabels.json', import.meta.url), 'utf8'));
assert.equal(Object.keys(labels).length, 13);
assert.equal(labels.genericName, 'Generic name');
assert.equal(labels.manufacturer, 'Manufacturer / packer');
assert.equal(labels.fontSize, 'Numeral height (Rule 7)');
assert.equal(Object.hasOwn(labels, 'customField'), false);
console.log('PASS: shared mapping contains 13 field labels and leaves unknown keys unmapped');
