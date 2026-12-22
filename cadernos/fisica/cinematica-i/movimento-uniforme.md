---
assunto: fis-03.2
titulo: Movimento Uniforme
---

## Movimento Retilíneo Uniforme (MRU)

### O que é

- **Uniforme**: a velocidade **não muda**. Anda distâncias iguais em tempos iguais.
- **Retilíneo**: acontece em **linha reta**.
- Como a velocidade não muda, a **aceleração é zero**: $a = 0$.

No MRU, a velocidade média é igual à velocidade em qualquer instante.

### A distância percorrida

$$d = v \cdot t$$

### Função horária do espaço

Ela diz **onde o corpo está** em cada instante. Parte do deslocamento: $\Delta s = s - s_0 = d$.

**Movimento progressivo** (anda no sentido em que o espaço **aumenta**):

$$s - s_0 = d \quad \therefore \quad s = s_0 + d \quad \Rightarrow \quad \boxed{s = s_0 + v \cdot t}$$

**Movimento retrógrado** (anda no sentido em que o espaço **diminui**):

$$s_0 - s = d \quad \therefore \quad s = s_0 - d \quad \Rightarrow \quad \boxed{s = s_0 - v \cdot t}$$

(O símbolo $\therefore$ quer dizer "portanto".)

Muitos livros escrevem uma fórmula só, $s = s_0 + v \cdot t$, e colocam o **sinal na velocidade**: $v$ positiva no progressivo, negativa no retrógrado. É a mesma coisa.

**Como ler a função:** em $s = 40 - 5t$ (SI):
- $s_0 = 40$ m: começou na posição 40 m
- $v = -5$ m/s: anda 5 m por segundo, no sentido **retrógrado**
- Em $t = 3$ s: $s = 40 - 15 = 25$ m
- Passa pela origem ($s = 0$) quando $40 - 5t = 0$, em $t = 8$ s

## Encontro de dois corpos

### Método 1: igualar as funções horárias

Encontrar é estar **na mesma posição no mesmo instante**:

$$\boxed{s_A = s_B}$$

1. Escreva a função horária de **cada** corpo, com a **mesma origem**.
2. Iguale e ache $t$.
3. Ponha o $t$ em qualquer uma das funções para achar **onde** se encontram.

![A sai de 0 a 20 m/s e B sai de 300 m a 10 m/s em sentido contrário; encontram-se em 10 s, na posição 200 m](cadernos/img/encontro-de-moveis.svg)

> **Exemplo:** A sai da posição 0 a 20 m/s. B sai da posição 300 m a 10 m/s, vindo **em direção** a A.
> 1. $s_A = 0 + 20t$ e $s_B = 300 - 10t$ (B é retrógrado)
> 2. $20t = 300 - 10t \Rightarrow 30t = 300 \Rightarrow t = 10$ s
> 3. $s_A = 20 \cdot 10 = 200$ m

### Método 2: mudar o referencial (velocidade relativa)

Imagine que você está **em cima de um dos corpos**. Para você, ele fica parado, e o outro vem com a **velocidade relativa**:

| Sentido | Velocidade relativa | Exemplo |
|---|---|---|
| **Contrários** (um indo na direção do outro) | **soma**: $v_A + v_B$ | 20 + 10 = 30 m/s |
| **Mesmo sentido** (um alcançando o outro) | **subtrai**: maior − menor | 25 − 15 = 10 m/s |

Depois é só um MRU com a **distância que os separa**:

$$t = \frac{\text{distância entre eles}}{v_{relativa}}$$

> **Mesmo exemplo:** separados por 300 m, sentidos contrários: $t = \frac{300}{20 + 10} = 10$ s.

> **Ultrapassagem:** A está na posição 0 a 25 m/s; B está 100 m à frente a 15 m/s, no mesmo sentido. Velocidade relativa: $25 - 15 = 10$ m/s. Tempo: $\frac{100}{10} = 10$ s. Pelo método 1: $25t = 100 + 15t \Rightarrow t = 10$ s, na posição 250 m.

O método 2 é mais rápido quando a questão só pede o **tempo**. O método 1 dá também o **lugar** do encontro.

## Cuidados e treino

### Cuidado

- Nas duas funções, use a **mesma origem** e o **mesmo sentido positivo**. Se B vem ao contrário, o termo dele leva sinal **negativo**.
- Unidades combinando: km com h, m com s.
- Se os dois saem em **horários diferentes**, o que saiu depois tem menos tempo de viagem. Ajuste antes de igualar.
- Sentido **contrário**: velocidades se **somam**. **Mesmo** sentido: se **subtraem**. Trocar isso é o erro mais comum.
- Uniforme quer dizer **velocidade constante**, não "velocidade zero".

### Para treinar

1. Na função $s = 10 + 5t$ (SI), quais são $s_0$ e $v$? O movimento é progressivo ou retrógrado? Onde está o corpo em $t = 4$ s?
2. Na função $s = 50 - 2t$ (SI), quando o corpo passa pela origem?
3. Dois carros estão a 360 km um do outro e andam um em direção ao outro, a 70 km/h e 50 km/h. Em quanto tempo se encontram?
4. Uma moto a 90 km/h está 15 km atrás de um carro a 60 km/h, no mesmo sentido. Em quanto tempo a moto alcança o carro?
5. Na função $s = -20 + 4t$ (SI), em que instante o corpo passa pela origem?

Respostas:

1. $s_0 = 10$ m e $v = 5$ m/s; progressivo; $s = 30$ m.
2. $t = 25$ s.
3. 3 h, porque 360 ÷ (70 + 50) = 3.
4. 0,5 h (30 min), porque 15 ÷ (90 − 60) = 0,5.
5. $t = 5$ s.

## Gráficos do MRU

### Gráfico do espaço (s × t)

A função horária $s = s_0 + v \cdot t$ é de **1º grau**, então o gráfico é sempre uma **reta**.

![No gráfico s × t a reta mais inclinada é a mais rápida; reta subindo é progressivo, descendo é retrógrado](cadernos/img/mru-grafico-posicao-tempo.svg)

- **Quanto mais inclinada a reta, maior a velocidade.**
- **Crescente (sobe)**: o espaço aumenta, movimento **progressivo**, $v > 0$.
- **Decrescente (desce)**: o espaço diminui, movimento **retrógrado**, $v < 0$.
- Onde a reta **corta o eixo s** (em $t = 0$) está o **espaço inicial** $s_0$.
- Reta **deitada** (horizontal): o espaço não muda, o corpo está **em repouso**.

A inclinação é a própria velocidade: pegue dois pontos da reta e faça $v = \frac{\Delta s}{\Delta t}$.

> **Exemplo:** a reta passa por $(0\text{ s};\ 10\text{ m})$ e $(5\text{ s};\ 30\text{ m})$. Então $v = \frac{30 - 10}{5 - 0} = 4$ m/s, e a função é $s = 10 + 4t$.

### Função horária da velocidade

No MRU a velocidade **não muda**, então a função horária da velocidade é só:

$$v = \text{constante} \quad (v \neq 0)$$

Por isso o gráfico **v × t** é uma **reta deitada** (horizontal): acima do eixo se o movimento é progressivo, abaixo se é retrógrado.

No **movimento variado** (próximo assunto) a velocidade muda e a função vira $v = v_0 + a \cdot t$. No MRU, $a = 0$, e ela volta a ser $v = v_0$.

### A área no gráfico v × t é a distância

![No gráfico v × t, o retângulo de altura 15 m/s e base 4 s tem área 60 m, que é a distância percorrida](cadernos/img/mru-grafico-velocidade-area.svg)

A área embaixo da reta é um retângulo: **base × altura = tempo × velocidade = $v \cdot t$ = distância**.

$$A = 15\ \tfrac{\text{m}}{\text{s}} \cdot 4\ \text{s} = 60\ \text{m}$$

O "s" (segundo) de cima corta com o de baixo e sobra só o **metro**: a área dá uma distância.

Isso vale para **qualquer** gráfico v × t, até quando a velocidade muda (aí a área vira um trapézio ou triângulo).

### Cuidado com os gráficos

- Leia sempre **o que está no eixo vertical**. No gráfico **s × t**, reta inclinada é MRU. No **v × t**, MRU é reta **deitada**. Reta inclinada no v × t já é movimento **variado**.
- No gráfico s × t, reta deitada é **repouso**, e não "velocidade constante".
- A área só dá a distância no gráfico **v × t**. A área embaixo do s × t não quer dizer nada.

### Para treinar (gráficos)

6. Dois carros têm retas no gráfico s × t que saem do mesmo ponto. A reta de A é mais inclinada que a de B. Qual é mais rápido?
7. No gráfico s × t, a reta passa por $(0;\ 50\text{ m})$ e $(10\text{ s};\ 0)$. Qual a velocidade? O movimento é progressivo ou retrógrado?
8. No gráfico v × t, a reta deitada fica em 20 m/s, de 0 a 6 s. Qual a distância percorrida?

Respostas: 6) A · 7) $v = -5$ m/s, retrógrado (reta descendo) · 8) $20 \cdot 6 = 120$ m

## MU: resumo e problemas que mais caem

Esta parte completa as suas anotações do MU.

### Resumo

| | MU |
|---|---|
| Velocidade | constante, diferente de zero |
| Aceleração | zero |
| Posição | $s = s_0 + v \cdot t$ |
| Gráfico s × t | reta inclinada (a inclinação é a velocidade) |
| Gráfico v × t | reta deitada (a área é o deslocamento) |

**MU x MRU:** MU é qualquer movimento com o valor da velocidade constante, em **qualquer trajetória**. O MRU é o MU em **linha reta**.

### Problema 1: eco

Uma pessoa grita e ouve o eco depois de 2 s. O som anda a 340 m/s. A que distância está o paredão?

1. O som **vai e volta**: $340 \cdot 2 = 680$ m
2. Só a ida: $680 \div 2 =$ **340 m**

### Problema 2: dois trens se cruzando

Trens de 100 m e 140 m andam a 20 m/s e 10 m/s. Quanto tempo leva para um passar completamente pelo outro?

A distância é a **soma dos tamanhos**: $100 + 140 = 240$ m.

- Sentidos **contrários**: $\frac{240}{20 + 10} =$ **8 s**
- **Mesmo** sentido: $\frac{240}{20 - 10} =$ **24 s**

### Problema 3: saídas em horários diferentes

A sai às 8h, a 60 km/h. B sai do mesmo lugar às 9h, no mesmo sentido, a 80 km/h. Quando B alcança A?

1. Às 9h, A já andou $60 \cdot 1 = 60$ km
2. Velocidade relativa: $80 - 60 = 20$ km/h
3. Tempo: $60 \div 20 = 3$ h depois das 9h: **12h**, a 240 km da saída

### Cuidado

- No eco e no sonar, o tempo dado costuma ser de **ida e volta**. Divida por 2.
- Se o corpo tem **tamanho** (trem, ônibus), some esse tamanho à distância.

### Para treinar (parte 2)

9. O sonar de um navio recebe o eco do fundo em 4 s. O som anda a 1500 m/s na água. Qual a profundidade?
10. Um trem de 150 m passa por uma pessoa parada em 10 s. Qual a velocidade do trem?
11. Dois trens de 120 m cada andam em sentidos contrários, a 15 m/s e 25 m/s. Em quanto tempo se cruzam por completo?

Respostas: 9) $1500 \cdot 4 \div 2 = 3000$ m · 10) $150 \div 10 = 15$ m/s · 11) $240 \div 40 = 6$ s
