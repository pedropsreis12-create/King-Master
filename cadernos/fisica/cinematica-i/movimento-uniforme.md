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
