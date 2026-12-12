/**
 * Glossário SEO Programático de Neurodivergência (/hyperfokus/glossario e /hyperfokus/glossario/:slug).
 * 32 termos de alta busca no Brasil com Schema DefinedTerm + FAQPage + malha de links internos.
 */
const { escapeHtml } = require('../../utils/htmlEscape');
const { renderAchadinhosContextuais } = require('../../achadinhos/contextual');

const SITE_URL = (process.env.PUBLIC_BASE_URL || 'https://pyxie.com.br').replace(/\/+$/, '');

// Malha de links de cada verbete (plano de SEO, Fase 3): 2 termos irmãos + 1 artigo-âncora do
// Hyperfokus + 1 ferramenta. O artigo só aparece se estiver publicado (sem link quebrado).
const ANCHOR_ARTICLES = {
  executive: { slug: 'funcionamento-e-mecanica-do-cortex-pre-frontal-c-p-f', label: '🧠 Artigo: como funciona o córtex pré-frontal' },
  dopamine: { slug: 'brain-rot-ou-tdah-adolescentes-videos-curtos', label: '📱 Artigo: brain rot ou TDAH?' },
  masking: { slug: 'adaptacao-camuflagem-autismo-adulto-diagnostico-tardio', label: '🧩 Artigo: adaptação ou camuflagem no autismo adulto' },
  burnout: { slug: 'burnout-autista-vs-estresse-trabalho-ferias-nao-curam', label: '🔥 Artigo: burnout autista não é estresse comum' },
  social: { slug: 'amizades-discord-vs-solidao-escola-comunidade-segura', label: '💬 Artigo: amizades, solidão e comunidade segura' },
  rights: { slug: 'guia-ciptea-laudo-tea-tdah', label: '📖 Guia: CIPTEA e laudo TEA/TDAH' },
};

const TOOLS = {
  crisis: { href: '/hyperfokus/ferramentas/cartao-crise', label: '🪪 Ferramenta: Cartão de Crise PNG' },
  focus: { href: '/hyperfokus/ferramentas/foco-tdah', label: '🎧 Ferramenta: Timer Foco TDAH' },
  battery: { href: '/hyperfokus/ferramentas/bateria-social', label: '🔋 Ferramenta: Termômetro de Bateria Social' },
};

const TERM_MESH = {
  'masking-camuflagem': ['masking', 'battery'],
  'burnout-autista': ['burnout', 'battery'],
  'body-doubling': ['executive', 'focus'],
  'disfuncao-executiva': ['executive', 'focus'],
  stimming: ['masking', 'crisis'],
  shutdown: ['burnout', 'crisis'],
  meltdown: ['burnout', 'crisis'],
  'rsd-disforia-sensivel-rejeicao': ['social', 'battery'],
  hiperfoco: ['executive', 'focus'],
  ecolalia: ['masking', 'crisis'],
  'paralisia-tdah': ['executive', 'focus'],
  'dupla-excepcionalidade': ['masking', 'focus'],
  'sobrecarga-sensorial': ['burnout', 'crisis'],
  'bateria-social': ['social', 'battery'],
  audhd: ['executive', 'focus'],
  'alexithymia-alexitimia': ['masking', 'crisis'],
  'cegueira-temporal': ['executive', 'focus'],
  'inercia-autista': ['executive', 'focus'],
  'mutismo-situacional': ['burnout', 'crisis'],
  ciptea: ['rights', 'crisis'],
  'laudo-permanente-autismo': ['rights', 'crisis'],
  'hipersensibilidade-auditiva': ['burnout', 'crisis'],
  hipossensibilidade: ['burnout', 'crisis'],
  'planejamento-visual': ['executive', 'focus'],
  'rotina-flexivel': ['executive', 'focus'],
  infodumping: ['social', 'battery'],
  'fading-social': ['social', 'battery'],
  'fadiga-decisoria': ['executive', 'focus'],
  'procrastinacao-tdah': ['dopamine', 'focus'],
  'dopamina-tdah': ['dopamine', 'focus'],
  'camuflagem-feminina': ['masking', 'battery'],
  'diagnostico-tardio': ['masking', 'crisis'],
};

function isPublishedArticle(slug) {
  try {
    const article = require('./articleStore').getArticleBySlug(slug);
    return Boolean(article && article.status === 'PUBLISHED');
  } catch (_) {
    return false;
  }
}

/** Links da malha de um verbete: { siblings, article, tool }. */
function getTermMesh(item) {
  const [articleKey, toolKey] = TERM_MESH[item.slug] || ['executive', 'focus'];
  const siblings = (item.related || []).map((s) => TERMS_BY_SLUG.get(s)).filter(Boolean).slice(0, 2);
  const anchor = ANCHOR_ARTICLES[articleKey];
  const article = anchor && (articleKey === 'rights' || isPublishedArticle(anchor.slug))
    ? { href: `/hyperfokus/${anchor.slug}`, label: anchor.label }
    : null;
  return { siblings, article, tool: TOOLS[toolKey] };
}

const GLOSSARY_TERMS = [
  {
    slug: 'masking-camuflagem',
    term: 'Masking (Camuflagem Social)',
    category: 'Autismo & TDAH',
    short: 'Esforço consciente ou automático de esconder traços neurodivergentes para parecer "típico" em ambientes sociais.',
    detail: 'No masking, a pessoa ensaia expressões faciais, força contato visual, suprime stims e decora roteiros de conversa. Embora ajude a evitar julgamentos imediatos, o custo energético acumulado costuma levar a exaustão severa, ansiedade e burnout autista.',
    example: 'Passar o expediente inteiro sorrindo e conversando normalmente, mas chegar em casa sem conseguir falar nem preparar comida.',
    faqQ: 'Masking acontece apenas em pessoas autistas?',
    faqA: 'Não. Embora seja muito estudado no autismo (TEA), pessoas com TDAH e dupla excepcionalidade também camuflam dificuldades executivas, impulsividade ou sobrecarga.',
    related: ['burnout-autista', 'bateria-social', 'diagnostico-tardio'],
  },
  {
    slug: 'burnout-autista',
    term: 'Burnout Autista',
    category: 'Saúde Mental',
    short: 'Estado prolongado de exaustão física, mental e sensorial causado por anos de mascaramento e falta de acomodações.',
    detail: 'Diferente do estresse comum do trabalho, o burnout autista envolve perda temporária de habilidades (como falar sob pressão ou organizar tarefas simples) e queda brusca na tolerância a estímulos sensoriais. Raramente se resolve apenas com férias curtas.',
    example: 'Depois de meses de metas intensas e socialização forçada, tarefas básicas como responder mensagens ou ir ao mercado passam a parecer impossíveis.',
    faqQ: 'Qual a diferença entre burnout autista e depressão?',
    faqA: 'Na depressão há perda generalizada de prazer (anedonia). No burnout autista, a pessoa muitas vezes ainda ama seus hiperfocos, mas não tem energia neurológica nem sensorial para funcionar.',
    related: ['masking-camuflagem', 'shutdown', 'sobrecarga-sensorial'],
  },
  {
    slug: 'body-doubling',
    term: 'Body Doubling (Dublê de Corpo)',
    category: 'Produtividade TDAH',
    short: 'Estratégia em que a presença silenciosa de outra pessoa (presencial ou em call) ajuda o cérebro a iniciar e manter uma tarefa.',
    detail: 'O body doubling reduz a fricção da disfunção executiva criando uma âncora externa gentil de atenção. Não envolve cobrança nem supervisão: basta saber que outra pessoa também está focada ao mesmo tempo.',
    example: 'Entrar em uma call muda no Discord com amigos para estudar, arrumar o quarto ou responder e-mails por 25 minutos.',
    faqQ: 'Body doubling funciona online?',
    faqA: 'Sim. Calls mudas no Discord, salas de estudo com câmera fechada ou timers compartilhados oferecem o mesmo efeito de âncora sem sobrecarga social.',
    related: ['disfuncao-executiva', 'paralisia-tdah', 'procrastinacao-tdah'],
  },
  {
    slug: 'disfuncao-executiva',
    term: 'Disfunção Executiva',
    category: 'Neurociência',
    short: 'Dificuldade do córtex pré-frontal em iniciar, priorizar, sequenciar e concluir tarefas — mesmo quando você quer fazê-las.',
    detail: 'Funções executivas funcionam como o "maestro" do cérebro. Na disfunção executiva, o bloqueio não é falta de caráter ou preguiça: há uma desconexão real entre intenção, memória de trabalho e ativação motora.',
    example: 'Ficar olhando para a pia cheia por 2 horas querendo lavar a louça, sofrendo por dentro, mas sem conseguir dar o primeiro passo.',
    faqQ: 'Disfunção executiva é preguiça?',
    faqA: 'Não. Na preguiça a pessoa escolhe descansar e se sente bem; na disfunção executiva a pessoa quer agir, sente culpa e fica mentalmente exausta sem sair do lugar.',
    related: ['paralisia-tdah', 'body-doubling', 'fadiga-decisoria'],
  },
  {
    slug: 'stimming',
    term: 'Stimming (Autoestimulação)',
    category: 'Regulação Sensorial',
    short: 'Movimentos, sons ou estímulos repetitivos que ajudam o sistema nervoso a regular emoções, foco e sobrecarga.',
    detail: 'Balançar o corpo, mexer as mãos, girar canetas, ouvir a mesma música em loop ou apertar objetos sensoriais são formas saudáveis de autorregulação. Suprimir stims inofensivos aumenta o estresse interno.',
    example: 'Balançar a perna durante uma aula ou apertar um fidget discreto no bolso para conseguir prestar atenção.',
    faqQ: 'Devo tentar parar de fazer stimming?',
    faqA: 'Apenas se o movimento causar dano físico (nesse caso, substitui-se por um stim seguro). Stims inofensivos protegem sua saúde mental.',
    related: ['sobrecarga-sensorial', 'masking-camuflagem', 'hipersensibilidade-auditiva'],
  },
  {
    slug: 'shutdown',
    term: 'Shutdown Autista',
    category: 'Regulação Sensorial',
    short: 'Desligamento temporário para dentro causado por sobrecarga extrema: queda de fala, olhar fixo e lentidão motora.',
    detail: 'Enquanto o meltdown é uma descarga para fora, o shutdown é o mecanismo de proteção silencioso do cérebro. A pessoa pode ficar imóvel, sem conseguir responder perguntas ou processar instruções complexas até o sistema nervoso baixar o alerta.',
    example: 'Após um shopping lotado e barulhento, sentar em um canto sem conseguir falar por 40 minutos.',
    faqQ: 'Como ajudar alguém em shutdown?',
    faqA: 'Reduza luzes e barulho, pare de fazer perguntas, evite toque sem aviso e ofereça um espaço silencioso e água sem pressionar por resposta.',
    related: ['meltdown', 'sobrecarga-sensorial', 'mutismo-situacional'],
  },
  {
    slug: 'meltdown',
    term: 'Meltdown (Crise de Sobrecarga)',
    category: 'Regulação Sensorial',
    short: 'Perda temporária de controle comportamental causada por acúmulo extremo de estímulos sensoriais, emocionais ou cognitivos.',
    detail: 'Um meltdown não é birra nem manipulação: é uma resposta involuntária de sobrecarga do sistema nervoso. Pode se manifestar como choro intenso, gritos, agitação motora ou necessidade urgente de sair do ambiente.',
    example: 'Depois de um dia com ruído contínuo, mudança inesperada de rotina e cobrança simultânea, entrar em choro incontrolável.',
    faqQ: 'O que NÃO fazer durante um meltdown?',
    faqA: 'Não dê sermão, não bloqueie a saída da pessoa, não aumente o volume da voz e não tente argumentar logicamente no pico da crise.',
    related: ['shutdown', 'sobrecarga-sensorial', 'stimming'],
  },
  {
    slug: 'rsd-disforia-sensivel-rejeicao',
    term: 'RSD (Disforia Sensível à Rejeição)',
    category: 'Emoções & TDAH',
    short: 'Dor emocional intensa e imediata desencadeada por rejeição real ou percebida, críticas ou sensação de ter decepcionado alguém.',
    detail: 'Muito relatada por pessoas com TDAH e autismo, a RSD faz um comentário neutro ou uma demora na resposta parecer uma catástrofe relacional, ativando resposta de luta, fuga ou paralisia.',
    example: 'Receber um "ok." seco no WhatsApp e passar horas convencido(a) de que a outra pessoa está com raiva de você.',
    faqQ: 'RSD é um diagnóstico separado?',
    faqA: 'Não é um diagnóstico formal isolado no DSM-5, mas é um padrão clínico amplamente reconhecido ligado à desregulação emocional no TDAH.',
    related: ['bateria-social', 'audhd', 'masking-camuflagem'],
  },
  {
    slug: 'hiperfoco',
    term: 'Hiperfoco',
    category: 'Autismo & TDAH',
    short: 'Estado de absorção profunda e prolongada em um tema ou atividade, com perda da noção de tempo e alto prazer cognitivo.',
    detail: 'O hiperfoco é uma das maiores potências neurodivergentes quando bem acolhido: permite aprender habilidades complexas rápido e regular emoções. O cuidado é lembrar de comer, beber água e dormir.',
    example: 'Começar a pesquisar sobre um anime, jogo ou período histórico às 21h e perceber que já são 3h da manhã.',
    faqQ: 'Hiperfoco é a mesma coisa que interesse restrito?',
    faqA: 'São próximos, mas hiperfoco costuma descrever o estado intenso de concentração (comum no TDAH e TEA), enquanto interesse especial/intenso no autismo costuma durar meses ou anos.',
    related: ['infodumping', 'cegueira-temporal', 'dopamina-tdah'],
  },
  {
    slug: 'ecolalia',
    term: 'Ecolalia',
    category: 'Comunicação',
    short: 'Repetição imediata ou tardia de palavras, frases, memes ou trechos de vídeos como forma de comunicação e autorregulação.',
    detail: 'Longe de ser "fala sem sentido", a ecolalia muitas vezes carrega significado emocional, ajuda a processar linguagem ou funciona como um stim vocal reconfortante.',
    example: 'Repetir um áudio viral ou bordão de série sempre que está feliz ou nervoso(a).',
    faqQ: 'Adultos também têm ecolalia?',
    faqA: 'Sim, tanto falada quanto mental (ecolalia interna, quando uma frase ou trecho de música fica repetindo na cabeça).',
    related: ['stimming', 'mutismo-situacional', 'hiperfoco'],
  },
  {
    slug: 'paralisia-tdah',
    term: 'Paralisia TDAH',
    category: 'Produtividade TDAH',
    short: 'Travamento mental diante de muitas opções, etapas pouco claras ou pressão emocional, impedindo o início da ação.',
    detail: 'Acontece quando o cérebro recebe mais demanda do que consegue ordenar na memória de trabalho. Quebrar a tarefa em um micro-passo de 2 minutos é a forma mais eficaz de destravar.',
    example: 'Ficar no sofá rolando o celular enquanto pensa sem parar na tarefa importante que precisa entregar hoje.',
    faqQ: 'Como sair da paralisia TDAH rapidamente?',
    faqA: 'Reduza para uma ação minúscula (ex.: só abrir o documento), use um timer curto de 5–15 min e remova escolhas extras.',
    related: ['disfuncao-executiva', 'body-doubling', 'fadiga-decisoria'],
  },
  {
    slug: 'dupla-excepcionalidade',
    term: 'Dupla Excepcionalidade (2e)',
    category: 'Perfil Cognitivo',
    short: 'Coexistência de Altas Habilidades/Superdotação (AH/SD) com uma neurodivergência como TEA, TDAH ou dislexia.',
    detail: 'Pessoas 2e frequentemente recebem diagnóstico tardio porque a alta capacidade intelectual compensa e mascara as dificuldades executivas ou sensoriais até a vida adulta.',
    example: 'Tirar notas altas sem estudar na escola, mas travar completamente ao organizar prazos na faculdade ou no trabalho.',
    faqQ: 'Por que a dupla excepcionalidade demora para ser identificada?',
    faqA: 'Porque escolas e profissionais muitas vezes olham apenas o rendimento acadêmico e ignoram o esforço invisível e o desgaste emocional.',
    related: ['diagnostico-tardio', 'masking-camuflagem', 'audhd'],
  },
  {
    slug: 'sobrecarga-sensorial',
    term: 'Sobrecarga Sensorial',
    category: 'Regulação Sensorial',
    short: 'Quando sons, luzes, cheiros, texturas ou movimento excedem a capacidade do cérebro de filtrar estímulos ao mesmo tempo.',
    detail: 'Sem o filtro sensorial automático funcionando em equilíbrio, um ambiente comum (como uma sala de aula ou supermercado) pode gerar dor física, confusão mental e gatilho para shutdown ou meltdown.',
    example: 'Sentir tontura e irritação aguda sob luz fluorescente forte com várias pessoas conversando ao mesmo tempo.',
    faqQ: 'O que ajuda a aliviar sobrecarga sensorial fora de casa?',
    faqA: 'Abafadores de ruído ou fones com cancelamento ativo, óculos com filtro, pausas em banheiro/local quieto e um cartão de crise salvo no celular.',
    related: ['shutdown', 'meltdown', 'hipersensibilidade-auditiva'],
  },
  {
    slug: 'bateria-social',
    term: 'Bateria Social',
    category: 'Convivência',
    short: 'Reserva finita de energia mental disponível para interações sociais antes de precisar de silêncio e recolhimento.',
    detail: 'Para pessoas neurodivergentes, interagir exige processamento ativo de tom de voz, regras implícitas e estímulos do ambiente. Quando a bateria zera, surge o recolhimento involuntário — não falta de carinho.',
    example: 'Curtir muito um encontro com amigos no sábado e precisar do domingo inteiro sozinho(a) para se recuperar.',
    faqQ: 'Como avisar amigos que minha bateria social acabou?',
    faqA: 'Combinados prévios curtos (como "tô no modo economia hoje, respondo amanhã") evitam culpa e mal-entendidos.',
    related: ['fading-social', 'masking-camuflagem', 'burnout-autista'],
  },
  {
    slug: 'audhd',
    seoTitle: 'AuDHD (AuTDAH): O Que É Ter Autismo e TDAH Juntos',
    seoDescription: 'O que significa AuDHD (AuTDAH)? Entenda como autismo e TDAH coexistem, os conflitos entre rotina e novidade e estratégias práticas para o dia a dia.',
    term: 'AuDHD (Autismo + TDAH)',
    category: 'Autismo & TDAH',
    short: 'Termo comunitário para pessoas que têm autismo (TEA) e TDAH ao mesmo tempo, vivendo necessidades opostas no mesmo cérebro.',
    detail: 'O lado autista busca previsibilidade, rotina e calma sensorial; o lado TDAH busca novidade, dopamina e estímulo. Aprender a equilibrar "rotina flexível" é a chave para conviver bem com AuDHD.',
    example: 'Amar planejar um cronograma perfeito no Notion e abandonar o cronograma no terceiro dia por tédio.',
    faqQ: 'É comum ter autismo e TDAH juntos?',
    faqA: 'Sim. Estudos clínicos atuais mostram alta taxa de coocorrência entre TEA e TDAH, embora até 2013 o DSM-IV não permitisse o diagnóstico duplo.',
    related: ['disfuncao-executiva', 'rotina-flexivel', 'hiperfoco'],
  },
  {
    slug: 'alexithymia-alexitimia',
    term: 'Alexitimia',
    category: 'Emoções',
    short: 'Dificuldade em identificar, diferenciar e colocar em palavras as próprias emoções e sinais internos do corpo.',
    detail: 'Muito frequente no autismo, a alexitimia faz a pessoa perceber apenas "mal-estar físico" (dor de barriga, aperto no peito, cansaço) sem saber dizer na hora se está triste, com raiva ou ansiosa.',
    example: 'Só perceber que ficou magoado(a) com uma conversa dois dias depois, quando o corpo finalmente relaxa.',
    faqQ: 'Quem tem alexitimia não sente emoções?',
    faqA: 'Sente intensamente! A dificuldade não é sentir, e sim decodificar e nomear o sentimento em tempo real.',
    related: ['shutdown', 'bateria-social', 'diagnostico-tardio'],
  },
  {
    slug: 'cegueira-temporal',
    term: 'Cegueira Temporal (Time Blindness)',
    category: 'Produtividade TDAH',
    short: 'Dificuldade de perceber intuitivamente a passagem do tempo, estimar durações e sentir prazos futuros como reais.',
    detail: 'Para muitos cérebros TDAH, o tempo se divide apenas em "agora" e "não agora". Relógios analógicos visuais, alarmes de transição e timers gentis ajudam a externalizar o tempo.',
    example: 'Achar que vai levar 15 minutos para se arrumar e sair, quando na prática sempre leva 50 minutos.',
    faqQ: 'Qual a melhor ferramenta contra cegueira temporal?',
    faqA: 'Timers visuais (onde você vê o tempo diminuir) e alarmes de preparação 15 minutos antes de precisar sair.',
    related: ['hiperfoco', 'disfuncao-executiva', 'paralisia-tdah'],
  },
  {
    slug: 'inercia-autista',
    term: 'Inércia Autista',
    category: 'Autismo & TDAH',
    short: 'Dificuldade em mudar de estado: custa muito começar uma atividade nova e também custa muito parar o que já está fazendo.',
    detail: 'Como a primeira lei de Newton aplicada à atenção, a inércia autista torna transições bruscas (parar um jogo para tomar banho, sair de casa) desgastantes sem aviso prévio.',
    example: 'Ficar sentado(a) no carro estacionado por 20 minutos depois de chegar em casa antes de conseguir abrir a porta.',
    faqQ: 'Como suavizar a inércia nas transições?',
    faqA: 'Use avisos de transição ("daqui a 10 minutos vou trocar de tarefa") e pequenos rituais ponte, como colocar uma música específica.',
    related: ['disfuncao-executiva', 'rotina-flexivel', 'hiperfoco'],
  },
  {
    slug: 'mutismo-situacional',
    seoTitle: 'Mutismo Situacional no Autismo: O Que É e Como Agir',
    seoDescription: 'Entenda o mutismo situacional (seletivo) no autismo e na ansiedade: por que a fala trava sob sobrecarga e estratégias práticas de comunicação acessível.',
    term: 'Mutismo Situacional (Perda Temporária de Fala)',
    category: 'Comunicação',
    short: 'Incapacidade temporária de produzir fala verbal sob estresse, sobrecarga ou ansiedade, mesmo sabendo falar normalmente em outros momentos.',
    detail: 'Comum durante shutdowns e picos sensoriais. Ter alternativas como digitar no celular, usar cartões de crise ou comunicação alternativa (CAA) devolve autonomia imediata.',
    example: 'Querer pedir licença ou explicar o que sente em uma consulta, mas a voz simplesmente não sair.',
    faqQ: 'Comunicação por texto ajuda no mutismo situacional?',
    faqA: 'Sim! Muitas pessoas conseguem digitar ou apontar frases prontas no celular mesmo quando a fala oral trava.',
    related: ['shutdown', 'sobrecarga-sensorial', 'ecolalia'],
  },
  {
    slug: 'ciptea',
    term: 'CIPTEA (Carteira de Identificação do Autista)',
    category: 'Direitos no Brasil',
    short: 'Documento oficial gratuito (Lei Romeo Mion — 13.977/2020) que garante identificação rápida e atendimento prioritário a pessoas autistas no Brasil.',
    detail: 'A CIPTEA facilita o acesso a filas prioritárias, estacionamento (conforme regras locais) e atendimento humanizado em serviços públicos e privados sem precisar exibir laudo completo a cada situação.',
    example: 'Apresentar a CIPTEA digital ou física em aeroportos, bancos, clínicas ou eventos culturais.',
    faqQ: 'A CIPTEA custa alguma coisa?',
    faqA: 'Não, a emissão é gratuita pelos portais estaduais ou municipais de saúde/assistência social mediante laudo médico com CID.',
    related: ['laudo-permanente-autismo', 'diagnostico-tardio', 'sobrecarga-sensorial'],
    seoTitle: 'CIPTEA: Como Tirar a Carteira do Autista (Passo a Passo)',
    seoDescription: 'Como tirar a CIPTEA, a carteira gratuita da pessoa autista: documentos, laudo válido (sem prazo de validade) e onde pedir no seu estado ou município.',
    steps: {
      title: '🪪 Como tirar a CIPTEA: passo a passo',
      intro: 'A emissão é gratuita e feita pelo órgão do seu estado ou município que cuida dos direitos da pessoa com deficiência. Os detalhes mudam de lugar para lugar, mas o caminho costuma ser este:',
      items: [
        { h: '1. Separe o laudo válido', p: 'Laudo ou relatório médico com o diagnóstico de TEA e o código CID (F84 na CID-10 ou 6A02 na CID-11), com nome completo, assinatura e CRM do médico. Pela Lei 14.624/2023, o laudo de TEA não tem prazo de validade: ninguém pode exigir um laudo "recente".' },
        { h: '2. Junte os documentos pessoais', p: 'Documento com foto (RG ou CNH) e CPF da pessoa autista, ou certidão de nascimento no caso de criança; comprovante de residência; e, em muitos estados, uma foto 3x4 ou digital. Se a pessoa for menor de idade ou tiver responsável legal, leve também os documentos do responsável.' },
        { h: '3. Encontre onde pedir', p: 'Procure o portal ou a secretaria estadual ou municipal da pessoa com deficiência (às vezes ligada à assistência social ou à saúde). Muitos estados aceitam o pedido online; nos outros, o atendimento é presencial. A lista com os portais dos 27 estados está na Cringelândia.' },
        { h: '4. Faça o pedido e acompanhe', p: 'Preencha o requerimento, envie os arquivos legíveis e guarde o número do protocolo. A carteira vale por 5 anos, sai de graça e pode ser digital ou impressa, conforme o órgão emissor.' },
      ],
      note: 'Quem tem só TDAH não emite a CIPTEA (ela é específica do TEA). Se o órgão pedir laudo atualizado ou cobrar taxa, vale citar a Lei 13.977/2020 e a Lei 14.624/2023.',
    },
  },
  {
    slug: 'laudo-permanente-autismo',
    term: 'Laudo Permanente de Autismo (Lei 14.624/2023)',
    category: 'Direitos no Brasil',
    short: 'No Brasil, o laudo médico que atesta o Transtorno do Espectro Autista (TEA) tem validade por prazo indeterminado.',
    detail: 'A legislação federal protege pessoas autistas contra a exigência abusiva de renovar laudos periodicamente para escolas, concursos, planos de saúde ou emissão da CIPTEA.',
    example: 'Usar o mesmo laudo com CID (F84.0 / 6A02) sem precisar pagar nova avaliação médica todo ano.',
    faqQ: 'Escolas ou faculdades podem exigir laudo atualizado todo ano para TEA?',
    faqA: 'Não. A Lei 13.146/2015 atualizada pela Lei 14.624/2023 estabelece validade indeterminada para o laudo de TEA.',
    related: ['ciptea', 'diagnostico-tardio', 'dupla-excepcionalidade'],
  },
  {
    slug: 'hipersensibilidade-auditiva',
    term: 'Hipersensibilidade Auditiva',
    category: 'Regulação Sensorial',
    short: 'Percepção amplificada de sons cotidianos (mastigação, zumbido elétrico, sirenes, conversas sobrepostas) que causam desconforto ou dor.',
    detail: 'O cérebro não reduz automaticamente ruídos de fundo, transformando ambientes barulhentos em fonte constante de fadiga. Abafadores passivos e fones ANC são acomodações simples de enorme impacto.',
    example: 'Escutar o zumbido da geladeira ou das lâmpadas enquanto ninguém mais na sala percebe.',
    faqQ: 'Usar abafador de ruído piora a sensibilidade?',
    faqA: 'Usado de forma equilibrada em ambientes ruidosos, ele previne sobrecarga e preserva sua energia para o resto do dia.',
    related: ['sobrecarga-sensorial', 'hipossensibilidade', 'stimming'],
    seoTitle: 'Ouvido Sensível a Barulho? Hiperacusia no Autismo e TDAH',
    seoDescription: 'Ouvido sensível a barulhos? Entenda a hiperacusia no autismo e no TDAH: o que causa, sintomas mais comuns e o que alivia na hora, sem enrolação.',
    directQ: 'O que causa ouvido sensível a barulhos no autismo e TDAH?',
    directA: 'No autismo e no TDAH, o ouvido fica sensível a barulhos porque o cérebro filtra menos os sons de fundo: o sistema nervoso trata ruídos comuns, como mastigação, sirenes e conversas sobrepostas, como alerta. O resultado é desconforto, irritação ou até dor, que piora com cansaço, estresse e ambientes cheios.',
    symptoms: [
      'Ouvir sons que quase ninguém nota, como geladeira, lâmpada ou ar-condicionado.',
      'Dor, pressão ou zumbido depois de festa, escola, shopping ou transporte cheio.',
      'Reação forte a sons repetitivos, como mastigação, caneta clicando ou talheres.',
      'Dificuldade de entender o que alguém fala quando há ruído de fundo.',
      'Cansaço extremo, irritação ou vontade urgente de sair ou tapar os ouvidos.',
    ],
    relief: [
      { t: 'Saia da fonte do som', d: 'Vá para um canto mais quieto por alguns minutos. Banheiro, corredor ou carro já ajudam.' },
      { t: 'Abafe o ruído', d: 'Abafador, protetor auricular ou fone com cancelamento de ruído cortam o excesso na hora.' },
      { t: 'Troque caos por som constante', d: 'Um ruído marrom baixinho cobre conversas e barulhos soltos.', href: '/hyperfokus/ferramentas/foco-tdah', cta: 'Ruído marrom grátis' },
      { t: 'Avise sem precisar falar', d: 'Mostre um cartão na tela do celular explicando o que está acontecendo.', href: '/hyperfokus/ferramentas/cartao-crise', cta: 'Criar Cartão de Crise' },
      { t: 'Faça pausas antes do limite', d: 'Planeje intervalos curtos em lugares barulhentos, antes de a bateria zerar.' },
    ],
    careNote: 'Se houver dor persistente, zumbido que não passa ou perda de audição, procure um otorrinolaringologista ou fonoaudiólogo para avaliar o ouvido.',
  },
  {
    slug: 'hipossensibilidade',
    term: 'Hipossensibilidade Sensorial',
    category: 'Regulação Sensorial',
    short: 'Necessidade de estímulos mais intensos para registrar sensações como pressão corporal, temperatura, fome ou dor.',
    detail: 'O perfil sensorial pode misturar hiper e hipossensibilidade em sentidos diferentes: alguém pode ter ouvido hipersensível, mas buscar cobertores pesados (pressão profunda) ou esquecer de comer por não notar sinais sutis de fome.',
    example: 'Só perceber que está com muita fome quando já sente tontura, ou amar cobertores pesados para dormir.',
    faqQ: 'A mesma pessoa pode ter hiper e hipossensibilidade?',
    faqA: 'Sim, é o mais comum. Cada sentido (audição, visão, tato, interocepção) pode responder de forma diferente.',
    related: ['sobrecarga-sensorial', 'hipersensibilidade-auditiva', 'stimming'],
  },
  {
    slug: 'planejamento-visual',
    term: 'Planejamento Visual',
    category: 'Produtividade TDAH',
    short: 'Organizar tarefas, prazos e rotinas de forma visível fora da cabeça (quadros, cores, checklists curtos) para aliviar a memória de trabalho.',
    detail: 'O que sai do campo de visão frequentemente "deixa de existir" no TDAH. Ferramentas visuais simples com no máximo 3 prioridades diárias superam agendas lotadas.',
    example: 'Deixar um post-it grande com 3 micro-passos na frente do monitor em vez de uma lista escondida de 40 itens.',
    faqQ: 'Por que listas enormes travam o TDAH?',
    faqA: 'Porque ativam fadiga decisória e paralisia. Limitar a 3 passos curtos devolve clareza imediata.',
    related: ['disfuncao-executiva', 'cegueira-temporal', 'rotina-flexivel'],
  },
  {
    slug: 'rotina-flexivel',
    term: 'Rotina Flexível (Âncoras do Dia)',
    category: 'Convivência',
    short: 'Estrutura baseada em poucos blocos âncora em vez de horários rígidos minuto a minuto — ideal para AuDHD e TDAH.',
    detail: 'Rotinas inflexíveis geram frustração no primeiro imprevisto; ausência total de estrutura gera ansiedade. Blocos âncora (manhã, bloco de foco, descanso) unem previsibilidade com liberdade.',
    example: 'Definir "um bloco de 15 min de estudo depois do café" em vez de "estudar das 09:00 às 11:30 todos os dias".',
    faqQ: 'Rotina flexível funciona para quem é autista?',
    faqA: 'Especialmente para quem tem AuDHD ou dias com variação de energia sensorial, pois mantém a previsibilidade sem punição.',
    related: ['audhd', 'inercia-autista', 'planejamento-visual'],
  },
  {
    slug: 'infodumping',
    term: 'Infodumping',
    category: 'Comunicação',
    short: 'Compartilhar com entusiasmo uma enxurrada de detalhes e curiosidades sobre um hiperfoco — uma forma genuína de afeto neurodivergente.',
    detail: 'Muitas pessoas neurodivergentes demonstram confiança e carinho falando apaixonadamente sobre o que amam. Em espaços seguros como o fórum Hyperfokus, o infodumping vira artigo e troca real.',
    example: 'Mandar 12 mensagens seguidas explicando toda a lore de um jogo ou a ciência por trás de um tema.',
    faqQ: 'Infodumping é falta de educação?',
    faqA: 'Não, é um estilo comunicativo entusiasmado. Combinar momentos ou canais dedicados para isso torna a troca ainda melhor.',
    related: ['hiperfoco', 'ecolalia', 'bateria-social'],
  },
  {
    slug: 'fading-social',
    term: 'Sumiço Involuntário (Ghosting por Exaustão)',
    category: 'Convivência',
    short: 'Demorar dias ou semanas para responder mensagens por sobrecarga ou paralisia, seguido de culpa que dificulta ainda mais voltar.',
    detail: 'Não é desinteresse pela amizade: a pessoa lê a mensagem, pensa em responder com cuidado, trava na demanda emocional e o tempo passa (cegueira temporal).',
    example: 'Amar um amigo de verdade, mas levar 2 semanas para responder um "oi, tudo bem?" por exaustão.',
    faqQ: 'Como retomar contato depois de sumir?',
    faqA: 'Uma mensagem curta e honesta ("minha bateria social zerou semana passada, mas lembrei de você!") quebra o ciclo de culpa.',
    related: ['bateria-social', 'cegueira-temporal', 'rsd-disforia-sensivel-rejeicao'],
  },
  {
    slug: 'fadiga-decisoria',
    term: 'Fadiga Decisória',
    category: 'Neurociência',
    short: 'Esgotamento mental causado por acumular dezenas de micro-escolhas ao longo do dia até travar até nas mais simples.',
    detail: 'Escolher o que comer, que roupa vestir ou qual mensagem responder consome energia executiva real. Criar padrões simples (cardápio base, roupas confortáveis) libera cérebro para o que importa.',
    example: 'Passar 40 minutos rodando um app de entrega sem conseguir escolher o jantar por cansaço extremo.',
    faqQ: 'Como reduzir a fadiga decisória no dia a dia?',
    faqA: 'Automatize pequenas escolhas (2 ou 3 opções fixas de café/jantar e roupas sensoriais confortáveis separadas).',
    related: ['disfuncao-executiva', 'paralisia-tdah', 'burnout-autista'],
  },
  {
    slug: 'procrastinacao-tdah',
    term: 'Procrastinação no TDAH',
    category: 'Produtividade TDAH',
    short: 'Adiamento crônico ligado à busca por urgência/dopamina e ao desconforto emocional da tarefa — não à falta de importância.',
    detail: 'O cérebro TDAH ativa com interesse, novidade, desafio ou urgência. Quando a tarefa é monótona ou abstrata, ele busca recompensas imediatas até a adrenalina do prazo final disparar.',
    example: 'Deixar um trabalho importante para a última madrugada e entregar tudo em 3 horas sob adrenalina.',
    faqQ: 'Como vencer a procrastinação sem depender de pânico de última hora?',
    faqA: 'Use timers curtos de 10–15 min, body doubling, música/ruído marrom e recompensa imediata após o primeiro micro-passo.',
    related: ['dopamina-tdah', 'paralisia-tdah', 'body-doubling'],
  },
  {
    slug: 'dopamina-tdah',
    term: 'Regulação de Dopamina no TDAH',
    category: 'Neurociência',
    short: 'Diferença na sinalização de recompensa que faz o cérebro TDAH exigir estímulos mais claros ou imediatos para sustentar motivação.',
    detail: 'Por isso vídeos curtos e notificações capturam atenção tão facilmente ("brain rot"), enquanto tarefas de recompensa distante parecem pesadas. A chave é criar recompensas curtas e saudáveis.',
    example: 'Conseguir jogar 5 horas seguidas com foco total, mas travar em 10 minutos de leitura burocrática.',
    faqQ: 'Detox radical de dopamina funciona?',
    faqA: 'Restrições extremas raramente duram. Funciona muito melhor reduzir gatilhos de scroll infinito e adicionar estímulos reguladores (como ruído marrom e pausas curtas).',
    related: ['procrastinacao-tdah', 'hiperfoco', 'disfuncao-executiva'],
  },
  {
    slug: 'camuflagem-feminina',
    term: 'Fenótipo Camuflado / Autismo em Mulheres',
    category: 'Autismo & TDAH',
    short: 'Apresentação frequentemente subdiagnosticada em mulheres e pessoas socializadas como femininas devido à forte pressão por adaptação social.',
    detail: 'Interesses intensos socialmente aceitos (livros, animais, celebridades, psicologia) e alto masking fizeram gerações inteiras receberem diagnósticos errados de ansiedade ou depressão antes de descobrir o TEA/TDAH.',
    example: 'Passar a adolescência copiando o jeito de falar das amigas para não ser excluída e descobrir o autismo aos 28 anos.',
    faqQ: 'Por que o autismo em mulheres costuma ser descoberto mais tarde?',
    faqA: 'Porque os critérios históricos foram baseados majoritariamente em meninos, ignorando sinais internalizados e camuflagem social.',
    related: ['masking-camuflagem', 'diagnostico-tardio', 'burnout-autista'],
  },
  {
    slug: 'diagnostico-tardio',
    term: 'Diagnóstico Tardio (TEA/TDAH em Adultos)',
    category: 'Saúde Mental',
    short: 'Identificação do autismo ou TDAH apenas na adolescência tardia ou vida adulta, trazendo alívio e necessidade de reconstruir limites.',
    detail: 'O diagnóstico tardio costuma despertar uma mistura de luto ("por que ninguém viu antes?") e enorme alívio ("eu não era quebrado(a), só tinha outro sistema operacional").',
    example: 'Descobrir o TEA ou TDAH após um burnout profissional ou ao pesquisar os sinais de um filho/amigo.',
    faqQ: 'Vale a pena buscar avaliação na vida adulta?',
    faqA: 'Sim. Mesmo sem obrigação de rótulo, o autoconhecimento clínico orienta acomodações reais, terapia adequada e direitos legais.',
    related: ['camuflagem-feminina', 'dupla-excepcionalidade', 'laudo-permanente-autismo'],
  },
];

const TERMS_BY_SLUG = new Map(GLOSSARY_TERMS.map((t) => [t.slug, t]));

function renderGlossaryLayout({ title, description, canonical, schemas, bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <script src="/js/consent.js"></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-T4CBHKWHH6"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-T4CBHKWHH6');</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="theme-color" content="#080410">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Pyxie Hyperfokus">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:image" content="${SITE_URL}/assets/pyxie/og_banner_hd.png">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/favicon.ico">
  ${schemas.map((s) => `<script type="application/ld+json">${JSON.stringify(s)}</script>`).join('\n  ')}
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    :root { --bg:#080410; --surface:#120924; --border:rgba(168,85,247,0.32); --pink:#E60067; --violet:#8B5CF6; --text:#f8fafc; --muted:#cbd5e1; }
    body { margin:0; background:radial-gradient(circle at 20% 0%, #1d0c38 0%, var(--bg) 55%); background-color:var(--bg); color:var(--text); font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif; line-height:1.65; }
    a { color:#f472b6; }
    .topbar { position:sticky; top:0; z-index:40; backdrop-filter:blur(12px); background:rgba(8,4,16,0.88); border-bottom:1px solid var(--border); padding:12px 16px; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
    .brand { font-weight:900; color:#fff; text-decoration:none; }
    .nav-links { display:flex; gap:10px; flex-wrap:wrap; font-size:0.88rem; }
    .nav-links a { color:var(--muted); text-decoration:none; padding:6px 12px; border-radius:999px; border:1px solid transparent; }
    .nav-links a:hover, .nav-links a.active { color:#fff; border-color:var(--border); background:rgba(139,92,246,0.16); }
    .wrap { max-width:960px; margin:0 auto; padding:26px 16px 64px; }
    .crumbs { font-size:0.86rem; color:#94a3b8; margin-bottom:12px; }
    .crumbs a { color:#cbd5e1; text-decoration:none; }
    h1 { font-size:clamp(1.65rem,4.5vw,2.4rem); line-height:1.15; margin:0 0 12px; font-weight:900; }
    .lead { color:var(--muted); font-size:1.06rem; margin:0 0 20px; max-width:68ch; }
    .card { background:var(--surface); border:1px solid var(--border); border-radius:18px; padding:20px; margin-bottom:16px; }
    .badge { display:inline-block; padding:4px 11px; border-radius:999px; font-size:0.76rem; font-weight:800; background:rgba(230,0,103,0.2); border:1px solid rgba(230,0,103,0.5); color:#fbcfe8; margin-bottom:10px; }
    .grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(265px,1fr)); gap:14px; }
    .term-card { display:block; text-decoration:none; color:inherit; background:var(--surface); border:1px solid var(--border); border-radius:16px; padding:16px; transition:border-color .2s; }
    .term-card:hover { border-color:var(--pink); }
    .term-card h2 { font-size:1.06rem; margin:6px 0; color:#fff; }
    .term-card p { font-size:0.9rem; color:var(--muted); margin:0; }
    .search-box { width:100%; padding:12px 14px; border-radius:12px; border:1px solid var(--border); background:#0b0518; color:#fff; font:inherit; margin-bottom:18px; }
    .btn-row { display:flex; flex-wrap:wrap; gap:10px; margin-top:14px; }
    .btn { display:inline-flex; align-items:center; gap:6px; padding:10px 16px; border-radius:12px; text-decoration:none; font-weight:800; font-size:0.92rem; color:#fff; background:linear-gradient(135deg,var(--pink),var(--violet)); }
    .btn-ghost { background:rgba(255,255,255,0.06); border:1px solid var(--border); }
    footer { margin-top:36px; padding-top:16px; border-top:1px solid var(--border); display:flex; flex-wrap:wrap; gap:14px; font-size:0.88rem; color:#94a3b8; }
    footer a { color:#cbd5e1; text-decoration:none; }
  </style>
</head>
<body>
  <header class="topbar">
    <a class="brand" href="/hyperfokus">✦ Pyxie Hyperfokus</a>
    <nav class="nav-links" aria-label="Navegação">
      <a href="/hyperfokus">Artigos</a>
      <a href="/hyperfokus/ferramentas">Ferramentas</a>
      <a href="/hyperfokus/glossario" class="active">Glossário ND</a>
      <a href="/cringelandia">Cringelândia</a>
      <a href="/tarot">Tarot</a>
    </nav>
  </header>
  <main class="wrap">
    ${bodyHtml}
    <footer>
      <span>Pyxie Hyperfokus • Glossário Neurodivergente</span>
      <a href="/hyperfokus">Blog Hyperfokus</a>
      <a href="/hyperfokus/ferramentas">Ferramentas Gratuitas</a>
      <a href="/cringelandia">Comunidade Cringelândia</a>
    </footer>
  </main>
</body>
</html>`;
}

function renderGlossaryHubPage() {
  const canonical = `${SITE_URL}/hyperfokus/glossario`;
  const title = 'Glossário Neurodivergente: 32 Termos de TEA e TDAH • Pyxie';
  const description = 'Entenda de forma clara e direta 32 termos essenciais sobre autismo (TEA), TDAH e neurodivergência: masking, burnout autista, body doubling, stimming, shutdown e mais.';
  const schemas = [
    {
      '@context': 'https://schema.org',
      '@type': 'DefinedTermSet',
      name: 'Glossário Neurodivergente Pyxie Hyperfokus',
      url: canonical,
      inLanguage: 'pt-BR',
      hasDefinedTerm: GLOSSARY_TERMS.map((t) => ({
        '@type': 'DefinedTerm',
        name: t.term,
        url: `${SITE_URL}/hyperfokus/glossario/${t.slug}`,
      })),
    },
  ];

  const cards = GLOSSARY_TERMS.map((t) => `
    <a class="term-card" href="/hyperfokus/glossario/${t.slug}" data-search="${escapeHtml((t.term + ' ' + t.category + ' ' + t.short).toLowerCase())}">
      <span class="badge">${escapeHtml(t.category)}</span>
      <h2>${escapeHtml(t.term)}</h2>
      <p>${escapeHtml(t.short)}</p>
    </a>
  `).join('');

  return renderGlossaryLayout({
    title,
    description,
    canonical,
    schemas,
    bodyHtml: `
      <nav class="crumbs"><a href="/">Pyxie</a> › <a href="/hyperfokus">Hyperfokus</a> › <span>Glossário</span></nav>
      <h1>Glossário Neurodivergente (TEA, TDAH e AH/SD)</h1>
      <p class="lead">Explicações diretas, sem jargão frio e com exemplos reais do dia a dia. Clique em qualquer termo para ver como funciona na prática e ferramentas de apoio.</p>
      <input id="g-search" class="search-box" type="search" placeholder="Filtrar termo... (ex.: masking, burnout, body doubling, CIPTEA)" aria-label="Filtrar termos do glossário">
      <div class="grid" id="g-grid">${cards}</div>
      <section class="card" style="margin-top:20px; border-color:rgba(45,212,191,0.45); background:linear-gradient(135deg, rgba(45,212,191,0.10), rgba(139,92,246,0.14));">
        <h2 style="margin:0 0 8px; font-size:1.14rem;">🪪 Guia-Âncora: CIPTEA Passo a Passo e Laudo TEA/TDAH Válido</h2>
        <p style="margin:0 0 12px; color:#e2e8f0; font-size:0.94rem;">Confira os documentos para emitir sua CIPTEA gratuita nos 27 estados e o checklist legal que impede recusas em escolas, concursos e planos de saúde.</p>
        <div class="btn-row">
          <a class="btn" href="/hyperfokus/guia-ciptea-laudo-tea-tdah">📖 Abrir Guia Completo CIPTEA &amp; Laudo →</a>
          <a class="btn btn-ghost" href="/hyperfokus/ferramentas/foco-tdah">🎧 Timer Foco TDAH</a>
          <a class="btn btn-ghost" href="/hyperfokus/ferramentas/cartao-crise">🪪 Cartão de Crise PNG</a>
          <a class="btn btn-ghost" href="/cringelandia#ciptea">🗺️ Portais dos 27 Estados</a>
          <a class="btn btn-ghost" href="/cringelandia#autoajuda">🆘 Rede de Autoajuda</a>
        </div>
      </section>
      <script>
        (function(){
          var inp = document.getElementById('g-search');
          var cards = Array.prototype.slice.call(document.querySelectorAll('#g-grid .term-card'));
          inp.addEventListener('input', function(){
            var q = inp.value.trim().toLowerCase();
            cards.forEach(function(c){ c.style.display = (!q || c.dataset.search.indexOf(q) !== -1) ? '' : 'none'; });
          });
        })();
      </script>
    `,
  });
}

const TERM_EXTRA_FAQ = {
  ciptea: {
    q: 'Quem tem TDAH tem direito à CIPTEA?',
    a: 'A CIPTEA (Lei 13.977/2020) é específica para pessoas com diagnóstico de Transtorno do Espectro Autista (TEA). Quem tem apenas TDAH não emite a CIPTEA, mas pessoas com diagnóstico duplo (AuDHD — TEA + TDAH) têm direito integral.',
  },
  'hipersensibilidade-auditiva': {
    q: 'Hiperacusia ou hipersensibilidade auditiva tem cura?',
    a: 'Na neurodivergência (TEA/TDAH), não se fala em "cura", mas em manejo eficaz: acomodações como abafadores de ruído, pausas sensoriais e acompanhamento com terapia ocupacional reduzem muito o desconforto e previnem crises.',
  },
  'disfuncao-executiva': {
    q: 'Como lidar com a disfunção executiva na hora de começar uma tarefa?',
    a: 'Reduza a tarefa para um micro-passo de 2 minutos, use um timer visual curto (5 a 15 min) com ruído marrom e elimine escolhas paralelas. Ferramentas externas aliviam a sobrecarga do córtex pré-frontal.',
  },
  'laudo-permanente-autismo': {
    q: 'O laudo de autismo precisa ter CID-10 ou CID-11?',
    a: 'Ambos são aceitos no Brasil (F84.0 no CID-10 ou 6A02 no CID-11). O essencial é constar identificação do paciente, código CID, assinatura e CRM/RQE do médico responsável.',
  },
  'burnout-autista': {
    q: 'Quanto tempo dura um burnout autista?',
    a: 'Pode durar de semanas a meses, dependendo do nível de exaustão acumulada e da redução real de demandas sensoriais e de masking. Descanso genuíno e acomodações aceleram a recuperação.',
  },
  'masking-camuflagem': {
    q: 'Como reduzir o masking sem se expor a riscos?',
    a: 'Comece em ambientes seguros (em casa ou em comunidades neurodivergentes) permitindo stims, pausas de silêncio e comunicação direta, ampliando gradualmente conforme sentir segurança.',
  },
  'body-doubling': {
    q: 'Preciso conversar ou ligar a câmera para fazer body doubling?',
    a: 'Não. A maioria das pessoas com TDAH prefere calls mudas e sem câmera no Discord, apenas compartilhando o objetivo no chat antes de iniciar um bloco de 15 a 25 minutos.',
  },
  'paralisia-tdah': {
    q: 'Qual a diferença entre paralisia TDAH e procrastinação comum?',
    a: 'Na paralisia TDAH há travamento executivo com alta angústia mental mesmo quando a pessoa quer muito agir; a tarefa parece grande demais para o cérebro ordenar o primeiro passo.',
  },
  'sobrecarga-sensorial': {
    q: 'O que fazer imediatamente durante uma sobrecarga sensorial fora de casa?',
    a: 'Afaste-se da fonte de ruído ou luz, coloque fones/abafadores, reduza a fala usando um Cartão de Crise salvo na tela de bloqueio e respire em um local silencioso por alguns minutos.',
  },
  shutdown: {
    q: 'Quanto tempo dura um shutdown autista?',
    a: 'Varia de minutos a várias horas conforme a intensidade da sobrecarga. Evitar perguntas, luz forte e cobranças ajuda o sistema nervoso a sair do modo de proteção mais rápido.',
  },
  meltdown: {
    q: 'Adultos autistas também têm meltdown?',
    a: 'Sim. Em adultos o meltdown costuma acontecer em casa após horas de masking intenso no trabalho ou faculdade, manifestando-se como choro incontrolável, exaustão súbita ou crise de sobrecarga.',
  },
  audhd: {
    q: 'Como organizar a rotina tendo Autismo e TDAH juntos (AuDHD)?',
    a: 'Use rotina flexível baseada em 3 blocos âncora por dia (manhã, foco curto e descanso sensorial), combinando a previsibilidade que o autismo precisa com a variedade que o TDAH pede.',
  },
  'bateria-social': {
    q: 'Como recarregar a bateria social mais rápido?',
    a: 'Reserve tempo sem conversa, sem notificações e com estímulos controlados (silêncio, música familiar ou um hiperfoco calmo) antes de assumir novos compromissos sociais.',
  },
  hiperfoco: {
    q: 'Como sair de um hiperfoco sem prejudicar sono ou alimentação?',
    a: 'Configure alarmes gentis com água e lanche ao alcance da mesa e use avisos de transição 10 minutos antes da hora de parar.',
  },
};

function buildGlossarySeoTitle(item) {
  const base = String(item.term || '').replace(/\s*\([^)]*\)/g, '').trim();
  const candidates = [
    `${base}: O Que É, Sintomas e Como Lidar (TEA/TDAH)`,
    `${base}: O Que É, Sintomas e Como Lidar`,
    `${base}: O Que É e Como Lidar (TEA/TDAH)`,
    `${base}: O Que É e Como Lidar • Pyxie`,
    `${base}: O Que É • Pyxie`,
  ];
  for (const c of candidates) {
    if (c.length <= 60) return c;
  }
  return `${base.slice(0, 44).trim()}: O Que É`;
}

function buildDirectSnippet(item) {
  const firstDetailSentence = String(item.detail || '').split(/(?<=[.!?])\s+/)[0] || '';
  const combined = `${item.short} ${firstDetailSentence}`.trim();
  const words = combined.split(/\s+/).filter(Boolean);
  if (words.length <= 52) return combined;
  return `${words.slice(0, 48).join(' ').replace(/[,;:\-–]+$/, '')}.`;
}

function getClusterNextStep(item) {
  const rightsSlugs = new Set(['ciptea', 'laudo-permanente-autismo', 'diagnostico-tardio', 'camuflagem-feminina', 'dupla-excepcionalidade']);
  const execSlugs = new Set(['disfuncao-executiva', 'paralisia-tdah', 'body-doubling', 'procrastinacao-tdah', 'dopamina-tdah', 'cegueira-temporal', 'inercia-autista', 'hiperfoco', 'audhd', 'fadiga-decisoria', 'planejamento-visual', 'rotina-flexivel']);

  if (rightsSlugs.has(item.slug)) {
    return {
      badge: '🎯 Próximo passo prático • Direitos & Laudo',
      heading: 'Emita sua CIPTEA gratuita ou confira a validade do seu laudo',
      body: 'Veja o passo a passo completo para os 27 estados, os 6 requisitos legais do laudo TEA/TDAH (CID-10/11) e tire dúvidas reais com a comunidade.',
      primaryHref: '/hyperfokus/guia-ciptea-laudo-tea-tdah',
      primaryLabel: '📖 Abrir Guia CIPTEA & Laudo →',
      links: [
        { href: '/cringelandia#ciptea', label: '🗺️ Portais CIPTEA (27 Estados)' },
        { href: '/hyperfokus/glossario/ciptea', label: '🪪 Verbete CIPTEA' },
        { href: '/cringelandia#laudo', label: '📋 Checklist Laudo Válido' },
        { href: '/discord?ref=glossario-direitos', label: '💜 Entrar na Cringelândia' },
      ],
    };
  }
  if (execSlugs.has(item.slug)) {
    return {
      badge: '🎯 Próximo passo prático • Função Executiva',
      heading: 'Destrave sua próxima tarefa agora (sem cadastro)',
      body: 'Use o Timer Foco TDAH com ruído marrom no navegador ou entenda a mecânica do Córtex Pré-Frontal no artigo mais lido do Hyperfokus.',
      primaryHref: '/hyperfokus/ferramentas/foco-tdah',
      primaryLabel: '🎧 Abrir Timer Foco TDAH →',
      links: [
        { href: '/hyperfokus/funcionamento-e-mecanica-do-cortex-pre-frontal-c-p-f', label: '🧠 Artigo: Córtex Pré-Frontal' },
        { href: '/hyperfokus/glossario/disfuncao-executiva', label: '📚 Disfunção Executiva' },
        { href: '/discord?ref=glossario-foco', label: '💜 Sala de Body Doubling (Discord)' },
      ],
    };
  }
  return {
    badge: '🎯 Próximo passo prático • Proteção Sensorial',
    heading: 'Monte seu Cartão de Crise PNG pronto para a tela de bloqueio',
    body: 'Crie em 30 segundos um cartão visual de apoio para crises sensoriais ou shutdown — 100% gratuito e funciona offline no celular.',
    primaryHref: '/hyperfokus/ferramentas/cartao-crise',
    primaryLabel: '🪪 Criar Cartão de Crise PNG →',
    links: [
      { href: '/hyperfokus/glossario/hipersensibilidade-auditiva', label: '🎧 Hipersensibilidade Auditiva' },
      { href: '/hyperfokus/ferramentas/bateria-social', label: '🔋 Termômetro Bateria Social' },
      { href: '/discord?ref=glossario-sensorial', label: '💜 Comunidade Cringelândia (Discord)' },
    ],
  };
}

function renderGlossaryTermPage(slug) {
  const item = TERMS_BY_SLUG.get(slug);
  if (!item) return null;

  const canonical = `${SITE_URL}/hyperfokus/glossario/${item.slug}`;
  const title = item.seoTitle || buildGlossarySeoTitle(item);
  const directSnippet = buildDirectSnippet(item);
  const description = item.seoDescription || `${item.short} Sintomas, exemplos práticos, dúvidas frequentes e ferramentas gratuitas na Pyxie.`.slice(0, 155);
  const mesh = getTermMesh(item);
  const extraFaq = TERM_EXTRA_FAQ[item.slug] || {
    q: `Como lidar com ${item.term.replace(/\s*\([^)]*\)/g, '').trim()} no dia a dia?`,
    a: `${item.detail} Um exemplo prático comum é: ${item.example}`,
  };
  const nextStep = getClusterNextStep(item);
  const faqEntries = [
    ...(item.directQ && item.directA ? [{ q: item.directQ, a: item.directA }] : []),
    { q: item.faqQ, a: item.faqA },
    { q: extraFaq.q, a: extraFaq.a },
  ];

  const schemas = [
    {
      '@context': 'https://schema.org',
      '@type': 'DefinedTerm',
      name: item.term,
      description: directSnippet,
      url: canonical,
      inDefinedTermSet: `${SITE_URL}/hyperfokus/glossario`,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqEntries.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Hyperfokus', item: `${SITE_URL}/hyperfokus` },
        { '@type': 'ListItem', position: 2, name: 'Glossário', item: `${SITE_URL}/hyperfokus/glossario` },
        { '@type': 'ListItem', position: 3, name: item.term, item: canonical },
      ],
    },
  ];

  const meshHtml = `<section class="card" data-mesh="glossario">
        <h2 style="margin:0 0 12px; font-size:1.15rem;">🧭 Continue por aqui</h2>
        <div class="grid">
          ${mesh.siblings.map((r) => `<a class="term-card" href="/hyperfokus/glossario/${r.slug}" data-mesh-kind="termo"><span class="badge">${escapeHtml(r.category)}</span><h2>${escapeHtml(r.term)}</h2><p>${escapeHtml(r.short)}</p></a>`).join('')}
          ${mesh.article ? `<a class="term-card" href="${escapeHtml(mesh.article.href)}" data-mesh-kind="artigo"><span class="badge">Hyperfokus</span><h2>${escapeHtml(mesh.article.label)}</h2><p>Leitura completa no blog da comunidade.</p></a>` : ''}
          <a class="term-card" href="${escapeHtml(mesh.tool.href)}" data-mesh-kind="ferramenta"><span class="badge">Grátis, sem cadastro</span><h2>${escapeHtml(mesh.tool.label)}</h2><p>Use agora no navegador do celular.</p></a>
        </div>
      </section>`;

  const directHtml = item.directQ && item.directA
    ? `<section class="card" data-answer="direct" style="border-color:rgba(253,224,71,0.45);">
        <h2 style="margin:0 0 8px; font-size:1.12rem; color:#fde047;">${escapeHtml(item.directQ)}</h2>
        <p style="margin:0; color:#f8fafc;">${escapeHtml(item.directA)}</p>
      </section>`
    : '';

  const symptomsHtml = Array.isArray(item.symptoms) && item.symptoms.length > 0
    ? `<section class="card" id="sintomas">
        <h2 style="margin:0 0 10px; font-size:1.15rem;">🔎 Sintomas mais comuns</h2>
        <ul style="margin:0; padding-left:20px; color:#e2e8f0;">${item.symptoms.map((s) => `<li style="margin-bottom:6px;">${escapeHtml(s)}</li>`).join('')}</ul>
      </section>`
    : '';

  const reliefHtml = Array.isArray(item.relief) && item.relief.length > 0
    ? `<section class="card" id="alivio" style="border-color:rgba(45,212,191,0.5);">
        <h2 style="margin:0 0 10px; font-size:1.15rem;">🩹 O que alivia na hora</h2>
        <ol style="margin:0; padding-left:20px; color:#e2e8f0;">${item.relief.map((r) => `<li style="margin-bottom:8px;"><strong>${escapeHtml(r.t)}.</strong> ${escapeHtml(r.d)}${r.href ? ` <a href="${escapeHtml(r.href)}">${escapeHtml(r.cta)} →</a>` : ''}</li>`).join('')}</ol>
        ${item.careNote ? `<p style="margin:12px 0 0; font-size:0.9rem; color:#cbd5e1;">${escapeHtml(item.careNote)}</p>` : ''}
      </section>`
    : '';

  const stepsHtml = item.steps
    ? `<section class="card" id="passo-a-passo" style="border-color:rgba(45,212,191,0.5);">
        <h2 style="margin:0 0 8px; font-size:1.18rem;">${escapeHtml(item.steps.title)}</h2>
        <p style="margin:0 0 12px; color:#e2e8f0;">${escapeHtml(item.steps.intro)}</p>
        ${item.steps.items.map((s) => `<div style="margin-bottom:12px;"><h3 style="margin:0 0 4px; font-size:1rem; color:#fde047;">${escapeHtml(s.h)}</h3><p style="margin:0; color:#cbd5e1;">${escapeHtml(s.p)}</p></div>`).join('')}
        <p style="margin:6px 0 12px; font-size:0.9rem; color:#cbd5e1;">${escapeHtml(item.steps.note)}</p>
        <div class="btn-row">
          <a class="btn" href="/cringelandia#ciptea">🗺️ Portais CIPTEA dos 27 estados</a>
          <a class="btn btn-ghost" href="/hyperfokus/guia-ciptea-laudo-tea-tdah">📖 Guia completo: CIPTEA &amp; laudo</a>
        </div>
      </section>`
    : '';

  return renderGlossaryLayout({
    title,
    description,
    canonical,
    schemas,
    bodyHtml: `
      <nav class="crumbs"><a href="/hyperfokus">Hyperfokus</a> › <a href="/hyperfokus/glossario">Glossário</a> › <span>${escapeHtml(item.term)}</span></nav>
      <span class="badge">${escapeHtml(item.category)}</span>
      <h1>${escapeHtml(item.term)}</h1>
      ${directHtml}
      <p class="lead" data-snippet="direct">${escapeHtml(directSnippet)}</p>
      ${symptomsHtml}
      ${reliefHtml}
      ${stepsHtml}

      <section class="card">
        <h2 style="margin:0 0 8px; font-size:1.15rem;">⚡ Como funciona na prática</h2>
        <p style="margin:0 0 12px; color:#e2e8f0;">${escapeHtml(item.detail)}</p>
        <div style="padding:12px 14px; border-radius:12px; background:rgba(230,0,103,0.12); border-left:4px solid #E60067; color:#fce7f3;">
          <strong>Exemplo no dia a dia:</strong> ${escapeHtml(item.example)}
        </div>
      </section>

      <section class="card">
        <h2 style="margin:0 0 12px; font-size:1.15rem;">❓ Perguntas frequentes</h2>
        <div style="margin-bottom:14px;">
          <p style="font-weight:800; margin:0 0 4px; color:#fde047;">${escapeHtml(item.faqQ)}</p>
          <p style="margin:0; color:#cbd5e1;">${escapeHtml(item.faqA)}</p>
        </div>
        <div style="padding-top:12px; border-top:1px solid rgba(168,85,247,0.22);">
          <p style="font-weight:800; margin:0 0 4px; color:#fde047;">${escapeHtml(extraFaq.q)}</p>
          <p style="margin:0; color:#cbd5e1;">${escapeHtml(extraFaq.a)}</p>
        </div>
      </section>

      <section class="card" style="border-color:rgba(45,212,191,0.5); background:linear-gradient(135deg, rgba(45,212,191,0.12), rgba(139,92,246,0.16));">
        <span class="badge" style="background:rgba(45,212,191,0.2); border-color:rgba(45,212,191,0.5); color:#ccfbf1;">${escapeHtml(nextStep.badge)}</span>
        <h2 style="margin:0 0 8px; font-size:1.18rem;">${escapeHtml(nextStep.heading)}</h2>
        <p style="margin:0 0 12px; color:#e2e8f0;">${escapeHtml(nextStep.body)}</p>
        <div class="btn-row">
          <a class="btn" href="${escapeHtml(nextStep.primaryHref)}">${escapeHtml(nextStep.primaryLabel)}</a>
          ${nextStep.links.map((l) => `<a class="btn btn-ghost" href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a>`).join('')}
        </div>
      </section>

      ${meshHtml}
      ${renderAchadinhosContextuais({ page: `glossario/${item.slug}`, path: `/hyperfokus/glossario/${item.slug}` })}
    `,
  });
}

module.exports = {
  GLOSSARY_TERMS,
  getTermMesh,
  renderGlossaryHubPage,
  renderGlossaryTermPage,
};
