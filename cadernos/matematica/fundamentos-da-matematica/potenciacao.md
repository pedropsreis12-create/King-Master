---
assunto: mat-01.10
titulo: Potenciação
---

## Potenciação

### O que é

Potência é uma **multiplicação repetida** do mesmo número:

$$2^5 = 2 \cdot 2 \cdot 2 \cdot 2 \cdot 2 = 32$$

- **Base** (2): o número que se repete.
- **Expoente** (5): quantas vezes ele aparece.
- **Potência** (32): o resultado.

Leitura: $5^2$ é "cinco ao quadrado", $5^3$ é "cinco ao cubo", $5^4$ é "cinco à quarta".

### Expoentes especiais

| Caso | Regra | Exemplo |
|---|---|---|
| Expoente 1 | o próprio número | $7^1 = 7$ |
| Expoente 0 | dá **1** (base diferente de 0) | $7^0 = 1$ |
| Expoente negativo | **inverta a base** e troque o sinal do expoente | $2^{-3} = \frac{1}{2^3} = \frac{1}{8}$ |
| Fração com expoente negativo | vire a fração | $\left(\frac{2}{3}\right)^{-2} = \left(\frac{3}{2}\right)^2 = \frac{9}{4}$ |
| Expoente em fração | vira raiz | $9^{\frac{1}{2}} = \sqrt{9} = 3$ |

**Por que o expoente 0 dá 1?** Desça a escada dividindo por 2: $2^3 = 8$, $2^2 = 4$, $2^1 = 2$, $2^0 = 1$, $2^{-1} = \frac{1}{2}$. O expoente negativo é só a continuação.

### Sinal: olhe os parênteses

- Base negativa com expoente **par** → resultado **positivo**: $(-3)^2 = 9$
- Base negativa com expoente **ímpar** → resultado **negativo**: $(-2)^3 = -8$
- **Sem parênteses**, o expoente só vale para o número: $-3^2 = -9$

### Propriedades

| Situação | O que fazer | Exemplo |
|---|---|---|
| Multiplicar, mesma base | **soma** os expoentes | $2^3 \cdot 2^4 = 2^7$ |
| Dividir, mesma base | **subtrai** os expoentes | $2^7 \div 2^3 = 2^4$ |
| Potência de potência | **multiplica** os expoentes | $(2^3)^4 = 2^{12}$ |
| Multiplicação elevada | o expoente vai para cada um | $(2 \cdot 5)^3 = 2^3 \cdot 5^3$ |
| Divisão elevada | o expoente vai para cima e para baixo | $\left(\frac{2}{5}\right)^3 = \frac{8}{125}$ |

Não existe propriedade para **soma** e **subtração**: $2^3 + 2^4 = 8 + 16 = 24$, e não $2^7$.

### Potências de 10

- Expoente positivo: é o número de **zeros**. $10^4 = 10\,000$
- Expoente negativo: é o número de **casas decimais**. $10^{-3} = 0{,}001$

### Vale a pena decorar

- Base 2: 2, 4, 8, 16, 32, 64, 128, 256, 512, **1024** ($2^{10}$)
- Base 3: 3, 9, 27, 81, 243
- Base 5: 5, 25, 125, 625

## Macetes e problemas resolvidos

### Macete 1: deixe tudo na mesma base

Apareceu 4, 8, 9, 25, 27? Troque por potência de 2, 3 ou 5:

$$\frac{2^{10} \cdot 4^3}{8^4} = \frac{2^{10} \cdot 2^6}{2^{12}} = 2^{10+6-12} = 2^4 = 16$$

### Macete 2: soma de potências, coloque em evidência

$$2^{10} + 2^{11} = 2^{10} \cdot (1 + 2) = 3 \cdot 1024 = 3072$$

### Macete 3: dobro e metade mexem em 1 no expoente

Só na base 2:

- **Dobro** de $2^{20}$: $2 \cdot 2^{20} = 2^{21}$
- **Metade** de $2^{20}$: $2^{20} \div 2 = 2^{19}$

### Macete 4: comparar potências grandes

Qual é maior, $2^{30}$ ou $3^{20}$? Deixe o **mesmo expoente**:

$$2^{30} = (2^3)^{10} = 8^{10} \qquad 3^{20} = (3^2)^{10} = 9^{10}$$

Como $9 > 8$, o maior é $3^{20}$.

### Problema 1: crescimento que dobra

Uma colônia tem 500 bactérias e dobra a cada 20 minutos. Quantas são depois de 2 horas?

1. Quantas vezes dobrou: 120 minutos ÷ 20 = **6 vezes**
2. $500 \cdot 2^6 = 500 \cdot 64 =$ **32 000 bactérias**

### Problema 2: papel dobrado

Uma folha de 0,1 mm é dobrada ao meio 10 vezes. Qual a espessura final?

$0{,}1 \cdot 2^{10} = 0{,}1 \cdot 1024 =$ **102,4 mm**, mais de 10 cm.

### Problema 3: último algarismo

Qual o último algarismo de $7^{50}$?

1. Os finais se repetem de 4 em 4: $7^1$ → 7, $7^2$ → 9, $7^3$ → 3, $7^4$ → 1
2. $50 \div 4$ dá resto **2**, então o final é o mesmo de $7^2$: **9**

Se o resto fosse 0, seria o último da fila (o de $7^4$).

## Cuidados e treino

### Cuidado

- $2^3$ **não** é $2 \cdot 3$: é $2 \cdot 2 \cdot 2 = 8$.
- Expoente negativo **não** deixa o número negativo: $2^{-3} = \frac{1}{8}$, que é positivo.
- $(2^3)^2 = 2^6$, mas $2^{3^2} = 2^9$: sem parênteses, resolva de cima para baixo.
- $(3 + 4)^2 = 7^2 = 49$, e não $3^2 + 4^2 = 25$.
- Número entre 0 e 1 **diminui** quando elevado: $0{,}2^2 = 0{,}04$.
- "Dobrar 6 vezes" é multiplicar por $2^6 = 64$, e não por 12.

### Para treinar

1. Calcule $(-3)^2$, $-3^2$ e $3^{-2}$.
2. Simplifique $\frac{3^5 \cdot 9^2}{27^2}$.
3. Qual é o dobro de $2^{15}$?
4. Uma pessoa manda uma mensagem para 3 amigos. Na rodada seguinte, cada um manda para outros 3, e assim por diante. Quantas pessoas recebem na 5ª rodada?
5. Calcule $\left(\frac{2}{5}\right)^{-2}$.
6. Calcule $(5 \cdot 10^3) \cdot (4 \cdot 10^{-5})$.

Respostas: 1) $9$, $-9$ e $\frac{1}{9}$ · 2) $3^3 = 27$ · 3) $2^{16}$ · 4) $3^5 = 243$ · 5) $\frac{25}{4}$ · 6) $20 \cdot 10^{-2} = 0{,}2$
