// Página da Pyxie Devs (/devs em inglês, /devs/es, /devs/pt), renderizada no servidor.
// É um projeto à parte da Cringelândia: aqui não entra nenhuma referência às comunidades brasileiras.
const SITE_ORIGIN = 'https://pyxie.com.br';

const LANGS = {
  en: { path: '/devs', htmlLang: 'en', hreflang: 'en', locale: 'en_US', label: 'EN', name: 'English' },
  es: { path: '/devs/es', htmlLang: 'es', hreflang: 'es', locale: 'es_ES', label: 'ES', name: 'Español' },
  pt: { path: '/devs/pt', htmlLang: 'pt-BR', hreflang: 'pt-BR', locale: 'pt_BR', label: 'PT', name: 'Português' },
};
const DEFAULT_LANG = 'en';

const COPY = {
  en: {
    title: 'Pyxie Devs — Indie Roblox Studio | Moonlit Clearing Tarot',
    description: 'Pyxie Devs is an indie Roblox studio. Play Moonlit Clearing Tarot now; Grow a Shroom Arena and Sanctum Obscura are in development. Follow @pyxiedevs.',
    skip: 'Skip to content',
    navLabel: 'Main',
    navWhat: 'What we do',
    navGames: 'Games',
    navJoin: 'Join',
    navSocials: 'Socials',
    navFaq: 'FAQ',
    langLabel: 'Language',
    eyebrow: '▶ Roblox game studio',
    h1: 'Pyxie Devs builds Roblox games, <em>together</em>.',
    lead: 'Pyxie Devs is an indie Roblox development group. We make our own games, share what we learn along the way and playtest everything with our community on Discord. Our first game, Moonlit Clearing Tarot, is live now.',
    roblox: 'Roblox group',
    discord: 'Join our Discord',
    soon: 'soon',
    bubble: 'I\'m the mascot, not the QA team. …Fine. I\'ll test it. Just this once.',
    heroAlt: 'Pyxie, the Pyxie Devs mascot: a fairy in a black bear-ear beanie, a jacket and a purple skirt, winking and holding a wand',
    logoAlt: 'Pyxie Devs logo: Pyxie as a purple cat-bat-fairy with fairy wings, in pixel art',
    whatTitle: 'What we do',
    whatLead: 'Small team, big ideas, and a lot of playtesting.',
    cards: [
      ['play', 'Original games', 'Our own Roblox experiences, from the first sketch to release day.'],
      ['code', 'Systems in Luau', 'Server-side code built to be fair, fast and hard to exploit.'],
      ['cube', 'Worlds & interfaces', 'Maps, models, effects and UI that feel good on phone and PC.'],
      ['flask', 'Open playtests', 'New builds land on our Discord first. Players help shape every update.'],
    ],
    gamesTitle: 'Our games',
    gamesLead: 'One game live, two in the oven. This is what we have built so far.',
    projectStatus: 'In development · Alpha',
    projectTagline: 'From the ashes of humanity, a spark was born. Of hope. Or of revenge.',
    projectSummary: 'A horror roguelike set in an open world on Roblox, with deck-building combat. You explore the world from an isometric view, go down into dungeons in first person and fight on a 3D board with cards taken from the essence of the enemies you defeat.',
    projectScope: 'The Alpha covers the surface (Tiers 1 to 6) and the Salt Caves, with one target: the Necromancer Skeleton King.',
    projectTags: ['Roguelike', 'Deck-builder', 'Open world', 'Horror'],
    loreTitle: 'The lore',
    loreText: 'A war from Avalon came through portals and reached Earth. Colossal beasts, strong enough to survive even atomic bombs, wiped out humanity. The last human woman gave birth to the first Pilgrim, a new species marked by the magic of the beasts. Centuries later, the Pilgrims built Ashen Hold, a gothic kingdom with Obscura as its capital. You are an Altair: you protect the kingdom, absorb the essence of your enemies and dig up relics to find out how humanity came to an end.',
    trailersLabel: 'Trailers',
    trailerPlay: 'Play trailer',
    trailerReplay: 'Watch again',
    trailerFallback: 'Your browser can\'t play this video.',
    trailerDownload: 'Download the trailer',
    trailers: {
      rocklings: ['Rocklings dance', 'The rocklings take over the dance floor in a voxel cave.'],
      moonlit: ['Moonlit Clearing Tarot trailer', 'A cozy moonlit clearing where a little fairy reads your cards.'],
      grow: ['Grow a Shroom Arena key art teaser', 'Key art teaser: a tiny hero riding a very determined mushroom.'],
    },
    trailerBadge: 'TRAILER',
    teaserBadge: 'TEASER',
    playNow: 'Play on Roblox',
    moonlitStatus: 'Live on Roblox · Ages 16+',
    moonlitTagline: 'Draw your free card of the day — three cards, one choice.',
    moonlitSummary: 'A cozy moonlit forest clearing where a little fairy reads your cards. Draw a free daily tarot reading — past, present and future — collect all 22 Major Arcana in your album, and hang out with friends by the lake: dance, take photos and relax while a fairy companion follows you around.',
    moonlitScope: 'Out now for up to 15 players, in English with Portuguese and Spanish localization. Earn petals just by playing and unlock cozy cosmetics. No paid luck, no pressure — the reading is always free.',
    moonlitTags: ['Cozy', 'Tarot', 'Hangout', 'Collection'],
    moonlitAlt: 'Moonlit Clearing Tarot key art: Pyxie holding a glowing tarot card beside a table with three moon cards, a crystal ball and a black cat under the full moon',
    moonlitIconAlt: 'Moonlit Clearing Tarot icon: Pyxie holding a glowing sun-and-moon tarot card in front of a crescent moon',
    growStatus: 'In development · Private testing',
    growTagline: 'Plant it. Eat it. Fight with it.',
    growSummary: 'A mushroom-growing arena game: plant seeds, harvest mushrooms with rarities and mutations, eat them to power up and take on PvE arena waves and bosses. Fuse mushrooms into stronger ones, fill your bestiary and fusion book, and rebirth to grow even faster.',
    growScope: 'In private development right now, built around eight mushroom houses, a central plaza and a rotating seed shop — simple enough to understand in ten seconds, with three-button combat. No release date yet: playtest calls land on our Discord first.',
    growTags: ['Farming', 'Arena PvE', 'Mutations', 'Rebirth'],
    growAlt: 'Grow a Shroom Arena key art: a tiny mushroom-hat hero with a sword riding a big purple mushroom in a pixel-art village',
    growIconAlt: 'Grow a Shroom Arena icon: the hero riding the big purple mushroom',
    growBadgesAlt: 'Grow a Shroom Arena badge icons: first harvest, first arena clear, first fusion and boss slayer',
    growBadgeNames: ['Welcome badge', 'First Harvest badge', 'First Arena Clear badge', 'Combo x100 badge', 'First Fusion badge', 'First Rebirth badge', 'Boss Slayer badge', 'Shroom Collector badge'],
    growGalleryLabel: 'Grow a Shroom Arena art: thumbnail, icon and rare mushrooms',
    growGalleryNames: ['Grow a Shroom Arena thumbnail art', 'Grow a Shroom Arena icon', 'Auroracap, a golden rare mushroom', 'Voidshroom, a cosmic rare mushroom', 'Prismacap, a rainbow crystal mushroom', 'Rare mushroom trio', 'Mushroom house plot', 'Explorer backpack'],
    socialsTitle: 'Follow Pyxie Devs',
    socialsLead: 'Trailers, devlogs and playtest calls — always @pyxiedevs.',
    joinTitle: 'Join the crew',
    joinText: 'Scripters, builders, artists, animators and players who love to break things (on purpose). If you want to make games, there is room for you.',
    mascotTitle: 'Meet Pyxie',
    mascotText: 'Pyxie is our official mascot. She lives on our Discord, shows up in our games and pretends she isn\'t excited about every new update.',
    stickers: ['Pyxie smiling', 'Pyxie laughing', 'Pyxie annoyed', 'Pyxie celebrating a victory'],
    heroPlay: 'Play Moonlit Clearing Tarot',
    statsLabel: 'Pyxie Devs at a glance',
    stats: [
      ['1', 'game live now'],
      ['2', 'games in development'],
      ['3', 'languages: EN · ES · PT'],
      ['16+', 'Moonlit audience'],
    ],
    catalogLabel: 'Game catalog',
    catalogJump: 'Jump to',
    faqTitle: 'Questions, answered',
    faqLead: 'What is live, what is still cooking, and how to playtest with us.',
    faqs: [
      ['What can I play today?', 'Moonlit Clearing Tarot is live on Roblox for ages 16+. Draw a free daily three-card tarot reading, collect all 22 Major Arcana and hang out with up to 15 players in a cozy moonlit clearing.'],
      ['Is the daily tarot reading free?', 'Yes — the reading is always free, with no paid luck. You earn petals just by playing and unlock cozy cosmetics along the way.'],
      ['When does Grow a Shroom Arena launch?', 'There is no release date yet. It is in private development and testing, so there is no public link for now. Playtest calls land on our Discord first.'],
      ['What is Sanctum Obscura?', 'Our horror roguelike in alpha: an open world on Roblox with deck-building combat, isometric exploration on the surface and first-person dungeons below. The trailer on this page shows where it is heading.'],
      ['How do I join playtests or the team?', 'Join our Discord and follow @pyxiedevs on socials. Scripters, builders, artists, animators and players who love breaking builds on purpose are all welcome.'],
    ],
    footer: 'Pyxie Devs is an independent group and is not affiliated with Roblox Corporation.',
  },
  es: {
    title: 'Pyxie Devs — Estudio indie en Roblox | Moonlit Clearing Tarot',
    description: 'Pyxie Devs es un estudio indie en Roblox. Juega Moonlit Clearing Tarot ya; Grow a Shroom Arena y Sanctum Obscura están en desarrollo. Sigue a @pyxiedevs.',
    skip: 'Saltar al contenido',
    navLabel: 'Principal',
    navWhat: 'Qué hacemos',
    navGames: 'Juegos',
    navJoin: 'Únete',
    navSocials: 'Redes',
    navFaq: 'Preguntas',
    langLabel: 'Idioma',
    eyebrow: '▶ Estudio de juegos en Roblox',
    h1: 'Pyxie Devs hace juegos en Roblox, <em>juntos</em>.',
    lead: 'Pyxie Devs es un grupo indie de desarrollo en Roblox. Creamos nuestros propios juegos, compartimos lo que aprendemos en el camino y probamos todo con nuestra comunidad en Discord. Nuestro primer juego, Moonlit Clearing Tarot, ya está disponible.',
    roblox: 'Grupo en Roblox',
    discord: 'Entra a nuestro Discord',
    soon: 'pronto',
    bubble: 'Soy la mascota, no el equipo de QA. …Bueno. Lo pruebo yo. Solo esta vez.',
    heroAlt: 'Pyxie, la mascota de Pyxie Devs: un hada con gorro negro de orejitas de oso, chaqueta y falda morada, guiñando un ojo y con una varita',
    logoAlt: 'Logo de Pyxie Devs: Pyxie como una gata-murciélago-hada morada con alas de hada, en pixel art',
    whatTitle: 'Qué hacemos',
    whatLead: 'Equipo pequeño, ideas grandes y muchas pruebas.',
    cards: [
      ['play', 'Juegos originales', 'Nuestras propias experiencias en Roblox, del primer boceto al día del lanzamiento.'],
      ['code', 'Sistemas en Luau', 'Código del lado del servidor pensado para ser justo, rápido y difícil de explotar.'],
      ['cube', 'Mundos e interfaces', 'Mapas, modelos, efectos e interfaces que se sienten bien en móvil y PC.'],
      ['flask', 'Pruebas abiertas', 'Las versiones nuevas llegan primero a nuestro Discord. Los jugadores ayudan a dar forma a cada actualización.'],
    ],
    gamesTitle: 'Nuestros juegos',
    gamesLead: 'Un juego disponible y dos en el horno. Esto es lo que llevamos construido.',
    projectStatus: 'En desarrollo · Alpha',
    projectTagline: 'De las cenizas de la humanidad nació una chispa de esperanza. O de venganza.',
    projectSummary: 'Un roguelike de terror en mundo abierto en Roblox, con combate de construcción de mazos. Exploras el mundo en vista isométrica, bajas a las mazmorras en primera persona y luchas en un tablero 3D con cartas sacadas de la esencia de los enemigos que derrotas.',
    projectScope: 'La Alpha abarca la superficie (Tiers 1 a 6) y las Cuevas de Sal, con un objetivo: el Rey Esqueleto Nigromante.',
    projectTags: ['Roguelike', 'Construcción de mazos', 'Mundo abierto', 'Terror'],
    loreTitle: 'La historia',
    loreText: 'Una guerra de Avalon atravesó portales y llegó a la Tierra. Bestias colosales, capaces de sobrevivir incluso a bombas atómicas, acabaron con la humanidad. La última mujer humana dio a luz al primer Pilgrim, una especie nueva marcada por la magia de las bestias. Siglos después, los Pilgrims levantaron Ashen Hold, un reino gótico con capital en Obscura. Tú eres un Altair: proteges el reino, absorbes la esencia de tus enemigos y desentierras reliquias para descubrir cómo terminó la humanidad.',
    trailersLabel: 'Tráilers',
    trailerPlay: 'Ver tráiler',
    trailerReplay: 'Ver de nuevo',
    trailerFallback: 'Tu navegador no puede reproducir este video.',
    trailerDownload: 'Descargar el tráiler',
    trailers: {
      rocklings: ['El baile de los rocklings', 'Los rocklings se adueñan de la pista de baile en una cueva de vóxeles.'],
      moonlit: ['Tráiler de Moonlit Clearing Tarot', 'Un claro acogedor bajo la luna donde una hadita lee tus cartas.'],
      grow: ['Teaser de Grow a Shroom Arena', 'Teaser de arte principal: una heroína diminuta montando un champiñón muy decidido.'],
    },
    trailerBadge: 'TRÁILER',
    teaserBadge: 'TEASER',
    playNow: 'Jugar en Roblox',
    moonlitStatus: 'Disponible en Roblox · 16+',
    moonlitTagline: 'Saca tu carta gratis del día: tres cartas, una elección.',
    moonlitSummary: 'Un claro acogedor en el bosque bajo la luna, donde una hadita lee tus cartas. Haz tu lectura de tarot diaria gratis — pasado, presente y futuro —, colecciona los 22 Arcanos Mayores en tu álbum y pasa el rato con amigos junto al lago: baila, haz fotos y relájate mientras una hada te acompaña.',
    moonlitScope: 'Ya disponible para hasta 15 jugadores, en inglés con localización en portugués y español. Gana pétalos solo por jugar y desbloquea cosméticos acogedores. Sin suerte pagada y sin presión: la lectura siempre es gratis.',
    moonlitTags: ['Acogedor', 'Tarot', 'Social', 'Colección'],
    moonlitAlt: 'Arte de Moonlit Clearing Tarot: Pyxie con una carta de tarot brillante junto a una mesa con tres cartas de luna, una bola de cristal y un gato negro bajo la luna llena',
    moonlitIconAlt: 'Icono de Moonlit Clearing Tarot: Pyxie con una carta de sol y luna frente a una luna creciente',
    growStatus: 'En desarrollo · Pruebas privadas',
    growTagline: 'Plántalo. Cómetelo. Pelea con él.',
    growSummary: 'Un juego de arena y cultivo de champiñones: planta semillas, cosecha champiñones con rarezas y mutaciones, cómelos para ganar poder y enfréntate a oleadas PvE y jefes en la arena. Fusiona champiñones para hacerlos más fuertes, completa tu bestiario y tu libro de fusiones, y renace para crecer aún más rápido.',
    growScope: 'Ahora mismo en desarrollo privado, alrededor de ocho casas champiñón, una plaza central y una tienda de semillas rotativa: tan simple que se entiende en diez segundos, con combate de tres botones. Aún sin fecha de lanzamiento: las convocatorias de prueba llegan primero a nuestro Discord.',
    growTags: ['Cultivo', 'Arena PvE', 'Mutaciones', 'Renacimiento'],
    growAlt: 'Arte de Grow a Shroom Arena: una heroína con sombrero de champiñón y una espada, montando un champiñón morado gigante en una aldea pixel art',
    growIconAlt: 'Icono de Grow a Shroom Arena: la heroína montando el champiñón morado gigante',
    growBadgesAlt: 'Iconos de insignias de Grow a Shroom Arena: primera cosecha, primera arena superada, primera fusión y cazadora de jefes',
    growBadgeNames: ['Insignia Bienvenida', 'Insignia Primera Cosecha', 'Insignia Primera Arena Superada', 'Insignia Combo x100', 'Insignia Primera Fusión', 'Insignia Primer Renacimiento', 'Insignia Cazadora de Jefes', 'Insignia Coleccionista de Hongos'],
    growGalleryLabel: 'Arte de Grow a Shroom Arena: miniatura, icono y hongos raros',
    growGalleryNames: ['Miniatura de Grow a Shroom Arena', 'Icono de Grow a Shroom Arena', 'Auroracap, hongo raro dorado', 'Voidshroom, hongo raro cósmico', 'Prismacap, hongo de cristal arcoíris', 'Trío de hongos raros', 'Casita hongo con huerta', 'Mochila de exploradora'],
    socialsTitle: 'Sigue a Pyxie Devs',
    socialsLead: 'Tráilers, devlogs y convocatorias de prueba: siempre @pyxiedevs.',
    joinTitle: 'Únete al equipo',
    joinText: 'Scripters, builders, artistas, animadores y jugadores a los que les encanta romper cosas (a propósito). Si quieres hacer juegos, aquí hay lugar para ti.',
    mascotTitle: 'Conoce a Pyxie',
    mascotText: 'Pyxie es nuestra mascota oficial. Vive en nuestro Discord, aparece en nuestros juegos y finge que no le emociona cada actualización nueva.',
    stickers: ['Pyxie sonriendo', 'Pyxie riendo', 'Pyxie enojada', 'Pyxie celebrando una victoria'],
    heroPlay: 'Jugar Moonlit Clearing Tarot',
    statsLabel: 'Pyxie Devs de un vistazo',
    stats: [
      ['1', 'juego disponible'],
      ['2', 'juegos en desarrollo'],
      ['3', 'idiomas: EN · ES · PT'],
      ['16+', 'público de Moonlit'],
    ],
    catalogLabel: 'Catálogo de juegos',
    catalogJump: 'Ir a',
    faqTitle: 'Preguntas, respondidas',
    faqLead: 'Qué está disponible, qué sigue en el horno y cómo probar con nosotros.',
    faqs: [
      ['¿Qué puedo jugar hoy?', 'Moonlit Clearing Tarot ya está disponible en Roblox para mayores de 16 años. Haz tu lectura de tarot diaria gratis de tres cartas, colecciona los 22 Arcanos Mayores y pasa el rato con hasta 15 jugadores en un claro acogedor bajo la luna.'],
      ['¿La lectura diaria de tarot es gratis?', 'Sí: la lectura siempre es gratis, sin suerte pagada. Ganas pétalos solo por jugar y desbloqueas cosméticos acogedores en el camino.'],
      ['¿Cuándo sale Grow a Shroom Arena?', 'Aún no hay fecha de lanzamiento. Está en desarrollo y pruebas privadas, así que por ahora no hay enlace público. Las convocatorias de prueba llegan primero a nuestro Discord.'],
      ['¿Qué es Sanctum Obscura?', 'Nuestro roguelike de terror en alpha: un mundo abierto en Roblox con combate de construcción de mazos, exploración isométrica en la superficie y mazmorras en primera persona. El tráiler de esta página muestra hacia dónde va.'],
      ['¿Cómo me uno a las pruebas o al equipo?', 'Entra a nuestro Discord y sigue a @pyxiedevs en redes. Scripters, builders, artistas, animadores y jugadores a los que les encanta romper versiones a propósito son bienvenidos.'],
    ],
    footer: 'Pyxie Devs es un grupo independiente y no está afiliado a Roblox Corporation.',
  },
  pt: {
    title: 'Pyxie Devs — Estúdio indie no Roblox | Moonlit Clearing Tarot',
    description: 'A Pyxie Devs é um estúdio indie no Roblox. Jogue Moonlit Clearing Tarot agora; Grow a Shroom Arena e Sanctum Obscura estão em desenvolvimento.',
    skip: 'Pular para o conteúdo',
    navLabel: 'Principal',
    navWhat: 'O que fazemos',
    navGames: 'Jogos',
    navJoin: 'Participar',
    navSocials: 'Redes',
    navFaq: 'Perguntas',
    langLabel: 'Idioma',
    eyebrow: '▶ Estúdio de jogos no Roblox',
    h1: 'A Pyxie Devs faz jogos no Roblox, <em>juntos</em>.',
    lead: 'A Pyxie Devs é um grupo indie de desenvolvimento no Roblox. Criamos nossos próprios jogos, dividimos o que aprendemos no caminho e testamos tudo com a nossa comunidade no Discord. Nosso primeiro jogo, Moonlit Clearing Tarot, já está no ar.',
    roblox: 'Grupo no Roblox',
    discord: 'Entrar no nosso Discord',
    soon: 'em breve',
    bubble: 'Eu sou a mascote, não a equipe de testes. …Tá bom. Eu testo. Só dessa vez.',
    heroAlt: 'Pyxie, a mascote da Pyxie Devs: uma fada de gorro preto com orelhinhas de urso, jaqueta e saia roxa, piscando e segurando uma varinha',
    logoAlt: 'Logo da Pyxie Devs: a Pyxie como gata-morcego-fada roxa com asas de fada, em pixel art',
    whatTitle: 'O que fazemos',
    whatLead: 'Equipe pequena, ideias grandes e muito teste.',
    cards: [
      ['play', 'Jogos autorais', 'Nossas próprias experiências no Roblox, do primeiro rascunho ao dia do lançamento.'],
      ['code', 'Sistemas em Luau', 'Código no servidor feito para ser justo, rápido e difícil de explorar.'],
      ['cube', 'Mundos e interfaces', 'Mapas, modelos, efeitos e interfaces que funcionam bem no celular e no PC.'],
      ['flask', 'Testes abertos', 'Versões novas chegam primeiro no nosso Discord. Quem joga ajuda a moldar cada atualização.'],
    ],
    gamesTitle: 'Nossos jogos',
    gamesLead: 'Um jogo no ar e dois no forno. É isso que a gente já construiu.',
    projectStatus: 'Em andamento · Alpha',
    projectTagline: 'Das cinzas da humanidade nasceu uma centelha de esperança. Ou de vingança.',
    projectSummary: 'Um roguelike de terror em mundo aberto no Roblox, com combate de deck-builder. Você explora o mundo em visão isométrica, desce às masmorras em primeira pessoa e luta num tabuleiro 3D com cartas tiradas da essência dos inimigos que derrota.',
    projectScope: 'A Alpha cobre a superfície (Tiers 1 a 6) e as Cavernas de Sal, com um alvo: o Rei Esqueleto Necromante.',
    projectTags: ['Roguelike', 'Deck-builder', 'Mundo aberto', 'Terror'],
    loreTitle: 'A lore',
    loreText: 'Uma guerra de Avalon atravessou portais e chegou à Terra. Bestas colossais, que resistiram até a bombas atômicas, acabaram com a humanidade. Da última mulher humana nasceu o primeiro Pilgrim, uma espécie nova marcada pela magia das bestas. Séculos depois, os Pilgrims ergueram Ashen Hold, um reino gótico com capital em Obscura. Você é um Altair: protege o reino, absorve a essência dos inimigos e escava relíquias para descobrir como a humanidade chegou ao fim.',
    trailersLabel: 'Trailers',
    trailerPlay: 'Ver trailer',
    trailerReplay: 'Ver de novo',
    trailerFallback: 'Seu navegador não consegue tocar este vídeo.',
    trailerDownload: 'Baixar o trailer',
    trailers: {
      rocklings: ['A dança dos rocklings', 'Os rocklings tomam conta da pista de dança numa caverna de voxel.'],
      moonlit: ['Trailer do Moonlit Clearing Tarot', 'Uma clareira aconchegante sob a lua, onde uma fadinha lê suas cartas.'],
      grow: ['Teaser do Grow a Shroom Arena', 'Teaser da arte principal: uma heroína pequenininha montada num cogumelo bem decidido.'],
    },
    trailerBadge: 'TRAILER',
    teaserBadge: 'TEASER',
    playNow: 'Jogar no Roblox',
    moonlitStatus: 'No ar no Roblox · 16+',
    moonlitTagline: 'Tire sua carta grátis do dia — três cartas, uma escolha.',
    moonlitSummary: 'Uma clareira aconchegante na floresta sob a lua, onde uma fadinha lê suas cartas. Faça sua tiragem diária de tarô grátis — passado, presente e futuro —, colecione os 22 Arcanos Maiores no álbum e fique de boa com amigos à beira do lago: dance, tire fotos e relaxe com uma fada companheira te seguindo.',
    moonlitScope: 'Já no ar para até 15 jogadores, em inglês com localização em português e espanhol. Ganhe pétalas só jogando e desbloqueie cosméticos aconchegantes. Sem sorte paga e sem pressão — a tiragem é sempre grátis.',
    moonlitTags: ['Cozy', 'Tarô', 'Social', 'Coleção'],
    moonlitAlt: 'Arte do Moonlit Clearing Tarot: a Pyxie segurando uma carta de tarô brilhante ao lado de uma mesa com três cartas de lua, uma bola de cristal e um gato preto sob a lua cheia',
    moonlitIconAlt: 'Ícone do Moonlit Clearing Tarot: a Pyxie segurando uma carta de sol e lua na frente de uma lua crescente',
    growStatus: 'Em desenvolvimento · Testes privados',
    growTagline: 'Plante. Coma. Lute com ele.',
    growSummary: 'Um jogo de arena e cultivo de cogumelos: plante sementes, colha cogumelos com raridades e mutações, coma para ganhar poder e encare ondas PvE e chefões na arena. Funda cogumelos para deixá-los mais fortes, complete seu bestiário e seu livro de fusões e renasça para crescer ainda mais rápido.',
    growScope: 'Agora em desenvolvimento privado, ao redor de oito casas cogumelo, uma praça central e uma loja de sementes rotativa — simples de entender em dez segundos, com combate de três botões. Ainda sem data de lançamento: as chamadas de teste chegam primeiro no nosso Discord.',
    growTags: ['Cultivo', 'Arena PvE', 'Mutações', 'Rebirth'],
    growAlt: 'Arte do Grow a Shroom Arena: uma heroína de chapéu de cogumelo com uma espada, montada num cogumelão roxo numa vila em pixel art',
    growIconAlt: 'Ícone do Grow a Shroom Arena: a heroína montada no cogumelão roxo',
    growBadgesAlt: 'Ícones das conquistas do Grow a Shroom Arena: primeira colheita, primeira arena vencida, primeira fusão e caçadora de chefões',
    growBadgeNames: ['Conquista Boas-vindas', 'Conquista Primeira Colheita', 'Conquista Primeira Arena Vencida', 'Conquista Combo x100', 'Conquista Primeira Fusão', 'Conquista Primeiro Renascimento', 'Conquista Caçadora de Chefões', 'Conquista Colecionadora de Cogumelos'],
    growGalleryLabel: 'Arte do Grow a Shroom Arena: thumbnail, ícone e cogumelos raros',
    growGalleryNames: ['Thumbnail do Grow a Shroom Arena', 'Ícone do Grow a Shroom Arena', 'Auroracap, cogumelo raro dourado', 'Voidshroom, cogumelo raro cósmico', 'Prismacap, cogumelo de cristal arco-íris', 'Trio de cogumelos raros', 'Casinha cogumelo com horta', 'Mochila de exploradora'],
    socialsTitle: 'Siga a Pyxie Devs',
    socialsLead: 'Trailers, devlogs e chamadas de teste — sempre @pyxiedevs.',
    joinTitle: 'Faça parte da equipe',
    joinText: 'Scripters, builders, artistas, animadores e jogadores que adoram quebrar coisas (de propósito). Se você quer fazer jogos, tem lugar para você.',
    mascotTitle: 'Conheça a Pyxie',
    mascotText: 'A Pyxie é a nossa mascote oficial. Ela mora no nosso Discord, aparece nos nossos jogos e finge que não fica animada com cada atualização nova.',
    stickers: ['Pyxie sorrindo', 'Pyxie rindo', 'Pyxie emburrada', 'Pyxie comemorando uma vitória'],
    heroPlay: 'Jogar Moonlit Clearing Tarot',
    statsLabel: 'A Pyxie Devs num relance',
    stats: [
      ['1', 'jogo no ar'],
      ['2', 'jogos em desenvolvimento'],
      ['3', 'idiomas: EN · ES · PT'],
      ['16+', 'público do Moonlit'],
    ],
    catalogLabel: 'Catálogo de jogos',
    catalogJump: 'Ir para',
    faqTitle: 'Perguntas, respondidas',
    faqLead: 'O que já está no ar, o que ainda está no forno e como testar com a gente.',
    faqs: [
      ['O que já dá para jogar hoje?', 'Moonlit Clearing Tarot já está no ar no Roblox para maiores de 16 anos. Faça sua tiragem diária de tarô grátis com três cartas, colecione os 22 Arcanos Maiores e fique de boa com até 15 jogadores numa clareira aconchegante sob a lua.'],
      ['A tiragem diária de tarô é grátis?', 'Sim: a tiragem é sempre grátis, sem sorte paga. Você ganha pétalas só jogando e desbloqueia cosméticos aconchegantes no caminho.'],
      ['Quando o Grow a Shroom Arena lança?', 'Ainda não tem data de lançamento. Ele está em desenvolvimento e testes privados, então por enquanto não há link público. As chamadas de teste chegam primeiro no nosso Discord.'],
      ['O que é Sanctum Obscura?', 'Nosso roguelike de terror em alpha: mundo aberto no Roblox com combate de deck-builder, exploração isométrica na superfície e masmorras em primeira pessoa. O trailer nesta página mostra para onde ele está indo.'],
      ['Como participo dos testes ou da equipe?', 'Entre no nosso Discord e siga @pyxiedevs nas redes. Scripters, builders, artistas, animadores e jogadores que adoram quebrar build de propósito são bem-vindos.'],
    ],
    footer: 'A Pyxie Devs é um grupo independente e não tem vínculo com a Roblox Corporation.',
  },
};

// Ícones em pixel art (8x8), desenhados como retângulos.
const ICONS = {
  play: ['........', '.11.....', '.1111...', '.111111.', '.111111.', '.1111...', '.11.....', '........'],
  code: ['........', '..1..1..', '.1....1.', '1..11..1', '1..11..1', '.1....1.', '..1..1..', '........'],
  cube: ['...11...', '.111111.', '11.11.11', '1..11..1', '1..11..1', '1..11..1', '.111111.', '...11...'],
  flask: ['..1111..', '...11...', '...11...', '..1..1..', '.1....1.', '1.1111.1', '1111111.', '.111111.'],
};

function pixelIcon(name) {
  const rows = ICONS[name] || [];
  const rects = [];
  rows.forEach((row, y) => {
    [...row].forEach((c, x) => {
      if (c === '1') rects.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`);
    });
  });
  return `<svg viewBox="0 0 8 8" width="32" height="32" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true" focusable="false">${rects.join('')}</svg>`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Projeto em andamento. Trailer novo: arquivo em public/assets/devs/sanctum/ (MP4 H.264 com
// +faststart e capa .webp + .jpg), uma entrada aqui e o título/descrição em COPY[lang].trailers.
// Com mais de um trailer, a página mostra os botões para trocar de vídeo.
const SANCTUM = {
  name: 'Sanctum Obscura',
  trailers: [
    {
      id: 'rocklings',
      src: '/assets/devs/sanctum/rocklings-dance-trailer.mp4',
      poster: '/assets/devs/sanctum/rocklings-dance-poster.webp',
      posterJpg: '/assets/devs/sanctum/rocklings-dance-poster.jpg',
      seconds: 30,
      uploadDate: '2026-11-20T12:00:00-03:00',
    },
  ],
};

// Jogos novos. Moonlit está público no Roblox; Grow segue privado, sem link de place.
const MOONLIT = {
  name: 'Moonlit Clearing Tarot',
  url: 'https://www.roblox.com/games/71861662579688/Moonlit-Clearing-Tarot-Daily-Reading-Cozy-Hangout',
  icon: '/assets/devs/moonlit/icon.webp',
  cover: '/assets/devs/moonlit/cover.webp',
  coverJpg: '/assets/devs/moonlit/cover.jpg',
  trailer: {
    id: 'moonlit',
    src: '/assets/devs/moonlit/trailer.mp4',
    poster: '/assets/devs/moonlit/cover.webp',
    posterJpg: '/assets/devs/moonlit/cover.jpg',
    seconds: 30,
    uploadDate: '2026-12-18T19:00:00-03:00',
  },
};

const GROW = {
  name: 'Grow a Shroom Arena',
  icon: '/assets/devs/grow/icon.webp',
  cover: '/assets/devs/grow/cover.webp',
  coverJpg: '/assets/devs/grow/cover.jpg',
  badges: ['badge-welcome', 'badge-first-harvest', 'badge-first-arena-clear', 'badge-combo-100', 'badge-first-fusion', 'badge-first-rebirth', 'badge-boss-slayer', 'badge-shroom-collector'],
  gallery: ['thumb', 'icon-square', 'shroom-premium-auroracap', 'shroom-premium-voidshroom', 'shroom-premium-prismacap', 'shroom-premium-shroom-bundle', 'shroom-expanded-plot', 'shroom-bigger-backpack'],
  trailer: {
    id: 'grow',
    src: '/assets/devs/grow/teaser.mp4',
    poster: '/assets/devs/grow/cover.webp',
    posterJpg: '/assets/devs/grow/cover.jpg',
    seconds: 8,
    uploadDate: '2026-12-19T12:00:00-03:00',
  },
};

// Redes oficiais da Pyxie Devs (inglês). Discord e Roblox passam pelas saídas /devs/*.
const SOCIALS = [
  ['Instagram', '@pyxiedevs', 'https://www.instagram.com/pyxiedevs/'],
  ['TikTok', '@pyxiedevs', 'https://www.tiktok.com/@pyxiedevs'],
  ['YouTube', '@PyxieDevs', 'https://www.youtube.com/@PyxieDevs'],
  ['Facebook', 'Pyxie Devs', 'https://www.facebook.com/profile.php?id=61597063451038'],
];

function clock(seconds) {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const PLAY_ICON = '<svg viewBox="0 0 8 8" width="28" height="28" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true" focusable="false"><rect x="2" y="1" width="1" height="6"/><rect x="3" y="2" width="1" height="4"/><rect x="4" y="2" width="1" height="4"/><rect x="5" y="3" width="1" height="2"/><rect x="6" y="3.5" width="1" height="1"/></svg>';

function renderProject(c) {
  const [first] = SANCTUM.trailers;
  const meta = (t) => c.trailers[t.id] || [t.id, ''];
  const [firstTitle] = meta(first);
  const label = (t) => `${meta(t)[0]} · ${clock(t.seconds)}`;

  const list = SANCTUM.trailers.length > 1
    ? `<div class="trailer-list" role="group" aria-label="${escapeHtml(c.trailersLabel)}">${SANCTUM.trailers.map((t, i) => `
            <button type="button" class="trailer-pick" data-src="${t.src}" data-poster="${t.poster}" data-label="${escapeHtml(label(t))}" data-title="${escapeHtml(meta(t)[0])}" aria-pressed="${i === 0}">
              <img src="${t.poster}" width="160" height="90" alt="${escapeHtml(meta(t)[0])}" loading="lazy" />
              <span>${escapeHtml(label(t))}</span>
            </button>`).join('')}
          </div>`
    : '';

  const tags = c.projectTags.map((t) => `<li>${escapeHtml(t)}</li>`).join('');

  return `
      <article class="project reveal" id="sanctum" aria-labelledby="sanctumTitle">
        <div class="project-media">
          <div class="player" data-player>
            <span class="player-badge" aria-hidden="true">${escapeHtml(c.trailerBadge)}</span>
            <video class="player-video" controls playsinline preload="none" poster="${first.poster}" aria-label="${escapeHtml(`${SANCTUM.name}: ${firstTitle}`)}">
              <source src="${first.src}" type="video/mp4" />
              <p>${escapeHtml(c.trailerFallback)} <a href="${first.src}" download>${escapeHtml(c.trailerDownload)}</a></p>
            </video>
            <button type="button" class="player-play" data-play data-replay="${escapeHtml(c.trailerReplay)}" aria-label="${escapeHtml(`${c.trailerPlay}: ${firstTitle}`)}">
              <span class="player-icon">${PLAY_ICON}</span>
              <span class="player-text"><strong>${escapeHtml(c.trailerPlay)}</strong><small data-label>${escapeHtml(label(first))}</small></span>
            </button>
          </div>
          ${list}
        </div>
        <div class="project-info">
          <p class="project-status"><span class="dot" aria-hidden="true"></span>${escapeHtml(c.projectStatus)}</p>
          <h3 id="sanctumTitle" class="project-title">${escapeHtml(SANCTUM.name)}</h3>
          <p class="project-tagline">“${escapeHtml(c.projectTagline)}”</p>
          <p>${escapeHtml(c.projectSummary)}</p>
          <p>${escapeHtml(c.projectScope)}</p>
          <ul class="project-tags">${tags}</ul>
        </div>
        <div class="project-lore">
          <h4>${escapeHtml(c.loreTitle)}</h4>
          <p>${escapeHtml(c.loreText)}</p>
        </div>
      </article>`;
}

function renderPlayer(c, gameName, trailer, badge) {
  const [title] = c.trailers[trailer.id] || [trailer.id];
  const label = `${title} · ${clock(trailer.seconds)}`;
  return `
          <div class="player" data-player>
            <span class="player-badge" aria-hidden="true">${escapeHtml(badge)}</span>
            <video class="player-video" controls playsinline preload="none" poster="${trailer.poster}" aria-label="${escapeHtml(`${gameName}: ${title}`)}">
              <source src="${trailer.src}" type="video/mp4" />
              <p>${escapeHtml(c.trailerFallback)} <a href="${trailer.src}" download>${escapeHtml(c.trailerDownload)}</a></p>
            </video>
            <button type="button" class="player-play" data-play data-replay="${escapeHtml(c.trailerReplay)}" aria-label="${escapeHtml(`${c.trailerPlay}: ${title}`)}">
              <span class="player-icon">${PLAY_ICON}</span>
              <span class="player-text"><strong>${escapeHtml(c.trailerPlay)}</strong><small data-label>${escapeHtml(label)}</small></span>
            </button>
          </div>`;
}

function renderGame(c, game, copy) {
  const tags = copy.tags.map((t) => `<li>${escapeHtml(t)}</li>`).join('');
  const cta = game.url
    ? `<div class="hero-actions project-cta"><a class="btn btn--violet" href="${game.url}" target="_blank" rel="noopener">${escapeHtml(c.playNow)}</a></div>`
    : '';
  const gallery = game.badges
    ? `<div class="game-badges" role="group" aria-label="${escapeHtml(copy.badgesAlt)}">${game.badges.map((b, i) => `<img src="/assets/devs/grow/${b}.webp" width="160" height="160" alt="${escapeHtml(copy.badgeNames[i] || copy.badgesAlt)}" loading="lazy" />`).join('')}</div>`
      + `<div class="game-gallery" role="group" aria-label="${escapeHtml(copy.galleryLabel)}">${game.gallery.map((g, i) => `<img class="${i === 0 ? 'game-gallery-wide' : ''}" src="/assets/devs/grow/${g}.webp" width="${i === 0 ? 640 : 256}" height="${i === 0 ? 360 : 256}" alt="${escapeHtml(copy.galleryNames[i] || copy.galleryLabel)}" loading="lazy" />`).join('')}</div>`
    : '';
  return `
      <article class="project project--${copy.modifier} reveal" id="${copy.modifier}" aria-labelledby="${copy.titleId}">
        <div class="project-media">${renderPlayer(c, game.name, game.trailer, copy.badge)}
          ${gallery}
        </div>
        <div class="project-info">
          <p class="project-status"><span class="dot" aria-hidden="true"></span>${escapeHtml(copy.status)}</p>
          <div class="project-head">
            <img class="project-icon" src="${game.icon}" width="256" height="256" alt="${escapeHtml(copy.iconAlt)}" loading="lazy" />
            <h3 id="${copy.titleId}" class="project-title">${escapeHtml(game.name)}</h3>
          </div>
          <p class="project-tagline">“${escapeHtml(copy.tagline)}”</p>
          <p>${escapeHtml(copy.summary)}</p>
          <p>${escapeHtml(copy.scope)}</p>
          <ul class="project-tags">${tags}</ul>${cta}
        </div>
      </article>`;
}

function renderGames(c) {
  const moonlit = renderGame(c, MOONLIT, {
    modifier: 'moonlit', titleId: 'moonlitTitle', badge: c.trailerBadge,
    status: c.moonlitStatus, tagline: c.moonlitTagline, summary: c.moonlitSummary,
    scope: c.moonlitScope, tags: c.moonlitTags, alt: c.moonlitAlt, iconAlt: c.moonlitIconAlt,
  });
  const grow = renderGame(c, GROW, {
    modifier: 'grow', titleId: 'growTitle', badge: c.teaserBadge,
    status: c.growStatus, tagline: c.growTagline, summary: c.growSummary,
    scope: c.growScope, tags: c.growTags, alt: c.growAlt, iconAlt: c.growIconAlt, badgesAlt: c.growBadgesAlt, badgeNames: c.growBadgeNames, galleryLabel: c.growGalleryLabel, galleryNames: c.growGalleryNames,
  });
  return `${moonlit}${grow}${renderProject(c)}`;
}

// Catálogo escaneável: status honesto de cada jogo e salto direto para a seção dele.
function renderCatalog(c) {
  const items = [
    { id: 'moonlit', name: MOONLIT.name, status: c.moonlitStatus, tags: c.moonlitTags, img: MOONLIT.icon, alt: c.moonlitIconAlt },
    { id: 'grow', name: GROW.name, status: c.growStatus, tags: c.growTags, img: GROW.icon, alt: c.growIconAlt },
    { id: 'sanctum', name: SANCTUM.name, status: c.projectStatus, tags: c.projectTags, img: SANCTUM.trailers[0].poster, alt: (c.trailers.rocklings || [SANCTUM.name])[0] },
  ];
  return `<nav class="catalog" aria-label="${escapeHtml(c.catalogLabel)}">${items.map((g) => `
        <a class="catalog-card catalog-card--${g.id}" href="#${g.id}" aria-label="${escapeHtml(`${c.catalogJump} ${g.name}`)}">
          <img src="${g.img}" width="256" height="256" alt="${escapeHtml(g.alt)}" loading="lazy" />
          <span class="catalog-text"><strong>${escapeHtml(g.name)}</strong>
          <span class="catalog-status">${escapeHtml(g.status)}</span>
          <span class="catalog-tags">${g.tags.slice(0, 3).map(escapeHtml).join(' · ')}</span></span>
          <span class="catalog-arrow" aria-hidden="true">↓</span>
        </a>`).join('')}
      </nav>`;
}

function renderStats(c) {
  return `<section class="wrap stats reveal" aria-label="${escapeHtml(c.statsLabel)}">
      <ul>${c.stats.map(([value, label]) => `<li><strong>${escapeHtml(value)}</strong><span>${escapeHtml(label)}</span></li>`).join('')}</ul>
    </section>`;
}

function renderFaq(c) {
  return c.faqs.map(([q, a]) => `
        <details class="faq-item reveal">
          <summary>${escapeHtml(q)}</summary>
          <p>${escapeHtml(a)}</p>
        </details>`).join('');
}

function gameJsonLd(c, lang, game, copy) {
  const trailer = game.trailer;
  return {
    '@type': 'VideoGame',
    '@id': `${SITE_ORIGIN}/devs#${copy.titleId.replace('Title', '')}`,
    name: game.name,
    ...(game.url ? { url: game.url } : {}),
    inLanguage: LANGS[lang].htmlLang,
    description: `${copy.summary} ${copy.scope}`,
    genre: copy.tags,
    gamePlatform: 'Roblox',
    applicationCategory: 'Game',
    ...(copy.datePublished ? { datePublished: copy.datePublished } : {}),
    ...(copy.maxPlayers ? { numberOfPlayers: { '@type': 'QuantitativeValue', minValue: 1, maxValue: copy.maxPlayers } } : {}),
    ...(copy.minAge ? { audience: { '@type': 'PeopleAudience', suggestedMinAge: copy.minAge } } : {}),
    author: { '@id': `${SITE_ORIGIN}/devs#org` },
    publisher: { '@id': `${SITE_ORIGIN}/devs#org` },
    image: `${SITE_ORIGIN}${game.coverJpg}`,
    trailer: {
      '@type': 'VideoObject',
      name: `${game.name}: ${(c.trailers[trailer.id] || [trailer.id])[0]}`,
      description: (c.trailers[trailer.id] || ['', ''])[1],
      thumbnailUrl: `${SITE_ORIGIN}${trailer.posterJpg}`,
      contentUrl: `${SITE_ORIGIN}${trailer.src}`,
      embedUrl: `${SITE_ORIGIN}${LANGS[lang].path}#${copy.titleId}`,
      uploadDate: trailer.uploadDate,
      duration: `PT${trailer.seconds}S`,
    },
  };
}

const SOCIAL_ICONS = {
  instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1.15" fill="currentColor" stroke="none"/></svg>',
  tiktok: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M16.6 3c.4 2.2 1.8 3.6 4 3.9v3c-1.6 0-3-.5-4-1.3v6.6c0 3.4-2.3 5.8-5.6 5.8A5.7 5.7 0 0 1 5.3 15c0-3.3 2.7-5.9 6.1-5.6v3.1c-1.6-.4-3 .7-3 2.5 0 1.5 1.1 2.7 2.6 2.7 1.6 0 2.7-1.2 2.7-3.1V3h2.9z"/></svg>',
  youtube: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M22.5 7.2a2.8 2.8 0 0 0-2-2C18.8 4.8 12 4.8 12 4.8s-6.8 0-8.5.4a2.8 2.8 0 0 0-2 2A29 29 0 0 0 1.2 12a29 29 0 0 0 .3 4.8 2.8 2.8 0 0 0 2 2c1.7.4 8.5.4 8.5.4s6.8 0 8.5-.4a2.8 2.8 0 0 0 2-2 29 29 0 0 0 .3-4.8 29 29 0 0 0-.3-4.8zM9.8 15.6V8.4L15.8 12z"/></svg>',
  facebook: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M14 8.5V6.8c0-.8.5-1 1-1h2.5V2.5H14c-2.5 0-3.5 1.9-3.5 3.9v2.1H8v3.4h2.5v9.6H14v-9.6h2.6l.4-3.4z"/></svg>',
  discord: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M18.6 5.3A16 16 0 0 0 14.6 4l-.2.4a13 13 0 0 1 3.5 1.7 12.6 12.6 0 0 0-11.8 0A13 13 0 0 1 9.6 4.4L9.4 4a16 16 0 0 0-4 1.3C2.9 9.1 2.2 12.8 2.5 16.4a16 16 0 0 0 4.9 2.5l.8-1.3a10 10 0 0 1-1.6-.8l.4-.3a11.4 11.4 0 0 0 10 0l.4.3c-.5.3-1 .6-1.6.8l.8 1.3a16 16 0 0 0 4.9-2.5c.4-4.2-.7-7.8-2.9-11.1zM8.7 14.6c-1 0-1.7-.9-1.7-1.9s.8-1.9 1.7-1.9 1.7.9 1.7 1.9-.7 1.9-1.7 1.9zm6.6 0c-1 0-1.7-.9-1.7-1.9s.8-1.9 1.7-1.9 1.7.9 1.7 1.9-.7 1.9-1.7 1.9z"/></svg>',
  roblox: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M5.2 2.3 21.7 6.8 17.2 23.2.7 18.7zM9.9 14.9a2.6 2.6 0 1 0 2.2-3.2 2.6 2.6 0 0 0-2.2 3.2z" transform="translate(1.2 -1.2)"/></svg>',
};

function socialIcon(name) {
  return `<span class="social-icon social-icon--${name.toLowerCase()}" aria-hidden="true">${SOCIAL_ICONS[name.toLowerCase()] || ''}</span>`;
}

function renderSocials(c, links, from) {
  const items = SOCIALS.map(([name, handle, url]) => `
          <a class="social-card" href="${url}" target="_blank" rel="noopener me">
            ${socialIcon(name)}<span class="social-text"><strong>${escapeHtml(name)}</strong><span>${escapeHtml(handle)}</span></span>
          </a>`).join('');
  const exits = ['discord', 'roblox'].filter((k) => links[k]).map((k) => `
          <a class="social-card" href="/devs/${k}${from}" target="_blank" rel="noopener">
            ${socialIcon(k)}<span class="social-text"><strong>${k === 'discord' ? 'Discord' : 'Roblox'}</strong><span>Pyxie Devs</span></span>
          </a>`).join('');
  return `<div class="socials-grid">${items}${exits}
        </div>`;
}

function projectJsonLd(c, lang) {
  return {
    '@type': 'VideoGame',
    '@id': `${SITE_ORIGIN}/devs#sanctum-obscura`,
    name: SANCTUM.name,
    inLanguage: LANGS[lang].htmlLang,
    description: `${c.projectSummary} ${c.projectScope}`,
    genre: c.projectTags,
    gamePlatform: 'Roblox',
    author: { '@id': `${SITE_ORIGIN}/devs#org` },
    trailer: SANCTUM.trailers.map((t) => ({
      '@type': 'VideoObject',
      name: `${SANCTUM.name}: ${(c.trailers[t.id] || [t.id])[0]}`,
      description: (c.trailers[t.id] || ['', ''])[1],
      thumbnailUrl: `${SITE_ORIGIN}${t.posterJpg}`,
      contentUrl: `${SITE_ORIGIN}${t.src}`,
      embedUrl: `${SITE_ORIGIN}${LANGS[lang].path}#sanctumTitle`,
      uploadDate: t.uploadDate,
      duration: `PT${t.seconds}S`,
    })),
  };
}

/** Idioma a partir do caminho: /devs/es, /devs/pt ou o padrão (inglês). */
function langFromPath(pathname) {
  const m = String(pathname || '').toLowerCase().match(/^\/devs\/(es|pt)\/?$/);
  return m ? m[1] : DEFAULT_LANG;
}

function urlFor(lang) {
  return `${SITE_ORIGIN}${LANGS[lang].path}`;
}

/**
 * links: { discord: url|null, roblox: url|null } (só para saber se o botão existe;
 * o link em si passa por /devs/discord e /devs/roblox).
 */
function renderDevsPage({ lang = DEFAULT_LANG, links = {} } = {}) {
  const L = LANGS[lang] ? lang : DEFAULT_LANG;
  const c = COPY[L];
  const meta = LANGS[L];
  const canonical = urlFor(L);
  const from = L === DEFAULT_LANG ? '' : `?from=${L}`;

  const button = (key, cls, label) => {
    if (links[key]) {
      return `<a class="btn ${cls}" href="/devs/${key}${from}" target="_blank" rel="noopener">${escapeHtml(label)}</a>`;
    }
    return `<a class="btn ${cls}" aria-disabled="true" role="link">${escapeHtml(label)} <span class="soon">${escapeHtml(c.soon)}</span></a>`;
  };
  const ctas = `${button('roblox', 'btn--violet', c.roblox)}\n          ${button('discord', 'btn--ghost', c.discord)}`;
  const heroCtas = `<a class="btn btn--pink" href="${MOONLIT.url}" target="_blank" rel="noopener">${escapeHtml(c.heroPlay)}</a>\n          ${button('discord', 'btn--ghost', c.discord)}`;

  const alternates = Object.entries(LANGS)
    .map(([, v]) => `<link rel="alternate" hreflang="${v.hreflang}" href="${SITE_ORIGIN}${v.path}" />`)
    .concat(`<link rel="alternate" hreflang="x-default" href="${urlFor(DEFAULT_LANG)}" />`)
    .join('\n  ');
  const ogAlternates = Object.entries(LANGS)
    .filter(([k]) => k !== L)
    .map(([, v]) => `<meta property="og:locale:alternate" content="${v.locale}" />`)
    .join('\n  ');
  const langSwitch = Object.entries(LANGS)
    .map(([k, v]) => `<a href="${v.path}" hreflang="${v.hreflang}" lang="${v.htmlLang}" title="${v.name}" ${k === L ? ' aria-current="page"' : ''}>${v.label}</a>`)
    .join('');

  const cards = c.cards
    .map(([icon, title, text]) => `
        <article class="pcard reveal">
          <span class="pcard-icon">${pixelIcon(icon)}</span>
          <h3>${escapeHtml(title)}</h3>
          <p>${escapeHtml(text)}</p>
        </article>`)
    .join('');

  const stickerFiles = ['smile', 'happy', 'angry', 'win_victory'];
  const stickers = stickerFiles
    .map((f, i) => `<img src="/assets/brand/stickers/${f}.webp" width="320" height="320" alt="${escapeHtml(c.stickers[i])}" loading="lazy" />`)
    .join('\n          ');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_ORIGIN}/devs#org`,
        name: 'Pyxie Devs',
        url: urlFor(DEFAULT_LANG),
        logo: `${SITE_ORIGIN}/assets/brand/pyxie-devs-logo.png?v=4`,
        description: c.description,
        knowsAbout: ['Roblox', 'Luau', 'Game development'],
        sameAs: [...SOCIALS.map(([, , url]) => url), links.roblox, links.discord].filter(Boolean),
      },
      {
        '@type': 'WebPage',
        '@id': `${canonical}#webpage`,
        url: canonical,
        name: c.title,
        description: c.description,
        inLanguage: meta.htmlLang,
        isPartOf: { '@type': 'WebSite', name: 'Pyxie Devs', url: urlFor(DEFAULT_LANG) },
        about: { '@id': `${SITE_ORIGIN}/devs#org` },
        primaryImageOfPage: `${SITE_ORIGIN}/assets/brand/og-devs.png?v=4`,
      },
      {
        '@type': 'ItemList',
        name: c.catalogLabel,
        itemListElement: [
          { '@type': 'ListItem', position: 1, item: { '@id': `${SITE_ORIGIN}/devs#moonlit` } },
          { '@type': 'ListItem', position: 2, item: { '@id': `${SITE_ORIGIN}/devs#grow` } },
          { '@type': 'ListItem', position: 3, item: { '@id': `${SITE_ORIGIN}/devs#sanctum-obscura` } },
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${canonical}#faq`,
        inLanguage: meta.htmlLang,
        mainEntity: c.faqs.map(([q, a]) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a },
        })),
      },
      gameJsonLd(c, L, MOONLIT, { titleId: 'moonlitTitle', summary: c.moonlitSummary, scope: c.moonlitScope, tags: c.moonlitTags, datePublished: '2026-12-18', maxPlayers: 15, minAge: 16 }),
      gameJsonLd(c, L, GROW, { titleId: 'growTitle', summary: c.growSummary, scope: c.growScope, tags: c.growTags }),
      projectJsonLd(c, L),
    ],
  };

  return `<!DOCTYPE html>
<html lang="${meta.htmlLang}">
<head>
  <script src="/js/consent.js"></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-T4CBHKWHH6"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-T4CBHKWHH6');</script>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0" />
  <title>${escapeHtml(c.title)}</title>
  <meta name="description" content="${escapeHtml(c.description)}" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <meta name="theme-color" content="#0d0716" />
  <link rel="canonical" href="${canonical}" />
  ${alternates}
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:title" content="${escapeHtml(c.title)}" />
  <meta property="og:description" content="${escapeHtml(c.description)}" />
  <meta property="og:image" content="${SITE_ORIGIN}/assets/brand/og-devs.png?v=4" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${escapeHtml(c.logoAlt)}" />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:site_name" content="Pyxie Devs" />
  <meta property="og:locale" content="${meta.locale}" />
  ${ogAlternates}
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(c.title)}" />
  <meta name="twitter:description" content="${escapeHtml(c.description)}" />
  <meta name="twitter:image" content="${SITE_ORIGIN}/assets/brand/og-devs.png?v=4" />
  <meta name="twitter:image:alt" content="${escapeHtml(c.logoAlt)}" />
  <meta name="author" content="Pyxie Devs" />
  <script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>
  <link rel="icon" type="image/png" href="/assets/brand/pyxie-devs-icon.png?v=3" />
  <link rel="preload" as="image" href="/assets/brand/pyxie-hero.webp" type="image/webp" />
  <link rel="stylesheet" href="/css/fonts.css" />
  <link rel="stylesheet" href="/css/site.css?v=1" />
  <style>
    .devs-brand img { width: auto; height: 34px; image-rendering: pixelated; }
    .hero { display: grid; grid-template-columns: 1.1fr 0.9fr; align-items: center; gap: 2rem; padding: clamp(2.5rem, 7vw, 5rem) 0 2rem; }
    .hero h1 { font-size: clamp(2.4rem, 6.2vw, 4.4rem); font-weight: 900; margin: 1rem 0 1.25rem; }
    .hero h1 em { font-style: normal; color: var(--violet-soft); text-shadow: 4px 4px 0 #2a1650; }
    .hero .lead { color: var(--muted); font-size: clamp(1.05rem, 1.6vw, 1.2rem); max-width: 56ch; }
    .hero-logo { width: min(380px, 100%); image-rendering: pixelated; margin-bottom: .5rem; }
    .hero-actions { display: flex; flex-wrap: wrap; gap: .75rem; margin-top: 1.75rem; }
    @media (max-width: 860px) {
      .hero { grid-template-columns: 1fr; text-align: center; }
      .hero .lead, .hero-logo { margin-inline: auto; }
      .hero-actions { justify-content: center; }
      .mascot { width: min(260px, 66vw); grid-row: 1; }
    }
    .section { padding-top: clamp(3rem, 7vw, 5rem); }
    .section h2 { font-size: clamp(1.7rem, 3.4vw, 2.4rem); font-weight: 800; }
    .section .sub { color: var(--muted); margin-top: .5rem; }
    .pgrid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; margin-top: 1.75rem; }
    @media (max-width: 980px) { .pgrid { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 540px) { .pgrid { grid-template-columns: 1fr; } }
    .pcard { background: #160d29; border: 2px solid #2d1d4f; padding: 1.4rem; box-shadow: 6px 6px 0 #05020a; border-radius: 4px; }
    .pcard h3 { font-size: 1.15rem; font-weight: 800; margin: .9rem 0 .4rem; }
    .pcard p { color: var(--muted); font-size: .95rem; }
    .pcard-icon { display: inline-grid; place-items: center; width: 52px; height: 52px; background: #241544; color: var(--violet-soft); border-radius: 4px; }
    /* Projeto em andamento: Sanctum Obscura (paleta do jogo: preto, roxo, ouro, ametista e vinho) */
    .project { --sanctum-gold: #e3c27a; --sanctum-wine: #5a1530; display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr); gap: clamp(1.25rem, 3vw, 2.25rem); align-items: start;
      margin-top: 1.75rem; padding: clamp(1rem, 2.6vw, 1.75rem); background: linear-gradient(160deg, #150b26 0%, #0f0818 60%, #1a0a17 100%); border: 2px solid #3b2667; border-radius: 6px; box-shadow: 8px 8px 0 #05020a; }
    .player { position: relative; aspect-ratio: 16 / 9; background: #05020a; border: 2px solid #4c2c95; border-radius: 4px; overflow: hidden; box-shadow: 0 0 0 4px #0b0614, 0 24px 60px -24px rgba(139, 92, 246, .55); }
    .player-video { display: block; width: 100%; height: 100%; object-fit: cover; background: #05020a; }
    .player-badge { position: absolute; z-index: 2; top: .75rem; left: .75rem; padding: .25rem .55rem; font-family: var(--font-mono); font-size: .7rem; font-weight: 700; letter-spacing: .12em; color: #120a22; background: var(--sanctum-gold); box-shadow: 3px 3px 0 #05020a; pointer-events: none; transition: opacity .25s; }
    .player-play { display: none; }
    .js .player-play { position: absolute; z-index: 1; inset: 0; display: flex; align-items: flex-end; gap: 1rem; padding: clamp(1rem, 3vw, 1.6rem); border: 0; cursor: pointer; text-align: left; color: #fff; font: inherit;
      background: linear-gradient(to top, rgba(7, 3, 14, .9) 0%, rgba(7, 3, 14, .35) 45%, rgba(7, 3, 14, 0) 70%); transition: opacity .25s; }
    .player-icon { display: grid; place-items: center; flex: none; width: clamp(56px, 8vw, 76px); height: clamp(56px, 8vw, 76px); background: var(--violet); color: #fff; border-radius: 4px; box-shadow: 5px 5px 0 #05020a, 0 0 0 3px rgba(196, 181, 253, .25); transition: transform .2s, background .2s; }
    .player-play:hover .player-icon, .player-play:focus-visible .player-icon { transform: translate(-2px, -2px); background: #9d74ff; }
    .player-play:focus-visible { outline: 3px solid var(--violet-soft); outline-offset: -6px; }
    .player-text { display: grid; gap: .15rem; }
    .player-text strong { font-family: var(--font-title); font-size: clamp(1.1rem, 2.2vw, 1.45rem); font-weight: 800; text-shadow: 2px 2px 0 #05020a; }
    .player-text small { font-family: var(--font-mono); font-size: .78rem; color: var(--sanctum-gold); letter-spacing: .04em; }
    .player.is-playing .player-play, .player.is-playing .player-badge { opacity: 0; pointer-events: none; }
    .trailer-list { display: flex; gap: .6rem; margin-top: .8rem; overflow-x: auto; padding-bottom: .25rem; }
    .trailer-pick { flex: none; display: grid; gap: .3rem; width: 160px; padding: 0; background: none; border: 0; color: var(--muted); font: .75rem var(--font-mono); text-align: left; cursor: pointer; }
    .trailer-pick img { width: 100%; height: auto; aspect-ratio: 16 / 9; object-fit: cover; border: 2px solid #2d1d4f; border-radius: 3px; }
    .trailer-pick[aria-pressed="true"] { color: var(--sanctum-gold); }
    .trailer-pick[aria-pressed="true"] img { border-color: var(--sanctum-gold); }
    .project-info p { color: var(--muted); margin-top: .75rem; }
    .project-status { display: inline-flex; align-items: center; gap: .5rem; margin: 0 !important; padding: .3rem .65rem; font-family: var(--font-mono); font-size: .75rem; font-weight: 700; letter-spacing: .08em; text-transform: uppercase;
      color: var(--sanctum-gold) !important; background: rgba(227, 194, 122, .08); border: 1px solid rgba(227, 194, 122, .35); border-radius: 3px; }
    .project-status .dot { width: 8px; height: 8px; background: var(--sanctum-gold); animation: pulse 1.6s steps(2) infinite; }
    @keyframes pulse { 50% { opacity: .25; } }
    .project-title { font-size: clamp(1.8rem, 3.6vw, 2.6rem); font-weight: 900; margin-top: .8rem; letter-spacing: .01em; color: #f6ecd2; text-shadow: 3px 3px 0 var(--sanctum-wine); }
    .project-info .project-tagline { color: var(--violet-soft); font-style: italic; font-size: 1.02rem; border-left: 3px solid var(--violet); padding-left: .8rem; }
    .project-tags { display: flex; flex-wrap: wrap; gap: .45rem; list-style: none; padding: 0; margin: 1.1rem 0 0; }
    .project-tags li { padding: .25rem .6rem; font-family: var(--font-mono); font-size: .75rem; color: #e4dafb; background: #241544; border: 1px solid #3b2667; border-radius: 3px; }
    .project-lore { grid-column: 1 / -1; padding-top: 1.25rem; border-top: 2px dashed rgba(227, 194, 122, .25); }
    .project-lore h4 { font-family: var(--font-mono); font-size: .8rem; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: var(--sanctum-gold); }
    .project-lore p { margin-top: .6rem; color: #d9cfee; max-width: 92ch; line-height: 1.7; }
    @media (max-width: 900px) { .project { grid-template-columns: 1fr; } }
    @media (prefers-reduced-motion: reduce) { .project-status .dot { animation: none; } .player-icon, .player-play, .player-badge { transition: none; } }
    .project--moonlit { --sanctum-gold: #ff8fb3; --sanctum-wine: #3b1d7a; background: linear-gradient(160deg, #1d1038 0%, #120a26 60%, #2b0c2e 100%); }
    .project--grow { --sanctum-gold: #7ee2a8; --sanctum-wine: #14532d; background: linear-gradient(160deg, #0d2418 0%, #0a1a20 60%, #14261a 100%); border-color: #1f4d3a; }
    .project--grow .player { border-color: #1f7a4d; box-shadow: 0 0 0 4px #06120c, 0 24px 60px -24px rgba(46, 204, 113, .45); }
    .project-head { display: flex; align-items: center; gap: .9rem; margin-top: .8rem; }
    .project-head .project-title { margin-top: 0; }
    .project-icon { width: 72px; height: 72px; border-radius: 14px; border: 2px solid #4c2c95; flex: none; }
    .project-cta { margin-top: 1.1rem; }
    .game-cover { display: block; width: 100%; height: auto; aspect-ratio: 16 / 9; object-fit: cover; margin-top: .8rem; border: 2px solid #2d1d4f; border-radius: 4px; }
    .game-badges { display: grid; grid-template-columns: repeat(8, 1fr); gap: .5rem; margin-top: .8rem; }
    .game-gallery { display: grid; grid-template-columns: repeat(4, 1fr); gap: .5rem; margin-top: .5rem; }
    .game-gallery img { width: 100%; height: auto; aspect-ratio: 1; object-fit: cover; border-radius: 12px; border: 2px solid #1f4d3a; background: #0a1a20; }
    .game-gallery .game-gallery-wide { grid-column: span 4; aspect-ratio: 16 / 9; }
    .game-badges img { width: 100%; height: auto; aspect-ratio: 1; border-radius: 12px; border: 2px solid #1f4d3a; background: #0a1a20; }
    .socials-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; margin-top: 1.75rem; }
    @media (max-width: 820px) { .socials-grid { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 480px) { .socials-grid { grid-template-columns: 1fr; } }
    .social-card { display: flex; align-items: center; gap: .9rem; padding: 1.1rem 1.25rem; background: #160d29; border: 2px solid #2d1d4f; border-radius: 4px; box-shadow: 6px 6px 0 #05020a; color: #fff; text-decoration: none; transition: transform .15s, border-color .15s; }
    .social-card:hover, .social-card:focus-visible { transform: translate(-2px, -2px); border-color: var(--violet); }
    .social-card strong { font-family: var(--font-title); font-size: 1.1rem; font-weight: 800; }
    .social-card .social-text { display: grid; gap: .15rem; }
    .social-card .social-text span { color: var(--muted); font-family: var(--font-mono); font-size: .85rem; }
    .social-icon { display: grid; place-items: center; flex: 0 0 auto; width: 44px; height: 44px; border-radius: 12px; background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.12); }
    .social-icon svg { width: 24px; height: 24px; }
    .social-icon--instagram { color: #ff5c8a; } .social-icon--tiktok { color: #7df9ff; } .social-icon--youtube { color: #ff4d4d; }
    .social-icon--facebook { color: #5b9dff; } .social-icon--discord { color: #8b9dff; } .social-icon--roblox { color: #d7d7e0; }
    .join { margin-top: 1.5rem; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1.25rem; padding: clamp(1.5rem, 4vw, 2.5rem); border-radius: 6px;
      background: linear-gradient(120deg, #3b1d7a, #1c0f38); border: 2px solid #4c2c95; box-shadow: 8px 8px 0 #05020a; }
    .join p { color: #e4dafb; max-width: 60ch; }
    .join .hero-actions { margin: 0; }
    .meet { display: grid; grid-template-columns: 1fr auto; gap: 2rem; align-items: center; }
    .meet p { color: var(--muted); max-width: 60ch; margin-top: .6rem; }
    .meet .stickers { margin-top: 1.25rem; justify-content: flex-start; }
    .meet .pixel { width: 150px; image-rendering: pixelated; }
    @media (max-width: 700px) { .meet { grid-template-columns: 1fr; text-align: center; } .meet .pixel { margin-inline: auto; grid-row: 1; } .meet .stickers { justify-content: center; } .meet p { margin-inline: auto; } }
    .stats { margin-top: 1rem; }
    .stats ul { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; list-style: none; padding: 0; margin: 0; }
    .stats li { display: grid; gap: .2rem; padding: 1.1rem 1.25rem; background: #160d29; border: 2px solid #2d1d4f; border-left: 6px solid var(--pink); border-radius: 4px; box-shadow: 6px 6px 0 #05020a; }
    .stats strong { font-family: var(--font-title); font-size: clamp(1.6rem, 3vw, 2.2rem); font-weight: 900; color: #fff; text-shadow: 3px 3px 0 #2a1650; }
    .stats span { color: var(--muted); font-family: var(--font-mono); font-size: .82rem; }
    @media (max-width: 820px) { .stats ul { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 420px) { .stats ul { grid-template-columns: 1fr; } }
    .catalog { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; margin-top: 1.75rem; }
    @media (max-width: 900px) { .catalog { grid-template-columns: 1fr; } }
    .catalog-card { display: flex; align-items: center; gap: 1rem; padding: 1rem 1.1rem; background: #160d29; border: 2px solid #2d1d4f; border-radius: 4px; box-shadow: 6px 6px 0 #05020a; color: #fff; text-decoration: none; transition: transform .15s, border-color .15s; }
    .catalog-card:hover, .catalog-card:focus-visible { transform: translate(-2px, -2px); border-color: var(--pink); }
    .catalog-card img { width: 64px; height: 64px; flex: none; object-fit: cover; border-radius: 12px; border: 2px solid #4c2c95; }
    .catalog-card--grow img { border-color: #1f7a4d; }
    .catalog-text { display: grid; gap: .2rem; min-width: 0; }
    .catalog-text strong { font-family: var(--font-title); font-size: 1.05rem; font-weight: 800; }
    .catalog-status { color: var(--pink-soft); font-family: var(--font-mono); font-size: .75rem; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
    .catalog-card--grow .catalog-status { color: #7ee2a8; }
    .catalog-card--sanctum .catalog-status { color: #e3c27a; }
    .catalog-tags { color: var(--muted); font-size: .85rem; }
    .catalog-arrow { margin-left: auto; color: var(--violet-soft); font-weight: 900; }
    .faq-list { display: grid; gap: .8rem; margin-top: 1.75rem; }
    .faq-item { background: #160d29; border: 2px solid #2d1d4f; border-radius: 4px; box-shadow: 6px 6px 0 #05020a; padding: 0 1.25rem; }
    .faq-item summary { cursor: pointer; padding: 1.05rem 0; font-family: var(--font-title); font-weight: 800; color: #fff; }
    .faq-item summary::marker { color: var(--pink); }
    .faq-item p { color: var(--muted); padding-bottom: 1.15rem; max-width: 78ch; line-height: 1.65; }
    @media (prefers-reduced-motion: reduce) { .catalog-card { transition: none; } }
  </style>
</head>
<body>
  <a class="skip-link" href="#content">${escapeHtml(c.skip)}</a>
  <div class="sky" aria-hidden="true"><span class="glow glow--violet"></span></div>

  <header class="site-header">
    <div class="wrap">
      <a class="brand devs-brand" href="${meta.path}">
        <img src="/assets/brand/pyxie-devs-logo.svg?v=4" width="110" height="37" alt="Pyxie Devs" />
      </a>
      <nav class="nav" aria-label="${escapeHtml(c.navLabel)}">
        <a class="nav-link" href="#games">${escapeHtml(c.navGames)}</a>
        <a class="nav-link" href="#what">${escapeHtml(c.navWhat)}</a>
        <a class="nav-link" href="#socials">${escapeHtml(c.navSocials)}</a>
        <a class="nav-link" href="#faq">${escapeHtml(c.navFaq)}</a>
        <a class="nav-link" href="#join">${escapeHtml(c.navJoin)}</a>
        <span class="lang-switch" role="group" aria-label="${escapeHtml(c.langLabel)}">${langSwitch}</span>
      </nav>
    </div>
  </header>

  <main id="content">
    <section class="wrap hero">
      <div>
        <img class="hero-logo" src="/assets/brand/pyxie-devs-logo.svg?v=4" width="684" height="232" alt="${escapeHtml(c.logoAlt)}" />
        <span class="eyebrow">${escapeHtml(c.eyebrow)}</span>
        <h1>${c.h1}</h1>
        <p class="lead">${escapeHtml(c.lead)}</p>
        <div class="hero-actions">
          ${heroCtas}
        </div>
      </div>
      <figure class="mascot" style="margin:0">
        <p class="bubble">${escapeHtml(c.bubble)}</p>
        <picture>
          <source srcset="/assets/brand/pyxie-hero.webp" type="image/webp" />
          <img src="/assets/brand/pyxie-hero.png" width="256" height="320" fetchpriority="high" alt="${escapeHtml(c.heroAlt)}" />
        </picture>
      </figure>
    </section>

    ${renderStats(c)}

    <section class="wrap section" id="games" aria-labelledby="gamesTitle">
      <h2 id="gamesTitle">${escapeHtml(c.gamesTitle)}</h2>
      <p class="sub">${escapeHtml(c.gamesLead)}</p>
      ${renderCatalog(c)}${renderGames(c)}
    </section>

    <section class="wrap section" id="what" aria-labelledby="whatTitle">
      <h2 id="whatTitle">${escapeHtml(c.whatTitle)}</h2>
      <p class="sub">${escapeHtml(c.whatLead)}</p>
      <div class="pgrid">${cards}
      </div>
    </section>

    <section class="wrap section" id="socials" aria-labelledby="socialsTitle">
      <h2 id="socialsTitle">${escapeHtml(c.socialsTitle)}</h2>
      <p class="sub">${escapeHtml(c.socialsLead)}</p>
      ${renderSocials(c, links, from)}
    </section>

    <section class="wrap section" id="faq" aria-labelledby="faqTitle">
      <h2 id="faqTitle">${escapeHtml(c.faqTitle)}</h2>
      <p class="sub">${escapeHtml(c.faqLead)}</p>
      <div class="faq-list">${renderFaq(c)}
      </div>
    </section>

    <section class="wrap section" id="join" aria-labelledby="joinTitle">
      <h2 id="joinTitle">${escapeHtml(c.joinTitle)}</h2>
      <div class="join reveal">
        <p>${escapeHtml(c.joinText)}</p>
        <div class="hero-actions">
          ${ctas}
        </div>
      </div>
    </section>

    <section class="wrap section meet reveal" aria-labelledby="meetTitle">
      <div>
        <h2 id="meetTitle">${escapeHtml(c.mascotTitle)}</h2>
        <p>${escapeHtml(c.mascotText)}</p>
        <div class="stickers">
          ${stickers}
        </div>
      </div>
      <img class="pixel" src="/assets/pyxie/pyxie_pixelart.png" width="166" height="166" alt="${escapeHtml(c.stickers[0])}" loading="lazy" />
    </section>
  </main>

  <footer class="site-footer">
    <div class="wrap">
      <p>© ${new Date().getFullYear()} Pyxie Devs. ${escapeHtml(c.footer)} <a href="/">Pyxie Portal</a></p>
      <span class="lang-switch" role="group" aria-label="${escapeHtml(c.langLabel)}">${langSwitch}</span>
    </div>
  </footer>

  <script>
    (function () {
      document.documentElement.classList.add('js');
      var items = document.querySelectorAll('.reveal');
      if (!('IntersectionObserver' in window)) { items.forEach(function (el) { el.classList.add('is-in'); }); return; }
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
      }, { threshold: 0.12 });
      items.forEach(function (el) { io.observe(el); });
    })();
    // Player do trailer: sem JS, o vídeo fica com os controles nativos; com JS, a capa vira um botão grande.
    (function () {
      document.querySelectorAll('[data-player]').forEach(function (player) {
        var video = player.querySelector('video');
        var play = player.querySelector('[data-play]');
        if (!video || !play) return;
        var title = play.querySelector('strong');
        var label = play.querySelector('[data-label]');
        var playText = title.textContent;
        video.controls = false;
        function idle(text) {
          video.controls = false;
          title.textContent = text;
          player.classList.remove('is-playing');
        }
        play.addEventListener('click', function () {
          player.classList.add('is-playing');
          video.controls = true;
          var p = video.play();
          if (p && p.catch) p.catch(function () { idle(playText); });
          video.focus();
        });
        video.addEventListener('ended', function () { idle(play.dataset.replay); play.focus(); });
        var picks = player.parentNode.querySelectorAll('.trailer-pick');
        picks.forEach(function (pick) {
          pick.addEventListener('click', function () {
            picks.forEach(function (b) { b.setAttribute('aria-pressed', String(b === pick)); });
            video.pause();
            video.poster = pick.dataset.poster;
            video.querySelector('source').src = pick.dataset.src;
            video.load();
            label.textContent = pick.dataset.label;
            play.setAttribute('aria-label', playText + ': ' + pick.dataset.title);
            idle(playText);
          });
        });
      });
    })();
  </script>
</body>
</html>`;
}

module.exports = { renderDevsPage, langFromPath, LANGS, COPY, DEFAULT_LANG, urlFor };
