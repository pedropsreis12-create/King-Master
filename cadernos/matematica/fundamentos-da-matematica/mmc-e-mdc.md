---
assunto: mat-01.8
titulo: MMC e MDC
---

## MMC e MDC

### O que é cada um

- **MMC** (mínimo múltiplo comum): o **menor** número, sem contar o zero, que está na tabuada de todos.
- **MDC** (máximo divisor comum): o **maior** número que divide todos sem deixar resto.

Com 12 e 18:

- Múltiplos de 12: 12, 24, **36**, 48... Múltiplos de 18: 18, **36**, 54... → MMC = **36**
- Divisores de 12: 1, 2, 3, 4, **6**, 12. Divisores de 18: 1, 2, 3, **6**, 9, 18 → MDC = **6**

O MMC nunca é menor que o maior dos números. O MDC nunca é maior que o menor deles.

### Qual dos dois usar no problema?

Esta é a parte que mais decide a questão.

| | MMC | MDC |
|---|---|---|
| Ideia | **encontrar de novo** | **dividir em partes iguais** |
| O resultado é | maior que os números (ou igual ao maior) | menor que os números (ou igual ao menor) |
| Palavras que entregam | "ao mesmo tempo", "juntos novamente", "a cada", "coincidir", "próxima vez" | "maior tamanho possível", "partes iguais", "sem sobra", "maior número de grupos" |
| Situações | ônibus, remédios, luzes, voltas na pista | cortar tecido, tábua, piso, montar kits |

Pergunta rápida: **a resposta tem que ser maior ou menor que os números dados?** Maior → MMC. Menor → MDC.

### Método 1: dividir todos juntos

Divida os números por primos (2, 3, 5, 7...) até todos virarem 1. Se um número não der para dividir, repita.

| 12 | 18 | Primo | Dividiu os dois? |
|---|---|---|---|
| 12 | 18 | 2 | **sim** |
| 6 | 9 | 2 | não |
| 3 | 9 | 3 | **sim** |
| 1 | 3 | 3 | não |
| 1 | 1 | | |

- **MMC**: multiplique **todos** os primos: $2 \cdot 2 \cdot 3 \cdot 3 = 36$
- **MDC**: multiplique só os que dividiram **todos ao mesmo tempo**: $2 \cdot 3 = 6$

Uma conta só resolve os dois.

### Método 2: fatorar separado

$$12 = 2^2 \cdot 3 \qquad 18 = 2 \cdot 3^2$$

- **MMC**: todos os primos, com o **maior** expoente: $2^2 \cdot 3^2 = 36$
- **MDC**: só os primos que se repetem em todos, com o **menor** expoente: $2 \cdot 3 = 6$

É o melhor caminho quando a questão já dá os números fatorados.

### Método 3: divisões sucessivas (só MDC)

Bom para números grandes. Divida o maior pelo menor; depois, o divisor pelo resto, até o resto ser 0. O último divisor é o MDC.

MDC de 84 e 60:

1. $84 \div 60$ → resto 24
2. $60 \div 24$ → resto 12
3. $24 \div 12$ → resto 0

MDC = **12**.

### Atalhos

- **Um é múltiplo do outro** (6 e 24): MMC = o maior (24), MDC = o menor (6).
- **Primos entre si**, sem divisor comum além do 1 (8 e 15): MDC = 1, MMC = a multiplicação dos dois (120).
- **Para dois números**, sempre vale:

$$\text{MMC}(a,b) \cdot \text{MDC}(a,b) = a \cdot b$$

Com 12 e 18: $36 \cdot 6 = 216 = 12 \cdot 18$. Achou um, o outro sai por divisão.

## Problemas resolvidos

### 1. Encontro (MMC)

Três linhas de ônibus saem do terminal a cada 12, 18 e 30 minutos. Às 8h saíram juntas. Quando saem juntas de novo?

$$12 = 2^2 \cdot 3 \qquad 18 = 2 \cdot 3^2 \qquad 30 = 2 \cdot 3 \cdot 5$$

MMC $= 2^2 \cdot 3^2 \cdot 5 = 180$ minutos $= 3$ horas. Resposta: **11h**.

### 2. Cortar sem sobra (MDC)

Tábuas de 120 cm, 180 cm e 252 cm serão cortadas em pedaços iguais, do maior tamanho possível, sem sobra. Quantos pedaços?

$$120 = 2^3 \cdot 3 \cdot 5 \qquad 180 = 2^2 \cdot 3^2 \cdot 5 \qquad 252 = 2^2 \cdot 3^2 \cdot 7$$

MDC $= 2^2 \cdot 3 = 12$ cm cada pedaço. Total: $10 + 15 + 21 =$ **46 pedaços**.

### 3. Piso quadrado (MDC)

Sala de 4,20 m por 5,60 m, com o maior piso quadrado possível, sem cortar.

Passe para centímetros: 420 e 560. MDC = **140 cm** de lado. Pisos: $(420 \div 140) \cdot (560 \div 140) = 3 \cdot 4 =$ **12**.

### 4. Estacas em volta do terreno (MDC)

Terreno de 84 m por 60 m, com estacas à mesma distância, a maior possível, e uma em cada canto.

MDC de 84 e 60 = 12 m. Perímetro: $2 \cdot (84 + 60) = 288$ m. Estacas: $288 \div 12 =$ **24**.

### 5. Sobra sempre o mesmo resto (MMC)

Qual o menor número maior que 1 que, dividido por 4, 5 ou 6, deixa resto 1?

MMC de 4, 5 e 6 = 60. Some o resto: **61**.

### 6. Somar frações (MMC)

$$\frac{5}{6} + \frac{3}{8} = \frac{20}{24} + \frac{9}{24} = \frac{29}{24}$$

O MMC de 6 e 8 é 24, o menor denominador que serve para as duas.

## Cuidados e treino

### Cuidado

- O MMC ou o MDC quase nunca é a resposta final. Releia: a questão pede o **tamanho** do pedaço ou a **quantidade** de pedaços? O intervalo ou o **horário**?
- Deixe tudo na **mesma unidade** antes (m → cm, horas → minutos).
- "A cada 12 minutos" e "12 vezes por hora" são coisas diferentes: 12 vezes por hora é a cada 5 minutos.
- MMC × MDC = produto só vale para **dois** números, não para três.
- Em terreno **fechado**, o número de estacas é igual ao de espaços. Em linha **reta**, com estaca nas duas pontas, é um a mais.

### Para treinar

1. Calcule o MMC e o MDC de 24 e 36.
2. Uma luz pisca a cada 15 s e outra a cada 25 s. Piscaram juntas agora. Em quanto tempo piscam juntas de novo?
3. Com 48 lápis e 60 canetas, qual o maior número de kits iguais, sem sobra? O que vai em cada um?
4. O produto de dois números é 360 e o MDC é 6. Qual é o MMC?
5. Uma turma tem entre 50 e 70 alunos e pode ser dividida em grupos de 4, 5 ou 6 sem sobrar ninguém. Quantos alunos são?

Respostas: 1) MMC 72 e MDC 12 · 2) 75 s · 3) 12 kits, com 4 lápis e 5 canetas · 4) 60 · 5) 60
