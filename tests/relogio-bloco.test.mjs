import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const script = fs.readFileSync(new URL('../script.js', import.meta.url), 'utf8');
const estudo = fs.readFileSync(new URL('../estudo.js', import.meta.url), 'utf8');
const funcoes = script.match(/function segundosGuardadosDoBloco\(\) \{[\s\S]*?\r?\n\}\r?\nfunction segundosDoBloco\(\) \{[^\n]*\}/)[0];

function relogio({ currentSeconds, currentMode = 'estudo', grupo = 'g1', fila = [] }) {
    const ctx = { currentSeconds, currentMode, appData: { studySegment: { grupo }, pendingStudySessions: fila } };
    vm.runInNewContext(`${funcoes}; resultado = segundosDoBloco();`, ctx);
    return ctx.resultado;
}

test('trocar de tipo não zera o relógio: ele soma os trechos guardados do bloco', () => {
    const fila = [{ grupo: 'g1', seconds: 660, tipoEstudo: 'teoria' }, { grupo: 'g1', seconds: 240, tipoEstudo: 'questoes' }, { grupo: 'outro', seconds: 999 }];
    assert.equal(relogio({ currentSeconds: 30, fila }), 930, '11 min + 4 min + 30 s; outro bloco não entra');
    assert.equal(relogio({ currentSeconds: 30, fila, grupo: '' }), 30, 'sem bloco aberto: só o que corre');
    assert.equal(relogio({ currentSeconds: 120, fila, currentMode: 'descanso' }), 120, 'descanso não soma estudo');
});

test('relógio, meta e "Faltam" usam o total do bloco; os trechos continuam separados', () => {
    assert.ok(script.includes('timeDisplay.textContent = formatHistoryTime(bloco);'));
    assert.ok(script.includes('segundosDoBloco() >= target && !alarmTriggered'));
    assert.ok(estudo.includes('rest = Math.ceil(target - segundosDoBloco())'));
    assert.ok(!/currentSeconds = 0; alarmTriggered = false; lastTickTime = now;/.test(estudo), 'guardar trecho não faz a meta tocar de novo');
    assert.ok(estudo.includes("pendingStudySessions = [...queue(), ...Core.splitReview({"), 'cada trecho continua indo para a fila com seu tipo');
    assert.ok(estudo.includes("set('fcSplit', splitText());"));
});
