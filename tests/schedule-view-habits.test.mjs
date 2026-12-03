import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const schedule = await readFile(new URL('../schedule.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

test('cronograma tem modo fixo, carga por matéria, pausa editável e duplicação explícita', () => {
    assert.match(html, /id="scheduleFixedViewButton"/);
    assert.match(html, /id="scheduleLoadViewButton"/);
    assert.match(html, /id="scheduleQuickPause"/);
    assert.match(schedule, /function renderLoadSubjects\(/);
    assert.match(schedule, /function duplicateBlock\(/);
    assert.match(schedule, /Core\.duplicateBlockBelow\(/);
    assert.match(schedule, /Core\.swapBlockPositions\(/);
    assert.match(schedule, /schedule-matrix-duplicate/);
});

test('abas retiradas deixam os registros intactos', () => {
    assert.doesNotMatch(html, /data-section="notas"/);
    assert.doesNotMatch(html, /class="widget evolution-deadline-board"/);
    assert.match(html, /id="quickNoteBooksList"/);
    assert.match(html, /id="studyDeadlineModal"/);
});
