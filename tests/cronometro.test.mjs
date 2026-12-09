import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), html = read('index.html'), js = read('estudo.js'), css = read('hoje.css');
test('cronômetro: cada peça existe uma vez só e fica dentro da tela cheia', () => {
    const from = html.indexOf('id="estudoFoco"'), to = html.indexOf('id="inputSeconds"');
    for (const id of ['fcTopic', 'progressRing', 'timeDisplay', 'timerHiddenLabel', 'timerEyeBtn', 'fcState', 'fcLeft', 'fcTypes', 'timerGoalActions', 'stopAlarmBtn', 'fcSwitch', 'playPauseBtn', 'endSessionBtnDash', 'fcDrop', 'fcAlarm', 'fcToday', 'fcParts', 'fcItems', 'timerSaveStatus', 'activeSubjectSelect', 'inputHours', 'inputMinutes']) {
        const at = html.indexOf('id="' + id + '"');
        assert.ok(at > from && at <= to, id);
        assert.equal(html.split('id="' + id + '"').length, 2, id);
    }
});
test('cronômetro: mostra quanto falta, quando termina e o assunto que está sendo estudado', () => {
    for (const part of ['Faltam', 'termina às', 'Tempo livre', 'Tempo cumprido', 'data-fc-item']) assert.ok(js.includes(part), part);
    // Vários assuntos nos três tipos: marcar não corta o tempo (ele é dividido no fim).
    assert.match(js, /if \(id\) \{ toggleMark\(topicNow, id\);/);
    assert.ok(css.includes('.fc.run .fc-play::before'));
    assert.doesNotMatch(html.slice(html.indexOf('id="estudoFoco"'), html.indexOf('id="inputSeconds"')) + js, /descanso<|Descanso/);
});
