---
assunto: mat-01.6
titulo: Critérios de Divisibilidade
---

## Critérios de Divisibilidade

**Divisível** quer dizer que a divisão é **exata**: resto zero. Os critérios dizem isso **sem fazer a conta**.

### A tabela

| Por | Regra | Exemplo |
|---|---|---|
| **2** | termina em número **par** (0, 2, 4, 6, 8) | 358 |
| **3** | a **soma dos algarismos** é divisível por 3 | 471 → 4+7+1 = 12 |
| **4** | os **dois últimos algarismos** formam número divisível por 4 (ou terminam em 00) | 3 516 → 16 |
| **5** | termina em **0 ou 5** | 1 235 |
| **6** | é divisível por **2 e por 3 ao mesmo tempo** | 534 → par e 5+3+4 = 12 |
| **8** | os **três últimos algarismos** formam número divisível por 8 (ou terminam em 000) | 7 120 → 120 |
| **9** | a **soma dos algarismos** é divisível por 9 | 7 281 → 7+2+8+1 = 18 |
| **10** | termina em **0** | 4 390 |
| **11** | (soma das posições **ímpares**) − (soma das posições **pares**) dá 0 ou múltiplo de 11 | 2 728 → (8+7) − (2+2) = 11 |

No critério do 11, conte as posições **da direita para a esquerda**.

### Como lembrar

- **Olha o fim**: 2, 5 e 10 olham o último algarismo; 4 olha os 2 últimos; 8 olha os 3 últimos. (2 = $2^1$ → 1 algarismo, 4 = $2^2$ → 2, 8 = $2^3$ → 3.)
- **Soma tudo**: 3 e 9.
- **Junta dois**: o 6 é o 2 **e** o 3. O 12 é o 3 **e** o 4. O 15 é o 3 **e** o 5.

Para juntar, os dois números precisam ser **primos entre si** (sem divisor comum além do 1). Por isso o 12 é "3 e 4", e não "2 e 6": o 18 é divisível por 2 e por 6, mas **não** é por 12.

### Macete do 7

Tire o último algarismo, **dobre** e subtraia do que sobrou. Se der múltiplo de 7 (ou 0), o número é divisível por 7.

$$343 \rightarrow 34 - 2 \cdot 3 = 28 = 4 \cdot 7 \;\checkmark$$

Mas, no 7, muitas vezes é mais rápido **dividir de uma vez**.

## Questões com algarismo escondido

São as mais comuns: o número tem uma letra no lugar de um algarismo.

### O jeito de resolver

1. Separe **cada condição** (por 3, por 4...).
2. Ache os valores que servem para **cada uma**.
3. A resposta tem que estar em **todas as listas**.

### Exemplo resolvido (a questão 08 da sua lista)

O número 2A6 é divisível por 3 **e** por 4. Quanto vale A?

**Por 4:** os dois últimos algarismos, A6, têm que ser múltiplo de 4: 16, 36, 56, 76 ou 96.
→ A pode ser **1, 3, 5, 7 ou 9**.

**Por 3:** a soma $2 + A + 6 = 8 + A$ tem que ser múltiplo de 3: 9, 12 ou 15.
→ A pode ser **1, 4 ou 7**.

**Nas duas listas:** A = 1 ou A = 7. Nas opções, só tem o **7**: 276 → $2+7+6 = 15$ ✓ e $76 = 4 \cdot 19$ ✓.

O 4 (que você marcou) passa no 3 (246 → 12), mas **não** passa no 4: 46 não é múltiplo de 4.

### Truque para conferir

Teste cada alternativa nas condições **até a última**. Uma alternativa errada costuma passar em uma condição e falhar na outra: é a armadilha.

## Cuidados e treino

### Cuidado

- "Divisível por 3 **e** por 4" pede as **duas** condições. Passar em uma não basta.
- No 4, olhe os **dois** últimos algarismos, e não se o último é par: 46 termina em 6 (par), mas não é divisível por 4.
- Todo número divisível por 9 é divisível por 3. O contrário **não**: 12 é por 3, mas não por 9.
- Divisível por 6 precisa ser **par**: 15 tem soma 6, mas é ímpar, então não é divisível por 6.
- Zero é divisível por qualquer número (diferente de 0).

### Para treinar

1. 5 412 é divisível por quais destes: 2, 3, 4, 5, 6, 9?
2. Qual o menor algarismo que completa 34_ para ficar divisível por 6?
3. O número 7B5 é divisível por 9. Quanto vale B?
4. 1 452 é divisível por 11?
5. O número 3C2 é divisível por 3 e por 4. Quais os valores de C?

Respostas:

1. Por 2, 3, 4 e 6: é par, a soma dá 12 e o final 12 é múltiplo de 4. Não é por 5 nem por 9.
2. 2, formando 342: é par e a soma dá 9.
3. 6, porque 7 + 6 + 5 = 18.
4. Sim: (2 + 4) − (5 + 1) = 0.
5. C = 1 ou 7. O final C2 precisa ser 12, 32, 52, 72 ou 92, então C é 1, 3, 5, 7 ou 9; a soma 5 + C precisa ser múltiplo de 3, então C é 1, 4 ou 7. Os dois servem: 312 e 372.
