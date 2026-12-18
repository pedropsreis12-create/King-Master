---
assunto: fis-03.3
titulo: Movimento Uniformemente Variado
---

## MUV: aceleração constante e função horária da velocidade

### O que é o MUV

**MUV** = **Movimento Uniformemente Variado**.

- No **MU**, a velocidade não muda (aceleração = 0).
- No **MUV**, existe aceleração e ela é **constante**. A velocidade **muda sempre na mesma taxa**: aumenta (ou diminui) o mesmo tanto a cada segundo.

> **Exemplo:** com $a = 2$ m/s², a velocidade vai 0 → 2 → 4 → 6 m/s, ganhando 2 m/s a cada segundo.

### Aceleração média

A aceleração mede **quão rápido a velocidade muda**:

$$a_m = \frac{\Delta v}{\Delta t} = \frac{v_f - v_0}{t_f - t_0}$$

**Unidade no SI: m/s²** ("metro por segundo ao quadrado"). No MUV a aceleração é constante, então a aceleração média é igual à aceleração em qualquer instante.

(Essa fórmula também está no caderno *Conceitos fundamentais*, na seção "Espaço, deslocamento e aceleração".)

### Acelerado x retardado

O que decide não é o sinal da aceleração sozinho: é comparar o **sentido da velocidade** com o **sentido da aceleração**.

![No movimento acelerado, v e a apontam no mesmo sentido; no retardado, em sentidos contrários](cadernos/img/muv-acelerado-retardado.svg)

| Movimento | v e a | O que acontece |
|---|---|---|
| **Acelerado** | **mesmo sentido** (mesmo sinal) | o módulo da velocidade **aumenta** |
| **Retardado** | **sentidos contrários** (sinais opostos) | o módulo da velocidade **diminui** (freada) |

Pelos sinais:
- $v > 0$ e $a > 0$ → acelerado
- $v < 0$ e $a < 0$ → **acelerado** também (anda para trás cada vez mais rápido)
- $v > 0$ e $a < 0$ → retardado
- $v < 0$ e $a > 0$ → retardado

### Função horária da velocidade

$$v = v_0 + a \cdot t$$

- $v$: velocidade no instante $t$
- $v_0$: velocidade inicial (em $t = 0$)
- $a$: aceleração (constante)
- $t$: tempo

Ela sai da aceleração média: $a = \frac{v - v_0}{t}$, então $a \cdot t = v - v_0$, e daí $v = v_0 + a \cdot t$.

> **Exemplo:** um carro está a 10 m/s e acelera a 4 m/s² por 8 s.
> $v = 10 + 4 \cdot 8 = 10 + 32 = 42$ m/s

> **Exemplo (freada):** um carro a 30 m/s freia com $a = -5$ m/s². Quando ele para?
> Parar é $v = 0$: $0 = 30 - 5t$ → $t = 6$ s

### Cuidado

- "Acelerado" **não é** "aceleração positiva". Com $v < 0$ e $a < 0$ o movimento é **acelerado**. O que conta é **v e a terem o mesmo sinal**.
- Na freada, a aceleração entra **negativa** na fórmula (se a velocidade é positiva).
- Antes de usar a fórmula, deixe tudo no SI: velocidade em m/s, tempo em s, aceleração em m/s². Para passar km/h → m/s, **divida por 3,6**.
- Aceleração **constante** não quer dizer velocidade constante. Velocidade constante é MU; no MUV é a **aceleração** que fica constante.

### Para treinar

1. Qual a diferença entre MU e MUV?
2. Uma moto parte do repouso com $a = 3$ m/s². Qual a velocidade depois de 5 s?
3. Um carro a 20 m/s freia com $a = -4$ m/s². Em quanto tempo ele para?
4. Um corpo tem $v = -10$ m/s e $a = -2$ m/s². O movimento é acelerado ou retardado?
5. Um ônibus vai de 36 km/h a 72 km/h em 5 s. Qual a aceleração média?

**Respostas**
1. No MU a velocidade é constante ($a = 0$). No MUV a aceleração é constante e diferente de zero, então a velocidade muda sempre na mesma taxa.
2. $v = 0 + 3 \cdot 5 = 15$ m/s.
3. $0 = 20 - 4t$ → $t = 5$ s.
4. **Acelerado**: v e a têm o mesmo sinal (o corpo anda para trás cada vez mais rápido).
5. $36$ km/h $= 10$ m/s e $72$ km/h $= 20$ m/s. $a = \frac{20 - 10}{5} = 2$ m/s².
