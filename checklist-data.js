/* Checklist base do ENEM: matéria → conteúdo → tópicos, na ordem de estudo.
   O código depois de @ liga o conteúdo ao banco de questões. */
(function (root) { const text = `
# Matemática|matematica|#1c7ed6
Operações básicas @matematica.aritmetica.medidas: Números inteiros; Frações; Decimais; Potenciação; Radiciação; Expressões numéricas
Múltiplos e divisores @matematica.aritmetica.medidas: Divisibilidade; Números primos; MMC; MDC
Razão e proporção @matematica.aritmetica.razao: Razão; Proporção; Divisão proporcional; Escala; Densidade e velocidade média
Regra de três @matematica.aritmetica.razao: Grandezas diretas; Grandezas inversas; Regra de três composta
Porcentagem @matematica.aritmetica.porcentagem: Cálculo percentual; Aumentos e descontos; Variações sucessivas; Lucro e prejuízo
Matemática financeira @matematica.aritmetica.porcentagem: Juros simples; Juros compostos; Parcelas e financiamentos
Unidades de medida @matematica.aritmetica.medidas: Comprimento; Área; Volume e capacidade; Massa; Tempo; Notação científica
Conjuntos e lógica @matematica.contagem.logica: Operações com conjuntos; Diagrama de Venn; Problemas lógicos; Padrões
Equações e sistemas @matematica.algebra.equacoes: Equação do 1º grau; Sistemas; Equação do 2º grau; Inequações
Função afim @matematica.algebra.funcoes: Lei da função; Gráfico; Taxa de variação; Problemas de custo e receita
Função quadrática @matematica.algebra.funcoes: Gráfico; Raízes; Vértice; Máximos e mínimos
Função exponencial @matematica.algebra.logaritmos,matematica.algebra.funcoes: Propriedades; Gráfico; Crescimento e decaimento; Equações exponenciais
Função logarítmica @matematica.algebra.logaritmos: Definição; Propriedades; Gráfico; Escalas logarítmicas
Progressão aritmética @matematica.algebra.sequencias: Termo geral; Soma dos termos; Problemas
Progressão geométrica @matematica.algebra.sequencias: Termo geral; Soma finita; Soma infinita
Matrizes e sistemas lineares @matematica.algebra.matrizes: Operações; Determinantes; Sistemas lineares
Análise combinatória @matematica.contagem.combinatoria: Princípio fundamental da contagem; Permutação; Arranjo; Combinação
Probabilidade @estatistica.probabilidade.probabilidade: Espaço amostral; Eventos independentes; União de eventos; Probabilidade condicional
Estatística @estatistica.estatistica.medidas,estatistica.estatistica.dispersao: Média; Mediana; Moda; Média ponderada; Variância e desvio padrão
Gráficos e tabelas @estatistica.estatistica.graficos: Leitura de tabelas; Barras e colunas; Linhas; Setores; Histogramas
Ângulos e triângulos @geometria.plana.angulos: Ângulos; Semelhança; Teorema de Tales; Pitágoras; Relações métricas
Polígonos e áreas @geometria.plana.areas: Quadriláteros; Polígonos regulares; Perímetros; Áreas
Circunferência e círculo @geometria.plana.circulo: Comprimento; Área; Arcos e setores; Ângulos na circunferência
Trigonometria @geometria.trigonometria.trigonometria: Razões no triângulo retângulo; Ângulos notáveis; Lei dos senos; Lei dos cossenos; Ciclo trigonométrico; Relações fundamentais
Função trigonométrica @geometria.trigonometria.trigonometria: Seno e cosseno; Período e amplitude; Fenômenos periódicos
Geometria espacial: prismas e cilindros @geometria.espacial.volumes: Prismas; Cubo e paralelepípedo; Cilindro; Áreas e volumes
Geometria espacial: pirâmides, cones e esferas @geometria.espacial.volumes: Pirâmides; Cones; Esferas; Troncos
Vistas e planificações @geometria.espacial.vistas,geometria.plana.simetria: Vistas; Planificações; Projeções; Simetria
Geometria analítica @geometria.analitica.analitica: Plano cartesiano; Distância e ponto médio; Reta; Circunferência
# Biologia|natureza|#2f9e44
Bioquímica @biologia.celula.bioquimica: Água e sais minerais; Carboidratos; Lipídios; Proteínas e enzimas; Vitaminas; Ácidos nucleicos
Citologia @biologia.celula.citologia: Membrana; Citoplasma e organelas; Núcleo; Transporte celular
Divisão celular @biologia.celula.divisao: Ciclo celular; Mitose; Meiose
Metabolismo energético @biologia.celula.metabolismo: Fotossíntese; Respiração celular; Fermentação; Quimiossíntese
Genética mendeliana @biologia.genetica.mendel: Primeira lei; Segunda lei; Heredogramas; Grupos sanguíneos; Herança ligada ao sexo
DNA e biotecnologia @biologia.genetica.dna: Replicação; Transcrição e tradução; Mutações; Transgênicos e clonagem; PCR e testes de DNA
Evolução @biologia.evolucao.evolucao: Lamarck e Darwin; Seleção natural; Evidências; Especiação
Cadeias e energia @biologia.ecologia.cadeias: Cadeias e teias; Níveis tróficos; Pirâmides ecológicas
Relações ecológicas @biologia.ecologia.relacoes: Relações harmônicas; Relações desarmônicas; Populações; Sucessão ecológica
Ciclos biogeoquímicos @biologia.ecologia.ciclos: Carbono; Nitrogênio; Água; Oxigênio
Impactos ambientais @biologia.ecologia.impactos: Poluição; Eutrofização; Bioacumulação; Espécies invasoras; Biomas
Vírus, bactérias e fungos @biologia.seres.microbiologia: Vírus; Bactérias; Protozoários; Fungos
Botânica @biologia.seres.botanica: Grupos vegetais; Tecidos; Transporte; Reprodução; Hormônios vegetais
Zoologia @biologia.seres.zoologia: Invertebrados; Vertebrados; Adaptações
Fisiologia humana @biologia.humano.fisiologia: Digestão; Respiração; Circulação; Excreção; Sistema nervoso; Sistema endócrino
Imunologia @biologia.humano.imunologia: Defesas; Vacinas; Soros; Alergias
Doenças e saúde pública @biologia.humano.doencas: Viroses; Bacterioses; Parasitoses; Prevenção
Reprodução e embriologia @biologia.humano.reproducao: Sistemas genitais; Ciclo menstrual; Métodos contraceptivos; Desenvolvimento embrionário
# Química|natureza|#0ca678
Substâncias e misturas @quimica.geral.misturas: Estados físicos; Substâncias e misturas; Separação de misturas; Transformações
Propriedades da matéria @quimica.geral.misturas: Densidade; Pontos de fusão e ebulição; Curvas de aquecimento
Atomística @quimica.geral.atomistica: Modelos atômicos; Partículas; Isótopos; Distribuição eletrônica
Tabela periódica @quimica.geral.tabela: Organização; Raio atômico; Eletronegatividade; Energia de ionização
Ligações químicas @quimica.geral.ligacoes: Iônica; Covalente; Metálica; Geometria e polaridade
Forças intermoleculares @quimica.geral.ligacoes: Tipos de interação; Solubilidade; Ponto de ebulição
Funções inorgânicas @quimica.inorganica.funcoes: Ácidos; Bases; Sais; Óxidos; Chuva ácida
Reações químicas @quimica.inorganica.reacoes: Balanceamento; Tipos de reação; Leis ponderais
Estequiometria @quimica.fisicoquimica.estequiometria: Mol e massa molar; Cálculo estequiométrico; Pureza; Rendimento; Reagente limitante
Gases @quimica.fisicoquimica.estequiometria: Variáveis de estado; Transformações; Equação geral
Soluções @quimica.fisicoquimica.solucoes: Solubilidade; Concentrações; Diluição; Titulação
Propriedades coligativas @quimica.fisicoquimica.coligativas: Pressão de vapor; Ebulioscopia; Crioscopia; Osmose
Termoquímica @quimica.fisicoquimica.termoquimica: Entalpia; Lei de Hess; Energia de ligação; Combustão
Cinética química @quimica.fisicoquimica.cinetica: Velocidade; Fatores; Catalisadores
Equilíbrio químico @quimica.fisicoquimica.equilibrio: Constante; Le Chatelier; pH e pOH; Hidrólise
Eletroquímica @quimica.fisicoquimica.eletroquimica: Nox; Pilhas; Eletrólise; Corrosão
Radioatividade @quimica.fisicoquimica.radioatividade: Emissões; Meia-vida; Fissão e fusão
Cadeias e funções orgânicas @quimica.organica.funcoes: Cadeias carbônicas; Hidrocarbonetos; Funções oxigenadas; Funções nitrogenadas
Isomeria @quimica.organica.isomeria: Plana; Geométrica; Óptica
Reações orgânicas @quimica.organica.reacoes: Adição; Substituição; Esterificação; Saponificação; Oxidação
Polímeros @quimica.organica.polimeros: Polímeros de adição; Polímeros de condensação; Plásticos e reciclagem
Química ambiental @quimica.ambiental.ambiental: Tratamento de água; Efeito estufa; Combustíveis; Lixo
# Física|natureza|#099268
Cinemática @fisica.mecanica.cinematica: Velocidade média; Movimento uniforme; Movimento variado; Gráficos; Lançamentos; Movimento circular
Leis de Newton @fisica.mecanica.dinamica: Inércia; Segunda lei; Ação e reação; Atrito; Plano inclinado
Trabalho e energia @fisica.mecanica.energia: Trabalho; Potência; Energia cinética; Energia potencial; Conservação
Impulso e quantidade de movimento @fisica.mecanica.impulso: Impulso; Conservação; Colisões
Gravitação @fisica.mecanica.gravitacao: Leis de Kepler; Gravitação universal; Órbitas
Estática @fisica.mecanica.dinamica: Equilíbrio; Torque; Alavancas
Hidrostática @fisica.mecanica.hidrostatica: Pressão; Pascal; Empuxo; Densidade
Calorimetria @fisica.termo.calorimetria: Temperatura; Propagação do calor; Calor sensível e latente; Trocas de calor
Dilatação térmica @fisica.termo.dilatacao: Linear; Superficial; Volumétrica
Termodinâmica @fisica.termo.termodinamica: Gases; Primeira lei; Segunda lei; Máquinas térmicas
Óptica geométrica @fisica.optica.geometrica,fisica.optica.luz: Reflexão; Refração; Espelhos; Lentes; Olho humano; Cores
Ondulatória @fisica.ondas.ondas: Características; Reflexão e refração; Interferência; Difração
Acústica @fisica.ondas.acustica: Som; Intensidade e altura; Ressonância; Efeito Doppler
Eletrostática @fisica.eletricidade.eletrostatica: Eletrização; Lei de Coulomb; Campo elétrico; Potencial
Eletrodinâmica @fisica.eletricidade.eletrodinamica: Corrente; Leis de Ohm; Potência e consumo; Circuitos; Geradores
Magnetismo @fisica.eletricidade.magnetismo: Ímãs; Campo magnético; Força magnética; Indução
Física moderna @fisica.moderna.moderna: Efeito fotoelétrico; Relatividade; Raios X
# Português|linguagens|#d9480f
Interpretação de texto @portugues.interpretacao.tese,portugues.interpretacao.inferencia: Tese e argumentos; Inferência; Informação explícita; Objetivo do texto
Intertextualidade @portugues.interpretacao.intertexto: Paródia; Paráfrase; Citação e alusão
Gêneros jornalísticos e publicitários @portugues.generos.jornalisticos,portugues.generos.publicidade: Notícia e reportagem; Artigo e editorial; Anúncio; Campanha
Charge, tirinha e quadrinhos @portugues.generos.quadrinhos: Humor e crítica; Texto verbal e não verbal
Gêneros digitais @portugues.generos.digitais: Redes sociais; Hipertexto; Tecnologia e linguagem
Variação linguística @portugues.variacao.regional,portugues.variacao.norma: Variação regional; Variação social; Norma-padrão; Preconceito linguístico
Funções da linguagem @portugues.funcoes.funcoes: Referencial; Emotiva; Conativa; Fática; Metalinguística; Poética
Figuras de linguagem @portugues.funcoes.funcoes: Metáfora e metonímia; Ironia; Hipérbole; Antítese e paradoxo
Classes de palavras e verbos @portugues.gramatica.classes,portugues.gramatica.verbos: Classes; Tempos e modos; Vozes verbais
Sintaxe @portugues.gramatica.sintaxe: Termos da oração; Coordenação e subordinação; Concordância; Regência e crase
Coesão e coerência @portugues.gramatica.coesao: Conectivos; Referenciação; Progressão
# Literatura|linguagens|#e8590c
Literatura colonial @literatura.colonial.quinhentismo,literatura.colonial.barroco,literatura.colonial.arcadismo: Quinhentismo; Barroco; Arcadismo
Romantismo @literatura.xix.romantismo: Poesia; Prosa; Autores
Realismo e Naturalismo @literatura.xix.realismo: Machado de Assis; Naturalismo; Características
Parnasianismo e Simbolismo @literatura.xix.parnasianismo: Parnasianismo; Simbolismo
Pré-modernismo @literatura.xx.premodernismo: Euclides da Cunha; Lima Barreto; Augusto dos Anjos
Modernismo @literatura.xx.modernismo,literatura.xx.geracao30,literatura.xx.geracao45: Semana de 1922; Geração de 30; Geração de 45
Literatura contemporânea @literatura.xx.contemporanea: Poesia; Prosa; Literatura afro-brasileira
Gêneros literários @literatura.generos.poesia,literatura.generos.prosa,literatura.generos.cronica: Lírico; Narrativo; Dramático
# Língua Estrangeira|linguagens|#f08c00
Compreensão de texto @ingles.leitura.compreensao,espanhol.leitura.compreensao: Ideia principal; Informação específica; Objetivo
Vocabulário e gêneros @ingles.leitura.vocabulario,espanhol.leitura.vocabulario,ingles.leitura.generos,espanhol.leitura.generos: Vocabulário em contexto; Falsos cognatos; Tirinhas e canções
# Artes|linguagens|#f76707
Vanguardas e arte moderna @artes.visuais.vanguardas: Cubismo; Surrealismo; Expressionismo; Futurismo
Arte brasileira e patrimônio @artes.visuais.brasileira,artes.visuais.patrimonio: Modernismo; Arte indígena e afro-brasileira; Patrimônio
Arte contemporânea, música e cena @artes.visuais.contemporanea,artes.musica.musica,artes.cenicas.teatro: Arte urbana; Música; Teatro, dança e cinema
# Educação Física|linguagens|#fd7e14
Práticas corporais @educacaoFisica.praticas.esportes,educacaoFisica.praticas.lutas,educacaoFisica.praticas.jogos: Esportes; Lutas e danças; Jogos
Corpo e saúde @educacaoFisica.saude.saude,educacaoFisica.saude.corpo: Atividade física; Padrões de beleza; Doping
# História|humanas|#9c36b5
Antiguidade @historia.antiguidade.grecia,historia.antiguidade.roma,historia.antiguidade.oriente: Egito e Mesopotâmia; Grécia; Roma
Idade Média @historia.medieval.feudalismo,historia.medieval.igreja,historia.medieval.islam,historia.medieval.baixa: Feudalismo; Igreja; Islã e Bizâncio; Crise medieval
Expansão marítima e Renascimento @historia.moderna.navegacoes,historia.moderna.renascimento: Grandes navegações; Renascimento; Humanismo
Reformas e absolutismo @historia.moderna.reformas,historia.moderna.absolutismo: Reformas religiosas; Absolutismo; Mercantilismo
Iluminismo e Revolução Francesa @historia.moderna.iluminismo,historia.contemporanea.revfrancesa: Iluminismo; Revolução Francesa; Era Napoleônica
Revolução Industrial e imperialismo @historia.contemporanea.revindustrial,historia.contemporanea.imperialismo: Revolução Industrial; Movimento operário; Imperialismo
Guerras mundiais e totalitarismo @historia.contemporanea.primeiraguerra,historia.contemporanea.segundaguerra,historia.contemporanea.totalitarismos: Primeira Guerra; Revolução Russa; Crise de 1929; Fascismo e nazismo; Segunda Guerra
Guerra Fria @historia.contemporanea.guerrafria: Blocos; Conflitos; Descolonização; Fim da URSS
América @historia.america.precolombianos,historia.america.colonizacao,historia.america.independencias,historia.america.latina: Povos pré-colombianos; Colonização; Independências; Ditaduras
Brasil: povos indígenas e colonização @historia.colonia.indigenas,historia.colonia.economia: Povos indígenas; Capitanias; Açúcar; Mineração
Escravidão e resistência @historia.colonia.escravidao,historia.colonia.revoltas: Tráfico; Quilombos; Revoltas coloniais
Independência e Primeiro Reinado @historia.imperio.independencia,historia.imperio.regencia: Independência; Primeiro Reinado; Regência
Segundo Reinado e abolição @historia.imperio.segundoreinado,historia.imperio.abolicao: Café; Guerra do Paraguai; Abolição; Queda do Império
República Velha @historia.republica.velha: Oligarquias; Coronelismo; Revoltas; Tenentismo
Era Vargas @historia.republica.vargas: Revolução de 1930; Estado Novo; Leis trabalhistas
República democrática @historia.republica.democratica: JK; Jânio e Jango; Golpe de 1964
Ditadura Militar @historia.republica.ditadura: Atos institucionais; Milagre econômico; Resistência; Abertura
Nova República @historia.republica.novarepublica: Constituição de 1988; Planos econômicos; Brasil recente
# Geografia|humanas|#ae3ec9
Cartografia @geografia.cartografia.escala,geografia.cartografia.projecoes,geografia.cartografia.geotecnologias: Escala; Coordenadas e fusos; Projeções; Geotecnologias
Relevo e solos @geografia.fisica.relevo,geografia.fisica.solos: Estrutura da Terra; Agentes do relevo; Solos; Erosão
Clima @geografia.fisica.clima: Fatores e elementos; Massas de ar; Climas do Brasil; Fenômenos climáticos
Hidrografia @geografia.fisica.hidrografia: Bacias; Aquíferos; Uso da água
Biomas @geografia.fisica.biomas: Amazônia; Cerrado; Caatinga; Mata Atlântica; Pampa e Pantanal
Questões ambientais @geografia.ambiente.problemas,geografia.ambiente.clima,geografia.ambiente.conservacao: Desmatamento; Mudanças climáticas; Conferências; Sustentabilidade
População @geografia.humana.populacao: Crescimento; Pirâmide etária; Transição demográfica; Indicadores
Migrações @geografia.humana.migracoes: Migrações internas; Refugiados; Xenofobia
Urbanização @geografia.humana.urbanizacao: Rede urbana; Segregação; Problemas urbanos; Mobilidade
Espaço agrário @geografia.agrario.agro,geografia.agrario.questao: Agronegócio; Agricultura familiar; Questão agrária
Indústria @geografia.economia.industria: Revoluções industriais; Modelos produtivos; Indústria no Brasil
Energia e transportes @geografia.economia.energia,geografia.economia.transportes: Fontes; Matriz energética; Transportes
Globalização @geografia.economia.globalizacao: Fluxos; Blocos econômicos; Divisão do trabalho
Geopolítica @geografia.geopolitica.conflitos,geografia.geopolitica.ordem: Ordem mundial; Conflitos; Organizações internacionais
Brasil regional @geografia.regional.regioes: Regiões do IBGE; Complexos regionais; Desigualdades
# Filosofia|humanas|#862e9c
Filosofia antiga @filosofia.antiga.presocraticos,filosofia.antiga.platao,filosofia.antiga.aristoteles,filosofia.antiga.helenistica: Pré-socráticos; Sócrates e Platão; Aristóteles; Helenismo
Filosofia medieval @filosofia.medieval.medieval: Agostinho; Tomás de Aquino
Racionalismo e empirismo @filosofia.moderna.racionalismo: Descartes; Bacon e Locke; Hume
Política moderna @filosofia.moderna.contratualistas,filosofia.moderna.maquiavel: Maquiavel; Hobbes; Locke; Rousseau
Kant e Iluminismo @filosofia.moderna.kant: Esclarecimento; Ética do dever; Conhecimento
Filosofia contemporânea @filosofia.contemporanea.marx,filosofia.contemporanea.nietzsche,filosofia.contemporanea.existencialismo,filosofia.contemporanea.frankfurt,filosofia.contemporanea.poder: Marx; Nietzsche; Existencialismo; Escola de Frankfurt; Foucault e Arendt
Ética e política @filosofia.temas.etica,filosofia.temas.politica: Ética; Cidadania; Justiça
# Sociologia|humanas|#be4bdb
Clássicos da sociologia @sociologia.classicos.durkheim,sociologia.classicos.weber,sociologia.classicos.marx: Durkheim; Weber; Marx
Trabalho e sociedade @sociologia.trabalho.trabalho: Modelos de produção; Precarização; Novas formas de trabalho
Cultura e indústria cultural @sociologia.cultura.cultura,sociologia.cultura.consumo: Diversidade; Etnocentrismo; Consumo
Desigualdades @sociologia.desigualdade.racial,sociologia.desigualdade.genero,sociologia.desigualdade.social: Classe; Raça; Gênero
Cidadania e movimentos sociais @sociologia.politica.cidadania,sociologia.politica.movimentos: Direitos; Democracia; Movimentos
Mídia e violência @sociologia.politica.midia,sociologia.politica.violencia: Redes sociais; Desinformação; Violência
`;
    root.KingChecklistText = text;
    if (typeof module !== 'undefined' && module.exports) module.exports = text;
})(typeof globalThis !== 'undefined' ? globalThis : this);
