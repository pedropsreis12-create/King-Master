---
assunto: mat-01.7
titulo: Múltiplos e Divisores
---

## 2026-12-07 · Quantidade de divisores pares e ímpares

### Perguntas-chave
- Como contar quantos divisores positivos um número tem sem listar todos?
- Como separar quantos são pares e quantos são ímpares?

### Anotações

#### Passo 1: fatorar
Escreva o número como produto de primos. Exemplo:

$$72 = 2^3 \cdot 3^2$$

#### Passo 2: total de divisores
Some **1** a cada expoente e multiplique:

$$(3+1)\cdot(2+1) = 4 \cdot 3 = 12 \text{ divisores}$$

Por quê? Todo divisor de 72 tem a forma $2^x \cdot 3^y$, com $x$ podendo ser $0, 1, 2$ ou $3$ (4 escolhas) e $y$ podendo ser $0, 1$ ou $2$ (3 escolhas).

#### Passo 3: divisores ímpares
Um divisor é ímpar quando **não tem o fator 2**, ou seja, o expoente do 2 é **zero**. Então ignore o 2 e conte só com os outros primos:

$$\text{ímpares} = (2+1) = 3 \quad (1,\ 3,\ 9)$$

#### Passo 4: divisores pares
O resto é par:

$$\text{pares} = \text{total} - \text{ímpares} = 12 - 3 = 9$$

Atalho: o 2 precisa aparecer pelo menos uma vez, então seu expoente vai de 1 a 3 (3 escolhas): $3 \cdot 3 = 9$.

> **Exemplo resolvido:** $360 = 2^3 \cdot 3^2 \cdot 5$. Total: $4 \cdot 3 \cdot 2 = 24$. Ímpares: $3 \cdot 2 = 6$. Pares: $24 - 6 = 18$.

> **Pegadinha:** se o número é **ímpar** (não tem o fator 2), **todos** os divisores são ímpares e ele tem **0** divisores pares. Ex.: $45 = 3^2 \cdot 5$ tem $3 \cdot 2 = 6$ divisores, todos ímpares.

> **Atenção ENEM:** não esqueça que **1** e o **próprio número** também são divisores; a fórmula já conta os dois.

### Resumo
Fatore: $n = 2^a \cdot p^b \cdot q^c \cdots$. Total de divisores $= (a+1)(b+1)(c+1)\cdots$. Ímpares: tire o 2 da conta, $(b+1)(c+1)\cdots$. Pares $=$ total $-$ ímpares $= a\cdot(b+1)(c+1)\cdots$.

### Perguntas de revisão
1. Quantos divisores positivos tem $48 = 2^4 \cdot 3$? Quantos são pares?
2. Quantos divisores ímpares tem $200$?
3. Por que um número ímpar não tem divisor par?
4. Quantos divisores tem $100$ e quais são ímpares?
5. Quantos divisores positivos tem $2^5$? Quantos são ímpares?

### Complemento (não estava nas suas anotações)
- **Divisores negativos:** se a questão pedir divisores **inteiros** (não só positivos), dobre o total: $72$ tem $24$ divisores inteiros.
- **Quadrado perfeito:** só ele tem quantidade **ímpar** de divisores (todos os expoentes são pares). Ex.: $36 = 2^2\cdot 3^2$ tem $9$.
- **Variação comum:** "divisores múltiplos de 3" → force o expoente do 3 a ser pelo menos 1, igual ao raciocínio dos pares.
