import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const nav = await readFile(new URL('../king-nav.js', import.meta.url), 'utf8');
const [html, script, style, cloud, rules] = await Promise.all([
    readFile(new URL('../index.html', import.meta.url), 'utf8'),
    readFile(new URL('../script.js', import.meta.url), 'utf8'),
    readFile(new URL('../style.css', import.meta.url), 'utf8'),
    readFile(new URL('../cloud-sync.js', import.meta.url), 'utf8'),
    readFile(new URL('../firestore.rules', import.meta.url), 'utf8')
]);

test('cards use two columns on wide screens and one on smaller screens', () => {
    assert.match(style, /\.error-notebook-list \{ display: grid; grid-template-columns: repeat\(2,minmax\(0,1fr\)\)/);
    assert.match(style, /@media \(max-width: 900px\) \{\s*\.error-notebook-list \{ grid-template-columns: minmax\(0,1fr\)/);
    assert.match(style, /\.error-notebook-list > \.error-empty-state \{ grid-column: 1 \/ -1/);
});

test('question image bytes stay in private per-user cloud documents', () => {
    assert.match(cloud, /'users', currentUser\.uid, 'errorImages'/);
    assert.match(cloud, /async function saveErrorImage/);
    assert.match(cloud, /async function getErrorImage/);
    assert.match(cloud, /async function deleteErrorImage/);
    assert.match(cloud, /image\.dataUrl\.length > 720000/);
    assert.match(rules, /match \/errorImages\/\{imageId\}/);
    assert.match(rules, /request\.auth\.uid == userId/);
    assert.match(rules, /request\.resource\.data\.dataUrl\.size\(\) <= 720000/);
});
