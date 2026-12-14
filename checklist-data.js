/* Checklist do ENEM: 10 matérias, 167 conteúdos e 978 assuntos, na ordem de estudo.
   Linha: Conteúdo | ícone | chaves do banco de questões | assuntos. KingChecklistOld liga os nomes do checklist antigo aos novos;
   KingChecklistOldSet é a impressão dos nomes prontos de antes, para separar o que o aluno escreveu. */
(function (root) {
    root.KingChecklistText = `
# Matemática
Fundamentos da Matemática | input-numbers | matematica.aritmetica.numeros,matematica.aritmetica.medidas | Sistema de Numeração Decimal; Operações Fundamentais; Números Decimais e Operações; Conjuntos Numéricos; Números Negativos e Operações com Inteiros; Critérios de Divisibilidade; Múltiplos e Divisores; MMC e MDC; Frações; Potenciação; Radiciação
Razão, Proporção e Regra de Três | balance-scale | matematica.aritmetica.razao | Razão; Proporção; Grandezas Diretamente e Inversamente Proporcionais; Regra de Três Simples; Regra de Três Composta; Divisão Proporcional
Porcentagem | pie | matematica.aritmetica.porcentagem | Conceito de Porcentagem; Cálculo de Porcentagem; Aumentos e Reduções Sucessivas; Porcentagem Reversa
Grandezas e Medidas | straight-ruler | matematica.aritmetica.medidas | Unidades de Medida e Conversões; Notação Científica; Escalas; Vazão
Matemática Financeira Básica | coin | matematica.aritmetica.financeira,matematica.aritmetica.porcentagem | Lucro, Custo e Faturamento; Juros Simples; Descontos
Estatística e Análise de Dados | bar-chart | estatistica.estatistica.graficos,estatistica.estatistica.medidas,estatistica.estatistica.dispersao | Leitura e Interpretação de Tabelas; Leitura e Interpretação de Gráficos; Média Aritmética e Média Ponderada; Moda e Mediana; Desvio Padrão e Variância
Conjuntos | puzzle-piece | matematica.contagem.logica | Conceito de Conjunto e Pertinência; Operações com Conjuntos; Diagrama de Venn; Problemas com Conjuntos
Fundamentos da Álgebra e Equações | heavy-equals-sign | matematica.algebra.equacoes | Expressões Algébricas; Operações com Monômios e Polinômios; Produtos Notáveis; Fatoração; Equação do Primeiro Grau; Equação do Segundo Grau; Inequações do Primeiro Grau; Inequações do Segundo Grau
Sistemas de Equações | link | matematica.algebra.equacoes | Conceito de Sistema de Equações; Métodos de Resolução de Sistemas; Problemas com Sistemas
Função do Primeiro Grau | chart-increasing | matematica.algebra.funcoes | Plano Cartesiano; Conceito de Função; Lei de Formação; Coeficiente Angular e Coeficiente Linear; Gráfico da Função do Primeiro Grau; Raiz ou Zero da Função; Estudo do Sinal
Sequências e Progressões | ladder | matematica.algebra.sequencias | Sequências Numéricas; Progressão Aritmética; Sequências Lógicas; Sequência de Fibonacci; Progressão Geométrica
Função do Segundo Grau | roller-coaster | matematica.algebra.quadratica | Lei de Formação; Coeficientes e suas Interpretações; Discriminante e Raízes; Soma e Produto das Raízes; Vértice da Parábola; Gráfico da Função do Segundo Grau; Estudo do Sinal; Problemas de Máximos e Mínimos; Interação entre Função do Primeiro e do Segundo Grau
Geometria Plana | triangular-ruler | geometria.plana.areas,geometria.plana.angulos,geometria.plana.circulo,geometria.plana.simetria | Conceitos Fundamentais; Ângulos; Polígonos; Quadriláteros e suas Propriedades; Triângulos; Triângulo Retângulo e Teorema de Pitágoras; Teorema de Tales e Semelhança de Triângulos; Circunferência e Círculo; Áreas de Figuras Planas; Composição e Decomposição de Figuras
Trigonometria | straight-ruler | geometria.trigonometria.trigonometria | Razões Trigonométricas no Triângulo Retângulo; Ângulos Notáveis; Lei dos Senos; Lei dos Cossenos; Ciclo Trigonométrico; Relações Trigonométricas Fundamentais
Geometria Espacial | package | geometria.espacial.volumes,geometria.espacial.vistas | Conceitos Fundamentais; Prismas; Cubo e Paralelepípedo; Cilindro; Pirâmide; Cone; Esfera; Troncos; Sólidos de Revolução; Transferência de Volumes entre Sólidos; Projeção Ortogonal e Perspectivas 3D; Sólidos Inscritos e Circunscritos
Geometria Analítica | round-pushpin | geometria.analitica.analitica | Plano Cartesiano; Distância entre Dois Pontos; Ponto Médio; Equação da Reta; Coeficiente Angular e Linear da Reta; Paralelismo e Perpendicularidade; Equação da Circunferência
Análise Combinatória | key | matematica.contagem.combinatoria | Princípio Fundamental da Contagem; Permutação Simples; Permutação com Repetição; Arranjo; Combinação; Permutação Circular; Problemas com Restrições
Probabilidade | game-die | estatistica.probabilidade.probabilidade | Conceito de Probabilidade; Probabilidade de Evento Simples; Conectivos E/Ou; Probabilidade Complementar; Probabilidade Condicional; Probabilidade com Análise Combinatória
Função Exponencial | rocket | matematica.algebra.exponencial | Equações e Inequações Exponenciais; Função Exponencial; Crescimento e Decrescimento Exponencial; Aplicações
Função Trigonométrica | ferris-wheel | geometria.trigonometria.trigonometria | Funções Seno, Cosseno e Tangente; Gráficos das Funções Trigonométricas; Equações Trigonométricas
Função Logarítmica | spiral-shell | matematica.algebra.logaritmos | Logaritmo; Propriedades Operatórias dos Logaritmos; Mudança de Base; Equações e Inequações Logarítmicas; Função Logarítmica
Matemática Financeira Avançada | bank | matematica.aritmetica.financeira | Juros Compostos; Taxas Equivalentes; Logaritmos Aplicados a Juros Compostos; Financiamento, Capitalização e Amortização
Matrizes | spiral-calendar | matematica.algebra.matrizes | Conceito e Classificação de Matrizes; Operações com Matrizes
# Física
Energia e suas Transformações | high-voltage | fisica.mecanica.energia | Ferramental Matemático; Tipos de Energia; Transformações e Conservação de Energia; Fontes e Matrizes Energéticas; Impactos Ambientais e Contexto Energético
Termologia I | thermometer | fisica.termo.calorimetria,fisica.termo.dilatacao | Termometria; Calorimetria; Estados da Matéria e Gráficos Calor × Temperatura; Mudanças de Fase; Dilatação Térmica
Cinemática I | locomotive | fisica.mecanica.cinematica | Conceitos Fundamentais; Movimento Uniforme; Movimento Uniformemente Variado; Queda Livre e Lançamento Vertical; Análise e Interpretação de Gráficos Cinemáticos
Ondulatória I | water-wave | fisica.ondas.ondas | Conceitos Fundamentais; Classificação das Ondas; Equação Fundamental da Ondulatória; Espectro Sonoro e Eletromagnético; Fenômenos Ondulatórios
Dinâmica I | soccer-ball | fisica.mecanica.dinamica | Leis de Newton; Noções Básicas de Vetores; Força Peso e Força Normal; Tração; Força de Atrito; Força Elástica; Polias; Força em Elevadores e Peso Aparente
Vetores | bow-and-arrow | fisica.mecanica.cinematica | Conceito de Vetor e Grandezas Vetoriais vs. Escalares; Representação Gráfica de Vetores; Soma de Vetores (regra do paralelogramo, método poligonal); Decomposição de Vetores (componentes x e y); Vetor Resultante
Eletrostática | balloon | fisica.eletricidade.eletrostatica | Carga Elétrica; Processos de Eletrização; Lei de Coulomb; Campo Elétrico; Potencial Elétrico e Diferença de Potencial; Trabalho da Força Elétrica
Eletrodinâmica I | electric-plug | fisica.eletricidade.eletrodinamica | Corrente Elétrica; Efeitos da Corrente Elétrica; Carga Total e Ampère-hora; Primeira Lei de Ohm; Leis de Kirchhoff; Circuito Elétrico Simples; Segunda Lei de Ohm; Circuitos Elétricos
Potência e Eficiência | battery | fisica.eletricidade.eletrodinamica,fisica.mecanica.energia | Potência Mecânica; Potência Térmica; Potência Elétrica; Consumo de Energia Elétrica; Rendimento e Eficiência; Eficiência Energética em Contexto
Cinemática II | basketball | fisica.mecanica.cinematica | Cinemática Vetorial; Lançamento Horizontal e Oblíquo; Movimento Circular Uniforme; Acoplamento de Engrenagens e Polias
Termologia II | hot-springs | fisica.termo.termodinamica | Comportamento dos Gases; Transformações Gasosas; Equação de Clapeyron; Primeira Lei da Termodinâmica; Máquinas Térmicas e a Segunda Lei da Termodinâmica
Dinâmica II | playground-slide | fisica.mecanica.dinamica | Decomposição de Forças; Plano Inclinado; Rampas e Aplicações; Dinâmica do MCU
Dinâmica III | bowling | fisica.mecanica.energia,fisica.mecanica.impulso | Trabalho de uma Força; Energia Cinética e Teorema Trabalho-Energia; Energia Potencial Gravitacional; Energia Potencial Elástica; Conservação da Energia Mecânica; Quantidade de Movimento; Impulso e Teorema do Impulso; Colisões
Estática | balance-scale | fisica.mecanica.estatica | Equilíbrio de um Ponto Material; Momento de uma Força; Equilíbrio de Corpo Extenso; Alavancas; Centro de Gravidade
Hidrostática | sailboat | fisica.mecanica.hidrostatica | Conceitos Fundamentais; Princípio Fundamental da Hidrostática; Teorema de Stevin; Pressão Atmosférica; Vasos Comunicantes; Princípio de Pascal; Princípio de Arquimedes e Empuxo; Hidrodinâmica
Eletrodinâmica II | light-bulb | fisica.eletricidade.eletrodinamica | Força Eletromotriz e Resistência Interna; Equação do Gerador; Associação de Geradores; Receptores; Circuitos com Gerador e Receptor; Capacitores
Magnetismo e Eletromagnetismo | magnet | fisica.eletricidade.magnetismo | Ímãs e Campo Magnético; Campo Magnético de Correntes Elétricas; Força Magnética sobre Cargas em Movimento; Força Magnética sobre Condutores com Corrente; Indução Eletromagnética; Transformadores
Óptica | glasses | fisica.optica.geometrica,fisica.optica.luz | Conceitos Fundamentais; Óptica Física; Óptica da Visão; Princípios da Óptica Geométrica; Reflexão da Luz; Espelhos Esféricos; Refração da Luz; Lentes Esféricas; Instrumentos Ópticos
Ondulatória II | guitar | fisica.ondas.acustica,fisica.ondas.ondas | Ondas Estacionárias; Cordas Vibrantes; Tubos Sonoros; Acústica; Ressonância e Batimento; Movimento Harmônico Simples (MHS); Ondas Gravitacionais
Gravitação | ringed-planet | fisica.mecanica.gravitacao | Modelos de Universo; Lei da Gravitação Universal; Aceleração Gravitacional; Leis de Kepler; Velocidade Orbital e Satélites; Energia no Campo Gravitacional
Física Moderna | atom-symbol | fisica.moderna.moderna | Relatividade Restrita; Equivalência Massa-Energia; Modelo Atômico e Quantização; Efeito Fotoelétrico; Dualidade Onda-Partícula; Radioatividade; Fissão e Fusão Nuclear
# Química
Propriedades da Matéria | test-tube | quimica.geral.misturas | Estados Físicos da Matéria; Propriedades Gerais da Matéria; Propriedades Específicas da Matéria; Substâncias Puras e Misturas; Transformações Físicas e Químicas
Processos de Separação de Misturas | teapot | quimica.geral.misturas | Separação de Misturas Heterogêneas; Separação de Misturas Homogêneas; Métodos Especiais; Aplicações Cotidianas
Atomística | atom-symbol | quimica.geral.atomistica | Modelos Atômicos; Estrutura do Átomo; Isótopos, Isóbaros e Isótonos; Distribuição Eletrônica; Íons; Alotropia
Tabela Periódica e suas Propriedades | bookmark-tabs | quimica.geral.tabela | Organização da Tabela Periódica; Classificação dos Elementos; Propriedades Periódicas
Ligações Químicas, Propriedades dos Compostos e Polaridade | link | quimica.geral.ligacoes | Ligação Iônica; Ligação Covalente; Ligação Metálica; Geometria Molecular; Polaridade de Ligações e Moléculas; Forças Intermoleculares; Propriedades dos Compostos
Reações Químicas | collision | quimica.inorganica.reacoes | Leis Ponderais (Lavoisier e Proust); Tipos de Reação; Balanceamento de Equações; Número de Oxidação (NOX); Reações de Oxirredução; Previsão de Produtos
Química Inorgânica | alembic | quimica.inorganica.funcoes | Teoria Ácido-Base de Arrhenius; Óxidos; Ácidos; Bases; Sais; Teorias de Brønsted-Lowry e Lewis
Estequiometria | balance-scale | quimica.fisicoquimica.estequiometria | Mol e Número de Avogadro; Massa Molar; Cálculo de Fórmulas; Volume Molar dos Gases; Relações Estequiométricas; Reagente Limitante e em Excesso; Rendimento de Reações; Pureza de Reagentes
Radioatividade | radioactive | quimica.fisicoquimica.radioatividade | Conceitos Fundamentais; Emissões Radioativas; Leis da Radioatividade; Meia-vida e Decaimento; Fissão e Fusão Nuclear; Aplicações
Soluções | tropical-drink | quimica.fisicoquimica.solucoes | Dispersões e Coloides; Conceito de Solução; Classificação das Soluções; Curvas de Solubilidade; Concentração Comum, Molaridade e Título; Diluição de Soluções; Mistura de Soluções
Química Orgânica I | petri-dish | quimica.organica.funcoes | Introdução à Química Orgânica; Cadeias Carbônicas; Funções Orgânicas Oxigenadas; Funções Orgânicas Nitrogenadas; Propriedades Físicas e Químicas dos Compostos Orgânicos; Outras Funções; Nomenclatura IUPAC; Biomoléculas
Termoquímica | fire | quimica.fisicoquimica.termoquimica | Reações Exotérmicas e Endotérmicas; Entalpia e Variação de Entalpia; Gráficos de Energia; Lei de Hess; Energia de Ligação e Cálculo de ΔH; Entalpia de Formação e Combustão
Gases | balloon | quimica.fisicoquimica.estequiometria | Variáveis de Estado; Transformações Gasosas; Equação Geral dos Gases; Equação de Clapeyron; Misturas Gasosas
Propriedades Coligativas | salt | quimica.fisicoquimica.coligativas | Conceito Geral; Ebulioscopia; Crioscopia; Tonoscopia; Osmose e Pressão Osmótica
Cinética Química | stopwatch | quimica.fisicoquimica.cinetica | Velocidade de Reação; Fatores que Afetam a Velocidade; Energia de Ativação; Gráficos de Perfil de Reação; Catalisadores; Lei da Velocidade
Equilíbrio Químico | counterclockwise-arrows-button | quimica.fisicoquimica.equilibrio | Conceito de Equilíbrio Dinâmico; Constante de Equilíbrio; Princípio de Le Chatelier; Equilíbrio Iônico; pH e pOH; Hidrólise de Sais; Solução-Tampão; Produto de Solubilidade (Kps)
Eletroquímica | battery | quimica.fisicoquimica.eletroquimica | Reações de Oxirredução; Pilhas Eletroquímicas; Potencial de Redução e FEM da Pilha; Eletrólise; Leis de Faraday; Aplicações
Química Orgânica II | soap | quimica.organica.isomeria,quimica.organica.reacoes | Isomeria Plana; Isomeria Espacial; Reações Orgânicas; Reações de Combustão; Sabão e Detergente
Química Ambiental | recycling-symbol | quimica.ambiental.ambiental | Chuva Ácida; Efeito Estufa e Aquecimento Global; Camada de Ozônio; Poluição da Água; Tratamento de Água e Esgoto; Lixo e Reciclagem Química
Polímeros | shopping-bags | quimica.organica.polimeros | Conceito de Polímero; Polímeros de Adição; Polímeros de Condensação; Borrachas; Plásticos, Fibras e Contexto Ambiental
# Biologia
Fundamentos da Biologia | seedling | biologia.celula.bioquimica | O que é Vida; Níveis de Organização Biológica; Introdução à Célula; Noções de Moléculas e Nutrientes; Noções de Metabolismo e Energia; Método Científico
Citologia e Moléculas da Vida | petri-dish | biologia.celula.citologia,biologia.celula.bioquimica | Água e Sais Minerais; Biomoléculas Orgânicas; Organização Celular; Membrana Plasmática e Transportes Celulares; Citoplasma e Organelas; Núcleo Celular
Metabolismo Energético | battery | biologia.celula.metabolismo | Metabolismo e ATP; Respiração Celular; Fermentação; Fotossíntese; Quimiossíntese
Biologia Molecular | dna | biologia.genetica.dna,biologia.celula.divisao | Ácidos Nucleicos (DNA e RNA); Replicação do DNA; Transcrição; Tradução e Código Genético; Mutações; Divisão Celular (Mitose e Meiose)
Biotecnologia | test-tube | biologia.genetica.dna | Técnicas de Biotecnologia; Transgênicos e Organismos Geneticamente Modificados; Clonagem e Células-Tronco; Terapia Gênica e Edição Genética; Bioética e Implicações Sociais
Evolução, Forma e Função dos Seres Vivos | monkey | biologia.evolucao.evolucao | Origem da Vida; Teorias Evolutivas; Evidências da Evolução; Mecanismos Evolutivos; Especiação e Isolamento Reprodutivo; Adaptação, Forma e Função; Evolução Humana
Ecologia | deciduous-tree | biologia.ecologia.cadeias,biologia.ecologia.relacoes,biologia.ecologia.ciclos,biologia.ecologia.populacoes | Conceitos Fundamentais; Cadeia e Teia Alimentar; Fluxo de Energia e Pirâmides Ecológicas; Ciclos Biogeoquímicos; Relações Ecológicas; Dinâmica de Populações e Comunidades; Biomas Brasileiros e Mundiais
Impactos e Problemas Ambientais | factory | biologia.ecologia.impactos | Poluição; Desmatamento e Perda de Biodiversidade; Aquecimento Global e Mudanças Climáticas; Camada de Ozônio e Chuva Ácida; Lixo, Resíduos e Saneamento; Sustentabilidade e Desenvolvimento Sustentável; Legislação Ambiental e Unidades de Conservação
Genética | puzzle-piece | biologia.genetica.mendel | Conceitos Fundamentais; Primeira Lei de Mendel; Segunda Lei de Mendel; Alelos Múltiplos e Codominância; Herança Ligada ao Sexo; Interação Gênica e Pleiotropia; Heredogramas; Genética de Populações
Fisiologia Humana | anatomical-heart | biologia.humano.fisiologia,biologia.humano.imunologia | Histologia; Sistema Digestório; Sistema Respiratório; Sistema Circulatório; Sistema Excretor; Sistema Nervoso; Sistema Endócrino; Sistema Imunológico; Sistema Locomotor; Órgãos dos Sentidos
Classificação dos Seres Vivos e Taxonomia | card-index-dividers | biologia.seres.zoologia | Fundamentos da Taxonomia; Critérios de Classificação; Cladogramas e Filogenias; Domínios e Reinos
Botânica | herb | biologia.seres.botanica | Evolução e Classificação das Plantas; Histologia Vegetal; Morfologia Vegetal; Fisiologia Vegetal; Reprodução Vegetal
Zoologia | butterfly | biologia.seres.zoologia | Vírus; Evolução e Classificação dos Animais; Invertebrados I; Invertebrados II; Vertebrados; Fisiologia Comparada
Saúde e Patologias | microbe | biologia.humano.doencas,biologia.seres.microbiologia | Microbiologia; Viroses; Bacterioses; Protozooses; Verminoses; Micoses e Ectoparasitoses; Saúde Pública
Reprodução e Embriologia | hatching-chick | biologia.humano.reproducao | Tipos de Reprodução; Gametogênese; Sistema Reprodutor Humano; Fecundação e Desenvolvimento Embrionário; Anexos Embrionários; Métodos Contraceptivos e ISTs
# História
Antiguidade | classical-building | historia.antiguidade.prehistoria,historia.antiguidade.oriente,historia.antiguidade.grecia,historia.antiguidade.roma | Mesopotâmia e Egito; Grécia Antiga; Roma Antiga
Idade Média | castle | historia.medieval.feudalismo,historia.medieval.igreja,historia.medieval.islam,historia.medieval.baixa | Feudalismo; Igreja Medieval e Poder Religioso; Império Bizantino; Civilização Islâmica; Cruzadas; Crise do Feudalismo e Transição para a Modernidade
Idade Moderna | artist-palette | historia.moderna.renascimento,historia.moderna.reformas,historia.moderna.absolutismo,historia.moderna.iluminismo,historia.contemporanea.revfrancesa,historia.contemporanea.revindustrial | Renascimento Cultural e Científico; Reforma Protestante e Contrarreforma; Absolutismo; Mercantilismo; Revolução Inglesa; Iluminismo; Independência dos EUA; Revolução Francesa; Revoluções Liberais e Nacionalismo no Século XIX; Revolução Industrial
Expansão Marítima | sailboat | historia.moderna.navegacoes,historia.america.precolombianos,historia.america.colonizacao | Contexto Europeu; Povos Pré-Colombianos; Navegações Portuguesas; Navegações Espanholas; Tratado de Tordesilhas e Disputas Coloniais; Chegada ao Brasil e Primeiros Contatos
Brasil Colônia | feather | historia.colonia.indigenas,historia.colonia.economia,historia.colonia.escravidao,historia.colonia.revoltas | Período Pré-Colonial; Administração Colonial; Economia Açucareira; Escravidão, Tráfico Negreiro e Resistência (quilombos); Povos Indígenas; União Ibérica (1580–1640); Invasões (francesas e holandesas); Entradas e Bandeiras; Economia Mineradora e Ciclo do Ouro; Sociedade Colonial; Revoltas Coloniais; Reformas Pombalinas
Brasil Império | crown | historia.imperio.independencia,historia.imperio.regencia,historia.imperio.segundoreinado,historia.imperio.abolicao,historia.america.independencias | Contexto: Iluminismo, Revolução Francesa e Independências Americanas; Independências na América Latina; Transferência da Corte Portuguesa ao Brasil; Independência do Brasil; Primeiro Reinado (D. Pedro I, Constituição de 1824); Período Regencial; Segundo Reinado; Guerra do Paraguai; Movimento Abolicionista e Abolição da Escravidão; Proclamação da República
República Velha | hot-beverage | historia.republica.velha | Estrutura Política; Positivismo e a República; Economia Cafeeira e Imigração; Ciclo da Borracha; Movimentos Sociais; Tenentismo; Cultura e Semana de Arte Moderna (1922); Crise da República Velha e Revolução de 1930
Era Vargas | briefcase | historia.republica.vargas | Revolução de 1930 e Governo Provisório; Revolução Constitucionalista de 1932; Governo Constitucional (1934–1937); Estado Novo (1937–1945); Trabalhismo, CLT e Populismo; Industrialização e Nacionalismo Econômico; Brasil na Segunda Guerra Mundial
Período Democrático (1945–1964) | ballot-box-with-ballot | historia.republica.democratica | Redemocratização de 1945 e Governo Dutra; Retorno e Segundo Governo Vargas (1951–1954); Governo JK, Plano de Metas e Construção de Brasília; Jânio Quadros e João Goulart; Reformas de Base e Crise Política
Regime Militar | shield | historia.republica.ditadura | Golpe de 1964 e Contexto; Atos Institucionais (AI-1 ao AI-5); Milagre Econômico; Repressão, Censura e Resistência; Cultura e Resistência Artística; Crise Econômica dos Anos 80; Abertura Política
Redemocratização e Nova República | scroll | historia.republica.novarepublica | Diretas Já e Eleição de Tancredo Neves; Constituição de 1988; Governo Collor e Impeachment; Plano Real e Governo FHC; Governo Lula e Políticas Sociais; Governos Recentes e Brasil Contemporâneo
Imperialismo | world-map | historia.contemporanea.imperialismo | Revolução Industrial; Neocolonialismo e Partilha da África; Imperialismo na Ásia; Consequências e Tensões Pré-Guerra
Primeira Guerra Mundial | bomb | historia.contemporanea.primeiraguerra | Causas; O Conflito; Tratado de Versalhes e Consequências
Período Entre-Guerras | chart-decreasing | historia.contemporanea.totalitarismos,historia.contemporanea.revrussa | Revolução Russa; Crise de 1929 e New Deal; Nazifascismo e Regimes Totalitários; Guerra Civil Espanhola
Segunda Guerra Mundial | military-helmet | historia.contemporanea.segundaguerra | Causas e Início do Conflito; Principais Acontecimentos e Frentes de Batalha; Holocausto; Fim da Guerra e Consequências
Guerra Fria | satellite | historia.contemporanea.guerrafria | Mundo Bipolar (EUA × URSS); Corrida Armamentista e Corrida Espacial; Conflitos Indiretos e Revolução Cubana; Revolução Chinesa; Queda do Muro de Berlim e Fim da URSS
Globalização e Mundo Contemporâneo | globe-showing-americas | historia.contemporanea.atual | Nova Ordem Mundial; Globalização; Terrorismo e Conflitos Contemporâneos; Direitos Humanos e Movimentos Sociais Globais
África, Ásia e Oriente Médio | camel | historia.contemporanea.descolonizacao | Civilizações Africanas Pré-Coloniais; Cultura Africana e Influência no Brasil; Descolonização Afro-Asiática; Conflitos no Oriente Médio; Apartheid
# Geografia
Capitalismo e Sistemas Econômicos | money-bag | geografia.economia.globalizacao | Modos de Produção ao Longo da História; Capitalismo Comercial (Mercantilismo); Capitalismo Industrial; Capitalismo Financeiro e Informacional; Socialismo e Experiências Socialistas; Subdesenvolvimento e Divisão Internacional do Trabalho
Indústria e Industrialização | factory | geografia.economia.industria | Revolução Industrial e suas Fases; Fatores Locacionais da Indústria; Tipos de Indústria; Industrialização nos Países Desenvolvidos; Industrialização nos Países Subdesenvolvidos; Industrialização Brasileira; Desconcentração Industrial e Tecnopolos
Globalização | globe-showing-americas | geografia.economia.globalizacao | Conceito e Fases da Globalização; Organismos Internacionais; Blocos Econômicos; Comércio Internacional e Fluxos Financeiros; Revolução Técnico-Científico-Informacional; Globalização e Desigualdade
Urbanização | cityscape | geografia.humana.urbanizacao | Processo de Urbanização; Urbanização nos Países Desenvolvidos; Urbanização nos Países Subdesenvolvidos; Urbanização Brasileira; Rede Urbana e Hierarquia das Cidades; Problemas Urbanos
Energia e Transportes | delivery-truck | geografia.economia.energia,geografia.economia.transportes | Matriz Energética Mundial; Fontes Não Renováveis; Fontes Renováveis; Matriz Energética Brasileira; Transportes e Logística; Transportes no Brasil
Formação Territorial do Brasil | triangular-flag | geografia.regional.regioes | Expansão e Configuração do Território; Regionalização do Brasil; Desigualdade Regional; A Questão da Amazônia
População e Demografia | busts-in-silhouette | geografia.humana.populacao,geografia.humana.migracoes | Conceitos Demográficos; Teorias Demográficas; Transição Demográfica; Estrutura Etária e Pirâmides Etárias; Movimentos Migratórios; Migrações no Brasil; Migrações Internacionais e Refugiados
Geografia Agrária | tractor | geografia.agrario.agro,geografia.agrario.questao | Sistemas Agrícolas; Modernização da Agricultura; Estrutura Fundiária e Questão da Terra; Agricultura Brasileira; Reforma Agrária e Movimentos Sociais no Campo; Pecuária e Extrativismo
Desenvolvimento Humano | house | geografia.humana.populacao | Indicadores Socioeconômicos; Desigualdade Social e Pobreza; Educação e Saúde como Indicadores de Desenvolvimento; Desigualdade Regional no Brasil; Questões Étnico-Raciais e de Gênero
Geopolítica e Ordem Internacional | speech-balloon | geografia.geopolitica.ordem,geografia.geopolitica.conflitos | Conceito de Estado, Nação e Território; Ordem Bipolar; Nova Ordem Mundial; Conflitos Territoriais e Étnicos Contemporâneos; Terrorismo e Fundamentalismo; Geopolítica do Brasil
Cartografia | compass | geografia.cartografia.escala,geografia.cartografia.projecoes,geografia.cartografia.geotecnologias | Movimentos da Terra; Coordenadas Geográficas; Fusos Horários; Projeções Cartográficas; Escalas; Leitura e Interpretação de Mapas Temáticos; Sensoriamento Remoto e Geoprocessamento
Geologia | volcano | geografia.fisica.relevo | Estrutura Interna da Terra; Tectônica de Placas; Terremotos e Vulcanismo; Tempo Geológico; Estrutura Geológica do Brasil; Recursos Minerais e Mineração no Brasil
Relevo e Solos | mountain | geografia.fisica.relevo,geografia.fisica.solos | Agentes Internos do Relevo; Agentes Externos do Relevo; Formas de Relevo; Relevo Brasileiro; Solos; Erosão e Degradação dos Solos no Brasil
Clima | sun-behind-cloud | geografia.fisica.clima | Elementos do Clima; Fatores Climáticos; Tipos Climáticos Mundiais; Clima do Brasil; Fenômenos Climáticos
Hidrografia | droplet | geografia.fisica.hidrografia | Ciclo Hidrológico; Bacias Hidrográficas; Hidrografia Brasileira; Água como Recurso; Oceanos e Mares
Biomas | palm-tree | geografia.fisica.biomas | Biomas Mundiais; Domínios Morfoclimáticos do Brasil; Amazônia; Cerrado; Mata Atlântica; Caatinga, Pantanal e Pampas
Meio Ambiente e Fenômenos Climáticos | tornado | geografia.ambiente.problemas,geografia.ambiente.clima,geografia.ambiente.conservacao | Aquecimento Global e Efeito Estufa; Desmatamento e Queimadas; Poluição; Camada de Ozônio e Chuva Ácida; Conferências Ambientais; Desenvolvimento Sustentável e Legislação Ambiental Brasileira; Crise Hídrica e Gestão de Recursos Naturais
# Filosofia
Introdução à Filosofia | owl | filosofia.temas.conhecimento | O que é Filosofia; A Passagem do Mito ao Logos; Mito e Religião
Pré-Socráticos | amphora | filosofia.antiga.presocraticos | Características Gerais; Filósofos Jônicos; Filósofos Itálicos e Eleatas; Pluralistas e Atomistas
Sócrates e os Sofistas | speaking-head | filosofia.antiga.platao | Os Sofistas; Sócrates
Platão | flashlight | filosofia.antiga.platao | Teoria das Ideias (Formas); Alegoria da Caverna; Epistemologia Platônica; Filosofia Política de Platão; Ética e Alma em Platão
Aristóteles | scroll | filosofia.antiga.aristoteles | Metafísica; Lógica; Ética; Filosofia Política; Epistemologia, Ciência e Estética
Filosofia Helenística | olive | filosofia.antiga.helenistica | Estoicismo; Epicurismo; Cinismo; Ceticismo
Filosofia Medieval (Patrística e Escolástica) | church | filosofia.medieval.medieval | Contexto e Características; Patrística; Escolástica
Filosofia do Renascimento | crown | filosofia.moderna.maquiavel | Contexto e Características; Maquiavel; Pensadores do Renascimento
Racionalismo e Empirismo | brain | filosofia.moderna.racionalismo | Racionalismo; Empirismo; Racionalismo × Empirismo
Contratualistas (Filosofia Política Moderna) | speech-balloon | filosofia.moderna.contratualistas,filosofia.temas.politica | O Contrato Social; Thomas Hobbes; John Locke; Jean-Jacques Rousseau; Montesquieu
Kant | star | filosofia.moderna.kant,filosofia.temas.etica | Contexto e Projeto Filosófico; Epistemologia Kantiana; Ética Kantiana; Utilitarismo (Bentham e Mill); Filosofia Política de Kant
Hegel e Positivismo | hourglass-not-done | filosofia.temas.conhecimento | Contexto e Sistema Hegeliano; Dialética Hegeliana; Filosofia da História; Relação Senhor-Escravo; Positivismo (Auguste Comte)
Marx | gear | filosofia.contemporanea.marx | Materialismo Histórico e Dialético; Luta de Classes; Mais-Valia e Alienação; Ideologia; Crítica ao Capitalismo e Revolução
Nietzsche | high-voltage | filosofia.contemporanea.nietzsche | Crítica à Moral Ocidental; A Morte de Deus; Vontade de Potência e Além-do-Homem; Crítica à Racionalidade
Existencialismo | mirror | filosofia.contemporanea.existencialismo | Características Gerais; Kierkegaard; Heidegger; Sartre; Simone de Beauvoir; Albert Camus
Escola de Frankfurt | television | filosofia.contemporanea.frankfurt,filosofia.temas.estetica | Contexto e Características; Adorno e Horkheimer; Walter Benjamin; Habermas
Filosofia Contemporânea | light-bulb | filosofia.contemporanea.poder | Michel Foucault; Hannah Arendt; Zygmunt Bauman; Guy Debord; Filosofia e Temas Contemporâneos
# Sociologia
Introdução à Sociologia | busts-in-silhouette | sociologia.classicos.durkheim | O que é Sociologia; Contexto Histórico do Surgimento da Sociologia; Augusto Comte e o Positivismo; Sociologia e suas Áreas
Émile Durkheim | link | sociologia.classicos.durkheim | Fato Social; Solidariedade Mecânica e Solidariedade Orgânica; Divisão Social do Trabalho; Anomia; O Suicídio; Consciência Coletiva
Max Weber | card-file-box | sociologia.classicos.weber | Ação Social; Tipos de Dominação; Burocracia; A Ética Protestante e o Espírito do Capitalismo; Tipo Ideal; Estratificação Social em Weber
Karl Marx | hammer | sociologia.classicos.marx | Classes Sociais e Luta de Classes; Alienação do Trabalho; Ideologia e Superestrutura; Mais-Valia e Exploração
Cultura e Identidade | performing-arts | sociologia.cultura.cultura,sociologia.cultura.consumo | Conceito de Cultura; Etnocentrismo e Relativismo Cultural; Cultura Erudita, Cultura Popular e Cultura de Massa; Indústria Cultural; Identidade e Alteridade; Patrimônio Cultural Material e Imaterial; Diversidade Cultural no Brasil
Socialização e Instituições Sociais | school | sociologia.cultura.cultura | Conceito de Socialização; Agentes de Socialização; Instituições Sociais; Família como Instituição; Religião como Instituição Social; Escola como Instituição Social
Estratificação e Desigualdade Social | balance-scale | sociologia.desigualdade.social,sociologia.desigualdade.racial,sociologia.desigualdade.genero | Formas de Estratificação; Desigualdade Social; Mobilidade Social; Desigualdade Racial no Brasil; Desigualdade de Gênero; Pobreza e Exclusão Social
Trabalho e Sociedade | gear | sociologia.trabalho.trabalho | Conceito Sociológico de Trabalho; Trabalho no Capitalismo; Fordismo e Toyotismo; Trabalho Formal e Informal; Precarização do Trabalho e Uberização; Desemprego Estrutural e Tecnológico; Trabalho Escravo Contemporâneo
Poder, Estado e Democracia | classical-building | sociologia.politica.cidadania | Conceito de Poder; Estado Moderno e suas Funções; Democracia; Autoritarismo e Totalitarismo; Participação Política e Cidadania; Políticas Públicas
Movimentos Sociais e Cidadania | megaphone | sociologia.politica.movimentos | Conceito de Movimento Social; Movimento Feminista; Movimento Negro; Movimento LGBTQIA+; Movimentos no Campo; Movimentos Ambientalistas; Novos Movimentos Sociais e Ativismo Digital
Sociologia Brasileira | books | sociologia.desigualdade.racial | Gilberto Freyre; Sérgio Buarque de Holanda; Caio Prado Júnior; Florestan Fernandes; Darcy Ribeiro
Sociologia Contemporânea | eyes | sociologia.cultura.consumo | Pierre Bourdieu; Erving Goffman; Norbert Elias; Anthony Giddens; Zygmunt Bauman
Temas Contemporâneos | mobile-phone | sociologia.politica.midia,sociologia.politica.violencia | Violência e Segurança Pública; Mídia, Comunicação e Redes Sociais; Tecnologia e Sociedade; Questão Racial Contemporânea; Questões de Gênero e Sexualidade na Contemporaneidade; Meio Ambiente e Sociedade
# Linguagens
Funções da Linguagem | megaphone | portugues.funcoes.funcoes | Conceito de Comunicação e Elementos; Função Referencial (Denotativa); Função Emotiva (Expressiva); Função Conativa (Apelativa); Função Fática; Função Metalinguística; Função Poética
Variação Linguística | speaking-head | portugues.variacao.regional,portugues.variacao.norma | Conceito de Variação Linguística; Variação Diatópica (Regional); Variação Diastrática (Social); Variação Diafásica (Situacional/Estilística); Variação Diacrônica (Histórica); Preconceito Linguístico
Linguagem Verbal e Não Verbal | framed-picture | portugues.generos.quadrinhos | Linguagem Verbal; Linguagem Não Verbal; Linguagem Mista (Verbal + Não Verbal); Multimodalidade e Multissemiose
Tipologia Textual | page-facing-up | portugues.interpretacao.tese | Texto Narrativo; Texto Descritivo; Texto Dissertativo-Argumentativo; Texto Expositivo; Texto Injuntivo (Instrucional)
Gêneros Textuais | newspaper | portugues.generos.jornalisticos,portugues.generos.digitais,portugues.generos.instrucionais | Conceito de Gênero Textual; Gêneros Jornalísticos; Gêneros Literários; Gêneros Digitais e Contemporâneos; Gêneros do Cotidiano e Institucionais
Progressão Temática e Organização Textual | bookmark-tabs | portugues.interpretacao.tese,portugues.gramatica.sintaxe | Progressão Temática; Paragrafação e Estrutura Textual; Operadores Argumentativos
Mecanismos de Coesão e Coerência | link | portugues.gramatica.coesao | Coesão Textual; Coerência Textual; Referenciação e Anáfora; Pressupostos e Implícitos
Intertextualidade | open-book | portugues.interpretacao.intertexto | Conceito de Intertextualidade; Tipos de Intertextualidade; Intertextualidade no ENEM
Semântica e Construção de Sentido | magnifying-glass-tilted-left | portugues.gramatica.semantica,portugues.interpretacao.inferencia | Denotação e Conotação; Polissemia e Ambiguidade; Relações Semânticas; Sentido e Contexto; Efeitos de Sentido de Recursos Morfossintáticos
Figuras de Linguagem | sparkles | portugues.funcoes.funcoes | Figuras de Palavra (Tropos); Figuras de Pensamento; Figuras de Sintaxe (Construção); Figuras de Som (Harmonia)
Texto Poético, Expressividade e Lirismo | rose | literatura.generos.poesia | Estrutura do Texto Poético; Eu Lírico; Recursos Expressivos na Poesia; Leitura e Interpretação de Poemas no ENEM
Campanhas Publicitárias, Anúncios e Influência | shopping-bags | portugues.generos.publicidade | Linguagem Publicitária; Estratégias de Persuasão; Campanhas Sociais e de Saúde Pública; Propaganda × Publicidade
Crítica Social, Cultural e Artística | performing-arts | portugues.generos.quadrinhos,artes.visuais.contemporanea,artes.cenicas.teatro,artes.cenicas.cinema,artes.musica.musica,educacaoFisica.praticas.esportes,educacaoFisica.praticas.lutas,educacaoFisica.praticas.jogos,educacaoFisica.saude.saude,educacaoFisica.saude.corpo | Charge, Cartum e Tirinha; Crônica como Crítica Social; Manifestações Artísticas e Culturais; Leitura Crítica de Textos Midiáticos; Linguagem Corporal e Práticas Culturais do Corpo
Patrimônio Cultural e Memória | amphora | artes.visuais.patrimonio,artes.visuais.brasileira | Patrimônio Material e Imaterial; Memória Coletiva e Identidade; Políticas de Preservação
Literatura | books | literatura.colonial.quinhentismo,literatura.colonial.barroco,literatura.colonial.arcadismo,literatura.xix.romantismo,literatura.xix.realismo,literatura.xix.parnasianismo,literatura.xx.premodernismo,literatura.xx.modernismo,literatura.xx.geracao30,literatura.xx.geracao45,literatura.xx.contemporanea,literatura.generos.prosa,literatura.generos.cronica,literatura.generos.teatro,artes.visuais.vanguardas | Trovadorismo; Humanismo; Classicismo; Quinhentismo; Barroco; Arcadismo; Romantismo; Realismo; Naturalismo; Parnasianismo; Simbolismo; Pré-Modernismo; Modernismo
# Redação
Princípios Gerais da Redação ENEM | writing-hand |  | Mentoria: Como Dominar a Redação ENEM; Tipologia Textual: Dissertativo-Argumentativo; Texto Argumentativo × Texto Expositivo; Estrutura da Redação ENEM; Estrutura dos Parágrafos; Linguagem da Redação ENEM; As 5 Competências da Redação ENEM; Princípio da Progressão Textual Coerente e Coesa; Eixos Temáticos da Redação ENEM; Motivos de Nota Zero; Como Usar os Textos Motivadores
Procedimentos Pré-Textuais | light-bulb |  | Compreensão Profunda da Frase Temática; Problematização do Tema; Brainstorm e Recrutamento de Ideias; Montagem do Esqueleto da Redação; Identificação do Problema e Seleção dos Argumentos; Argumentos Versáteis
Introdução Perfeita | door |  | Estrutura Profunda da Introdução; Estratégias de Contextualização; Contextualização com Repertórios Socioculturais; Contextualização com Panorama Positivo; Contextualização com Panorama Negativo; Contextualização com Repertórios Históricos; Contextualização com Áreas do Conhecimento; Contextualização com Alusão Literária; Contextualização com Dados Estatísticos; Apresentação do Tema Problematizado; Apresentação da Tese com Dois Argumentos; Marcadores de Opinião; Encaminhamentos Argumentativos Eficientes; Conectivos Elegantes e Eficientes para a Introdução
Desenvolvimento Perfeito | hammer |  | Objetivo dos Parágrafos de Desenvolvimento; Estrutura do Desenvolvimento: Tópico-Frasal, Fundamentação, Conexão e Encerramento; A Lógica do Tópico-Frasal; Estratégias para o Tópico-Frasal; Fundamentação e Conexão; Estratégias de Fundamentação e de Conexão; Perguntas Estratégicas de Investigação do Problema; Articulação de Repertórios no Desenvolvimento; Encerramento do Desenvolvimento; Conectivos Elegantes e Eficientes para o Desenvolvimento
Conclusão Perfeita | chequered-flag |  | Princípios da Conclusão Perfeita; O Tópico-Frasal Conclusivo; Os 5 Elementos da Proposta de Intervenção; Elemento 1: Agente; Elemento 2: Ação; Elemento 3: Meio/Modo; Elemento 4: Finalidade; Elemento 5: Detalhamento; Estratégias para a Proposta de Intervenção; Estratégias de Seleção dos Agentes; Conclusão Responsabilizando o Estado; Conclusão Responsabilizando a Mídia; Conclusão Responsabilizando a Escola; Conclusão Responsabilizando a Sociedade; Conectivos Elegantes para a Conclusão
Repertórios Socioculturais | books |  | O que é Repertório Sociocultural; Critérios de Qualidade do Repertório; Tipos de Repertório; Como Construir um Banco de Repertórios; Como Integrar o Repertório ao Texto
Processos Pós-Textuais | counterclockwise-arrows-button |  | Revisão do Conteúdo; Revisão da Forma; Reescrita e Aprimoramento
Domínio da Norma Culta (Competência 1) | check-mark-button |  | Concordância Verbal e Nominal; Regência Verbal e Nominal; Crase; Pontuação; Ortografia e Acentuação; Uso Adequado de Pronomes; Paralelismo Sintático e Semântico
`;
    root.KingChecklistOld = `
Matemática>Fundamentos da Matemática=Operações básicas;Múltiplos e divisores
Matemática>Razão, Proporção e Regra de Três=Razão e proporção;Regra de três
Matemática>Matemática Financeira Básica=Matemática financeira
Matemática>Grandezas e Medidas=Unidades de medida
Matemática>Conjuntos=Conjuntos e lógica
Matemática>Fundamentos da Álgebra e Equações=Equações e sistemas
Matemática>Função do Primeiro Grau=Função afim
Matemática>Função do Segundo Grau=Função quadrática
Matemática>Sequências e Progressões=Progressão aritmética;Progressão geométrica
Matemática>Matrizes=Matrizes e sistemas lineares
Matemática>Estatística e Análise de Dados=Estatística;Gráficos e tabelas
Matemática>Geometria Plana=Ângulos e triângulos;Polígonos e áreas;Circunferência e círculo
Matemática>Geometria Espacial=Geometria espacial: prismas e cilindros;Geometria espacial: pirâmides, cones e esferas;Vistas e planificações
Biologia>Citologia e Moléculas da Vida=Bioquímica;Citologia
Biologia>Biologia Molecular=Divisão celular
Biologia>Genética=Genética mendeliana
Biologia>Biotecnologia=DNA e biotecnologia
Biologia>Evolução, Forma e Função dos Seres Vivos=Evolução
Biologia>Ecologia=Cadeias e energia;Relações ecológicas;Ciclos biogeoquímicos
Biologia>Impactos e Problemas Ambientais=Impactos ambientais
Biologia>Saúde e Patologias=Vírus, bactérias e fungos;Doenças e saúde pública
Biologia>Fisiologia Humana=Imunologia
Química>Processos de Separação de Misturas=Substâncias e misturas
Química>Tabela Periódica e suas Propriedades=Tabela periódica
Química>Ligações Químicas, Propriedades dos Compostos e Polaridade=Ligações químicas;Forças intermoleculares
Química>Química Inorgânica=Funções inorgânicas
Química>Química Orgânica I=Cadeias e funções orgânicas
Química>Química Orgânica II=Isomeria;Reações orgânicas
Física>Cinemática I=Cinemática
Física>Dinâmica I=Leis de Newton
Física>Dinâmica III=Trabalho e energia;Impulso e quantidade de movimento
Física>Termologia I=Calorimetria;Dilatação térmica
Física>Termologia II=Termodinâmica
Física>Óptica=Óptica geométrica
Física>Ondulatória I=Ondulatória
Física>Ondulatória II=Acústica
Física>Eletrodinâmica I=Eletrodinâmica
Física>Magnetismo e Eletromagnetismo=Magnetismo
Linguagens>Semântica e Construção de Sentido=Interpretação de texto
Linguagens>Gêneros Textuais=Gêneros jornalísticos e publicitários;Gêneros digitais
Linguagens>Crítica Social, Cultural e Artística=Charge, tirinha e quadrinhos
Linguagens>Mecanismos de Coesão e Coerência=Coesão e coerência
Linguagens>Literatura=Literatura colonial;Romantismo;Realismo e Naturalismo;Parnasianismo e Simbolismo;Pré-modernismo;Modernismo;Literatura contemporânea
Linguagens>Texto Poético, Expressividade e Lirismo=Gêneros literários
Linguagens>Patrimônio Cultural e Memória=Arte brasileira e patrimônio
História>Idade Moderna=Reformas e absolutismo;Iluminismo e Revolução Francesa
História>Expansão Marítima=Expansão marítima e Renascimento;América
História>Imperialismo=Revolução Industrial e imperialismo
História>Segunda Guerra Mundial=Guerras mundiais e totalitarismo
História>Brasil Colônia=Brasil: povos indígenas e colonização;Escravidão e resistência
História>Brasil Império=Independência e Primeiro Reinado;Segundo Reinado e abolição
História>Período Democrático (1945–1964)=República democrática
História>Regime Militar=Ditadura Militar
História>Redemocratização e Nova República=Nova República
Geografia>Meio Ambiente e Fenômenos Climáticos=Questões ambientais
Geografia>População e Demografia=População;Migrações
Geografia>Geografia Agrária=Espaço agrário
Geografia>Indústria e Industrialização=Indústria
Geografia>Geopolítica e Ordem Internacional=Geopolítica
Geografia>Formação Territorial do Brasil=Brasil regional
Filosofia>Filosofia Medieval (Patrística e Escolástica)=Filosofia medieval
Filosofia>Contratualistas (Filosofia Política Moderna)=Política moderna
Filosofia>Kant=Kant e Iluminismo
Filosofia>Introdução à Filosofia=Filosofia antiga
Sociologia>Cultura e Identidade=Cultura e indústria cultural
Sociologia>Estratificação e Desigualdade Social=Desigualdades
Sociologia>Movimentos Sociais e Cidadania=Cidadania e movimentos sociais
Sociologia>Temas Contemporâneos=Mídia e violência
Sociologia>Introdução à Sociologia=Clássicos da sociologia
`;
    root.KingChecklistOldSet = '9n2fzy 11ir0dl ug1y4q i0i92w 1i1x57n 15zzful 1ebg99b 95wxoj 68ttnr tsnkoy 375j52 375jdb urlyga 37w342 1dij2js 6w8xt8 jgh864 1advjxn skhqnr m9kxgq 1ae0sa9 ioyz4f kjtuje 7bwtbx y7g8jm vnbb4v 10iqboj 156krmh 18p80p5 1ab3oz5 1dwakds 11gw8ld kdsx82 yivuky mxt66t 2vwonc 310jfq u66til 19men9w ve05d8 658qg3 10r2c1a 15sywyj 1fdgfel wt3kg9 1mju3k2 1v5rpvu 1umcos8 188lfxy b7pxf4 1eiibn6 1n2lig x4x0uj xblaxk z7q98z d8fcgv 1sgrjvi ncidh1 ovltxt 1jlvl9j 5fmrmx w86q1l zsdkld 7iu2ds 6fzy8f 17jbevt gaghlr 170z44c bkdo4e srrma0 uji0mn npfjsz qdogt2 dq5v40 op4gq1 l1e02k f392qu 18xp2qq cmzd7y lxctyl tlpipt s8fset mus29x uiw9fs 8g8edk 72z7br 2vzbr5 k2o2vi yiymg2 nf4e1z 1512jnn ojfns8 k7xly2 1xa1vh4 nhnws4 15j21rg 7f0czr nmx7z 58ypjc f9sfrm lwghri 1a2kwox 1scw2lv 3fgaw4 15xpfu5 1vvmft5 kbsztl 2te5k1 prb9q4 jjfg3p no72za fl8xet kb3zfc pql7o5 88gh7d ehl6yu wbfya 19607sk j0xopi uwoddr o9hzw3 12kn75a 1o5g0zh tw8t4y l11lq6 9uswl9 e6h44f 1llpmo 17ms40p 2xckr5 316t4g fle62l 75pntz wrqhzj kbqg6g 11zk671 1nqe1q1 5e902i 7kbx9e 1vzoc6m yjbknb 176cvn8 zs3gsq 1ilmq8s 6yc572 9am4a0 187vi1a uu9zo7 1grmtn5 1978qzc iuyd3y j0cqsd ru4n4r lerg03 92keq2 1cjguof o2beq4 oa7qrh 1qo6zn2 iohnlj 8cbuw6 k2kc7e cw1xz7 y0u7z nu37wc f01mi2 6p7lxb 1w76ro9 a5vk9q r0vc8g ag1a3s 759wno 1yl2omq 1est9j4 1yt83l7 13b2lu5 1i218po 197h9ae 1piia3s 1w0fv5s 1f4tjt7 pfmfxu ocuzo2 19zfsfg rmjz8w 9fy4a2 1x2kw 1dn4utk 15m7w19 1yotao3 1lz2e2h nxr9lt yivk5z k6v26p imk3fc 43s6vb 1d2s9b9 udmuq6 jyjh2 p07jvi 1b92cd5 358eha 16rutzx 1bei80 mnob8j 1ci45h4 1pz8u7r u6d6w6 d8j7oj 1m153fn 12my5pz 1ybtkhf cv60aj 1ahnh18 1q3049q l8dl2l ysdo83 1j8n4cm zeqeob mjpqm9 1pw5g7h qdpluw 12rppfd 17jb9nq b33ftw 38mzpz 1y5yydf 19xb81j ft8676 1jejqud x7u203 1je5ylu xn5px0 e9d7oo 1x7c0zo 5wlrbe 1lw6nwu 7gsbnm 1r72mz8 1qvcwrv 1bb0cnm 14kqmyb 1u0mpp0 yjsylo 1esyiab 18rgec7 1lmmmxj 1ckzzg3 jkq7lz 2588qv 18jle7o u1gz0v 1hpz7j6 1ndk1wr n299fk 1ths83o qopd3a xxjfjc xofz4v 1ou70me 15j6s5b 14yeqjh 2at38q vwmufo btn5vs lqodfa 2wm3r7 yjccul s728mb 1x4c9wi zr9gs1 1iva4f 1ig7w4u 12mi5nz 15x7jc6 6ei5mm 12y5fps v0vwng 1qitmq4 v3vc85 2uerye 1ce2fxk 2uibp1 nirwca gnvyaa qu4ytx o3x40p 1rtfecn 1xhnzuf bk2s0q 13dat9x sczo8d 11q9ob3 fagtlb 9rtcrt v4i4mx 1mupoca s05x2o s7ijej ovijp9 r2hlje 1nrwkez tyc6da 1c64mcl 2le59r dl0d72 1ocqg97 375n7g vjxnje 17o3rjn 1fyjlmj y5k3cj nbovz1 1t7e0pe 1qt4snj 1t0u1te 14pobue 1tr7gtf 2f6413 nlsdav k0qao2 33t9jr 1o4oj65 scam2t gtk1j8 lkbqas 1oe959m ooj9sp 1dttjnz kah5lf b53opl wdais9 t6n0tm qagok0 118sxwb 4ofoyh xxq1y9 1odml5g yixqc7 19y4c53 1vlcfb3 4jzin8 8d81ur x97etd ljr22y 12jt40k g1q3a6 nnz0ou hod2gn lv9e28 1tgs5zw 1hrcx6k 8kig0a 1y9k3se h46ytk 1okrtwx 175w0rd 1eq6wy oif2wk 14p1uue 3cvwhi j1ubf6 160ml97 89ick5 hkxno9 195uida t06rn1 upfp7l 1wve6o4 tnrngs veaq2x j9xqkf 7r8ltl ez425p 1693j3e 1xk7o7h lpvte7 1e1tjzs nhnzeg 184kebw 1q87lts afi3gg 1lwppm6 mp7i6l 17mwoi3 177du16 f2df4u npn3fk 1o5owgh 2xd1ql 1yq6rtl 6rt3qa 1oavash 8rv5zk zspwuo ox6872 375yes d39fkp 13y0tpz 16yfn29 17292c9 qzy0fk v5e8q9 7xia8q 19rtpqa 143lzpg 1fyqor7 vr2al dh5mx9 9oj0p6 19xp72z 17kk4rt yj1dub igfqxw m59jur nondy6 gr6sb0 1johwrw 1dmdlll pljbiz maugel bg29go 1w22p3n cm4vv3 glj2my 369pzd 15oysv9 ggakys 1c2e1rr q45t01 2efd9z 13rknc3 5ig1pw 1m61k70 9fyd07 o5dtm2 1tj8oc2 f0m8ni c669bh 1ne1x4h 19zkkg8 170s7x5 1gkz3lc aecqwu 1knvwm6 10gc85i 3xahqo qumyun 1vbfhwo 13bj7u4 ma0xtp 1475ww4 17gpq68 10w8ham 11lzf7a r356nr 1s8t8n 7vr4qz zgwung 1oyhqvx 19kdh6y 3zpefc 1d69eex j4l50j 1wjtug4 1jjuek9 qcjliu qu5din 11ueaza 1b3h9zi 2qpewm 158dz05 1ue43pl 132qsg5 gtfox4 bf5gae vg90zo 33cke2 ap4wz2 13npjf 14mddua 1w18gx8 1mxzu4v eig6w4 1i7wvvv 1ete1oo 9dusfp 2nwo9d vglnii f36xlu 1loqljt tr0rsr tr0rrt 1uln7jc 2su38f pfyeci nhrc8n 1sss54f rjmbpr 5mb72e 1wp6ypj 1wvi2nw 1w44l7n 1myk28i x1qa6g 1wbygvh 1rixs90 z9klsi 1tffi7d 6ysn0z 1jm9udr 5cj31 1ta5972 qm1oq2 nhmmgh bq1xxb 1h52n64 olaehx 1hprbap 1bgoh42 f9q3mk 12n7z51 31vhy3 1xox5c7 17an7qt 1qx188f io0i8u 1qm8k08 34rqvf n22lz2 yjbmlw bitki4 1avcg02 qug2ev 1s9w07g imc4r4 jcjv7p j34snh vc9zg9 1006soy 15y3xbt ko4fc4 1cfmpe7 1huvcqi nmb987 165dsmf j981ps 1b82f7k um5l7m iio92w 1okr1yw 1lflc2i qhutox y5s7vu 39oy3d 1r18krt 1nz30xu 1bmkvy4 serrvz owrkwr h0v3vw f4krwp 36fao5 5v2xqt 1d1gf4w oukid7 g1fb67 14m3sr0 uuk0rm 9q9sdg eune3i lqre1u lwnv9w eu026x fbuuxt 1ysmdmg 11b3anm ncm978 1mloibg 1hs8mw8 1brfjyt 1eytrnj yj00x0 1vylhi8 gfe22p uowogf 1lxaglg 1vccois 1r6c02z x7tf6p 1xodrh9 7o8vab 7zmanp l0959x 2srrnu 1f3plem 3hmmc s69y8e u0diyn 16lfr7d 140a1v8 1uk82nw gegcmn ag4xqb o4x4o4 8pd23p qw39g9 vdy9zg 1nue76c k9dpn9 836tpg 1d3phxn 16u3y5j 1db0obq 38nbnt jc1ctc 2xbsof 1g2sl8a i1kiw9 mtxrdc h7sagl m98emf outcri 17zyw5g mtpnh7 1cp2w4b 1jdivzd 1ji6t77 n9ae45 1th4i3o tl5jqx 1muy0cz 9i7rfl 120dnad 1upa8s0 1apepy7 1wmk9bp lqce3k 39vdep 15yoarm 2wt4z3 11hprlj 10fmgfq 1j0pdqy ei0u34 2rl7zs 1uyp1ig 1l9j1ai 10j1fn1 qsfban owd454 ne28hx 1pd10si 84pvim z9mg6x itmaql 126ho88 1x2lsjq mdmnds p77th9 amxpps dgafkh mhnvry 7si9yg 1dedl1q 1k42rgt 1mlvvxe 1ovizfn 12zt9sn 1nwwnd3 kkg9qy 1cnuyba 5nzczz rwxx4x fcl9wp 1cv06xo 1egtpcn 1qlrdb4 uvni5n tqnofh 1i5f452 92as6d kswzv3 yj19io kzvfr2 ma8jh6 pydmes 2v5d6z avnvwc 6iefxu 1oxejh 1sl1d6c c4wxst 16wwgv7 yiylib 1byzolw v3wy0y v0uhpy 1fecnq3 1ax99q7 2qpagv 1t0ii89 45a7iu a50ofh 1tvsjdw 35s5he 16w5ok8 pzhy1y 99bht9 37bcoa 140cts7 2ngpiv fr5s3n 1pgxe1v pivcdq yjboc4 mwzchd 1muqnjm 17f70v2 1ioqd0d 1a1ng6u 1bqm6vo tcert6 c2dgwp';
    if (typeof module !== 'undefined' && module.exports) module.exports = { text: root.KingChecklistText, old: root.KingChecklistOld, oldSet: root.KingChecklistOldSet };
})(typeof globalThis !== 'undefined' ? globalThis : this);
