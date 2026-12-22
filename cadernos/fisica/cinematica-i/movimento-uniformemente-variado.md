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

## MUV: posição, Torricelli e gráficos

Esta parte completa as suas anotações do MUV.

### Função horária do espaço

Diz **onde o corpo está** em cada instante:

$$s = s_0 + v_0 \cdot t + \frac{a \cdot t^2}{2}$$

> **Como ler:** em $s = 5 + 4t + t^2$ (SI), $s_0 = 5$ m, $v_0 = 4$ m/s e $\frac{a}{2} = 1$, então $a = 2$ m/s².

### Equação de Torricelli

Use quando a questão **não dá nem pede o tempo**:

$$v^2 = v_0^2 + 2 \cdot a \cdot \Delta s$$

### Velocidade média no MUV

Só no MUV, a velocidade média é a média entre a inicial e a final:

$$v_m = \frac{v_0 + v}{2} \qquad \Delta s = \frac{v_0 + v}{2} \cdot t$$

### Qual fórmula usar?

| O que não aparece na questão | Fórmula |
|---|---|
| posição ($\Delta s$) | $v = v_0 + a \cdot t$ |
| velocidade final ($v$) | $s = s_0 + v_0 t + \frac{a t^2}{2}$ |
| tempo ($t$) | $v^2 = v_0^2 + 2a\Delta s$ |
| aceleração ($a$) | $\Delta s = \frac{v_0 + v}{2} \cdot t$ |

> **O mesmo problema pelos três caminhos:** $v_0 = 4$ m/s, $a = 2$ m/s², $t = 5$ s.
> 1. Velocidade: $v = 4 + 2 \cdot 5 = 14$ m/s
> 2. Deslocamento: $\Delta s = 4 \cdot 5 + \frac{2 \cdot 5^2}{2} = 20 + 25 = 45$ m
> 3. Conferindo por Torricelli: $v^2 = 4^2 + 2 \cdot 2 \cdot 45 = 196$, então $v = 14$ m/s ✓

### Gráficos

![No MUV, s × t é uma parábola, v × t é uma reta inclinada cuja área é o deslocamento, e a × t é uma reta deitada](cadernos/img/muv-graficos.svg)

- **s × t: parábola.** Aberta para cima se $a > 0$, para baixo se $a < 0$. No topo ou no fundo dela, $v = 0$: o corpo **inverte o sentido**.
- **v × t: reta inclinada.** A inclinação é a **aceleração** e a área é o **deslocamento**.
- **a × t: reta deitada.** A área é a **variação da velocidade**.

### Exemplo resolvido: distância de freada

Um carro a 72 km/h freia com aceleração de módulo 5 m/s². Quantos metros anda até parar?

1. $72 \div 3{,}6 = 20$ m/s
2. $0^2 = 20^2 - 2 \cdot 5 \cdot \Delta s$
3. $\Delta s = \frac{400}{10} = 40$ m

**E a 144 km/h?** A velocidade dobra, mas a distância fica **4 vezes maior**: 160 m, porque a velocidade entra ao **quadrado**. Isso cai muito em questão de trânsito.

### Exemplo resolvido: tempo de reação

O mesmo carro a 20 m/s, mas o motorista demora 1 s para pisar no freio.

1. Na reação, é **MU**: $20 \cdot 1 = 20$ m
2. Na freada, é **MUV**: 40 m
3. Total: $20 + 40 =$ **60 m**

### Cuidado

- Na função do espaço, o número que acompanha $t^2$ é **metade** da aceleração.
- O $t$ é elevado ao quadrado **antes** de multiplicar por $a$.
- A média $\frac{v_0 + v}{2}$ só vale no **MUV**.
- Se o corpo inverte o sentido, a fórmula dá o **deslocamento**, e não a distância percorrida.

### Para treinar (parte 2)

6. Em $s = 10 + 6t - 2t^2$ (SI), quais são $s_0$, $v_0$ e $a$?
7. Um carro parte do repouso com $a = 4$ m/s². Quanto anda em 5 s?
8. Uma moto vai de 10 m/s a 20 m/s em 50 m. Qual a aceleração?
9. Um avião pousa a 80 m/s e para em 20 s, em MUV. Qual o tamanho mínimo da pista?
10. No gráfico v × t, a reta vai de 0 a 12 m/s em 6 s. Quais são a aceleração e o deslocamento?

**Respostas**

6. $s_0 = 10$ m, $v_0 = 6$ m/s, $a = -4$ m/s².
7. $\frac{4 \cdot 25}{2} = 50$ m.
8. $400 = 100 + 100a$, então $a = 3$ m/s².
9. $\frac{80 + 0}{2} \cdot 20 = 800$ m.
10. $a = \frac{12}{6} = 2$ m/s² e $\Delta s = \frac{6 \cdot 12}{2} = 36$ m.
