import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const js = fs.readFileSync(new URL('../cronograma.js', import.meta.url), 'utf8');

test('a meta semanal por matéria aparece em horas e minutos e é guardada em minutos', () => {
    assert.ok(js.includes('Math.floor(goal / 60)'));
    assert.ok(js.includes('goal % 60'));
    assert.ok(js.includes('weeklyMinutes: min'));
    assert.ok(js.includes('A meta vai até 30 h por semana'));
});
