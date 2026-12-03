import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [html, script, schedule, style, cloud, rules] = await Promise.all([
    readFile(new URL('../index.html', import.meta.url), 'utf8'),
    readFile(new URL('../script.js', import.meta.url), 'utf8'),
    readFile(new URL('../schedule.js', import.meta.url), 'utf8'),
    readFile(new URL('../usability.css', import.meta.url), 'utf8'),
    readFile(new URL('../cloud-sync.js', import.meta.url), 'utf8'),
    readFile(new URL('../firestore.rules', import.meta.url), 'utf8')
]);

test('review photos are stored as private per-user cloud documents', () => {
    assert.match(cloud, /'reviewImages'/);
    assert.match(cloud, /async function saveReviewImage/);
    assert.match(cloud, /async function getReviewImage/);
    assert.match(cloud, /async function deleteReviewImage/);
    assert.match(rules, /match \/reviewImages\/\{imageId\}/);
    assert.match(rules, /request\.auth\.uid == userId/);
});

test('review interface has dedicated mobile layouts and touch-sized controls', () => {
    assert.match(style, /\.review-quick-modal/);
    assert.match(style, /\.review-inbox-card/);
    assert.match(style, /@media \(max-width: 650px\)[\s\S]*\.review-quick-overlay/);
    assert.match(style, /\.review-reason-grid span \{ min-height: 42px/);
});
