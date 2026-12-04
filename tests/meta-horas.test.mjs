import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const js = fs.readFileSync(new URL('../schedule.js', import.meta.url), 'utf8');

test('a meta semanal por matéria aparece em horas e minutos', () => {
    assert.match(js, /data-load-h/);
    assert.match(js, /data-load-m/);
    assert.match(js, /Math\.floor\(target \/ 60\)/);
    assert.match(js, /target % 60/);
    assert.match(js, /setSubjectLoad\(id, h \* 60 \+ m\)/, 'continua guardando em minutos');
    assert.match(js, /setSubjectLoadParts,/);
});
