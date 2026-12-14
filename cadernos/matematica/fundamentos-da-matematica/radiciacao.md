---
assunto: mat-01.11
titulo: Radiciação
---

## Radiciação

### O que é

A raiz é a **volta da potência**. $\sqrt{25}$ pergunta: "que número vezes ele mesmo dá 25?"

$$\sqrt{25} = 5 \text{, porque } 5^2 = 25 \qquad \sqrt[3]{8} = 2 \text{, porque } 2^3 = 8$$

- **Índice**: o número pequeno (3 em $\sqrt[3]{8}$). Quando não aparece, é 2.
- **Radicando**: o número de dentro (8).

### Quando existe

| Caso | Existe (nos reais)? | Exemplo |
|---|---|---|
| Índice **par**, número positivo | sim, e o resultado é positivo | $\sqrt{9} = 3$ |
| Índice **par**, número negativo | **não** | $\sqrt{-9}$ |
| Índice **ímpar** | sempre, e mantém o sinal | $\sqrt[3]{-8} = -2$ |

### Raiz é potência com expoente em fração

$$\sqrt[n]{a^m} = a^{\frac{m}{n}}$$

Para lembrar: **o de dentro fica em cima, o de fora fica embaixo**.

$$8^{\frac{2}{3}} = \sqrt[3]{8^2} = \sqrt[3]{64} = 4$$

### Propriedades

Para números positivos:

| Situação | Regra | Exemplo |
|---|---|---|
| Multiplicação | junta numa raiz só | $\sqrt{2} \cdot \sqrt{18} = \sqrt{36} = 6$ |
| Divisão | junta numa raiz só | $\frac{\sqrt{50}}{\sqrt{2}} = \sqrt{25} = 5$ |
| Raiz de raiz | multiplica os índices | $\sqrt{\sqrt[3]{64}} = \sqrt[6]{64} = 2$ |
| Raiz elevada | o expoente entra | $(\sqrt{3})^4 = \sqrt{3^4} = 9$ |

Juntar só vale com o **mesmo índice**, e só na **multiplicação e divisão**.

### Quadrados e cubos para decorar

- Quadrados: 1, 4, 9, 16, 25, 36, 49, 64, 81, 100, 121, 144, 169, 196, 225 (do 1 ao 15)
- Cubos: 1, 8, 27, 64, 125, 216, 343, 512, 729, 1000 (do 1 ao 10)

## Como fazer as contas

### Simplificar a raiz

Procure um **quadrado perfeito** que divida o número e tire ele da raiz:

$$\sqrt{72} = \sqrt{36 \cdot 2} = 6\sqrt{2}$$

Se não enxergar, fatore. Na raiz quadrada, **cada par de iguais sai como um só**:

$$72 = 2 \cdot 2 \cdot 2 \cdot 3 \cdot 3 \quad \Rightarrow \quad \sqrt{72} = 2 \cdot 3 \cdot \sqrt{2} = 6\sqrt{2}$$

Na raiz cúbica, sai de **três em três**: $\sqrt[3]{54} = \sqrt[3]{27 \cdot 2} = 3\sqrt[3]{2}$.

### Raiz de número grande

$1764 = 2^2 \cdot 3^2 \cdot 7^2$, então $\sqrt{1764} = 2 \cdot 3 \cdot 7 = 42$.

### Somar e subtrair

Só dá com raízes **iguais**, como se a raiz fosse uma letra: $2\sqrt{3} + 5\sqrt{3} = 7\sqrt{3}$.

Se parecerem diferentes, **simplifique antes**:

$$\sqrt{50} + \sqrt{18} - \sqrt{8} = 5\sqrt{2} + 3\sqrt{2} - 2\sqrt{2} = 6\sqrt{2}$$

### Raiz que não é exata: estime

$\sqrt{40}$: fica entre $\sqrt{36} = 6$ e $\sqrt{49} = 7$, mais perto de 6.

Para chegar mais perto, some o número com o quadrado mais próximo e divida pelo dobro da raiz dele:

$$\sqrt{40} \approx \frac{40 + 36}{2 \cdot 6} = \frac{76}{12} \approx 6{,}33$$

O valor real é 6,32...

Aproximações que aparecem muito: $\sqrt{2} \approx 1{,}41$ · $\sqrt{3} \approx 1{,}73$ · $\sqrt{5} \approx 2{,}24$

### Tirar a raiz do denominador (racionalizar)

Multiplique em cima e embaixo pela mesma raiz:

$$\frac{6}{\sqrt{3}} = \frac{6 \cdot \sqrt{3}}{\sqrt{3} \cdot \sqrt{3}} = \frac{6\sqrt{3}}{3} = 2\sqrt{3}$$

Se embaixo houver soma ou subtração, multiplique pelo mesmo par com o **sinal trocado**:

$$\frac{4}{\sqrt{5} - 1} = \frac{4(\sqrt{5} + 1)}{(\sqrt{5} - 1)(\sqrt{5} + 1)} = \frac{4(\sqrt{5} + 1)}{5 - 1} = \sqrt{5} + 1$$

### Comparar raízes

Coloque tudo **para dentro** da raiz. O número de fora entra ao quadrado:

$$2\sqrt{3} = \sqrt{12} \qquad 3\sqrt{2} = \sqrt{18}$$

Então $2\sqrt{3} < \sqrt{15} < 3\sqrt{2}$.

## Problemas, cuidados e treino

### Problema 1: do tamanho da área para o lado

Um terreno quadrado tem 576 m². Quantos metros de cerca para dar uma volta?

1. Lado: $\sqrt{576} = 24$ m
2. Volta: $4 \cdot 24 =$ **96 m**

### Problema 2: do volume para a aresta

Uma caixa em forma de cubo comporta 216 litros. Quanto mede a aresta?

1. 1 litro = 1 dm³, então o volume é 216 dm³
2. $\sqrt[3]{216} = 6$ dm = **60 cm**

**Área pede raiz quadrada. Volume pede raiz cúbica.**

### Problema 3: fórmula com raiz

O tempo de queda de um objeto solto, sem resistência do ar, é $t = \sqrt{\frac{2h}{g}}$. Com $h = 80$ m e $g = 10$ m/s²:

$$t = \sqrt{\frac{2 \cdot 80}{10}} = \sqrt{16} = 4 \text{ s}$$

### Cuidado

- $\sqrt{9 + 16} = \sqrt{25} = 5$, e **não** $3 + 4 = 7$. Raiz não se separa na soma nem na subtração.
- $\sqrt{9}$ é só **3**. Já a equação $x^2 = 9$ tem duas respostas: $3$ e $-3$.
- $\sqrt{16}$ é 4, e não 8: raiz não é metade.
- $\sqrt{0{,}09} = 0{,}3$, mas $\sqrt{0{,}9}$ **não** é $0{,}3$ (é perto de $0{,}95$).
- Número entre 0 e 1 **aumenta** na raiz: $\sqrt{0{,}25} = 0{,}5$.
- Se a área fica **4 vezes** maior, o lado só **dobra**, porque $\sqrt{4} = 2$.

### Para treinar

1. Simplifique $\sqrt{108}$.
2. Calcule $\sqrt{12} + \sqrt{75} - \sqrt{27}$.
3. Racionalize $\frac{10}{\sqrt{5}}$.
4. Entre quais números inteiros fica $\sqrt{90}$?
5. Um cubo tem volume de 343 cm³. Qual a área de uma face?
6. Calcule $27^{\frac{2}{3}}$.

Respostas: 1) $6\sqrt{3}$ · 2) $4\sqrt{3}$ · 3) $2\sqrt{5}$ · 4) 9 e 10 · 5) aresta 7 cm, face 49 cm² · 6) 9
