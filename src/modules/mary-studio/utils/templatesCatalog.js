/**
 * Modelos prontos da lojinha de Robux (servidores com o extra `lojinha`), em PT e EN.
 * O idioma segue o do servidor; o nome da loja entra pela variável {loja}, que o estúdio preenche
 * com o nome salvo no painel (antes os modelos diziam "Mary Store" em todo servidor).
 */

const GUIDE_IMAGE = 'https://images.unsplash.com/photo-1614680376593-902f749f7ffc?w=800&auto=format&fit=crop&q=80';
const PRICES_IMAGE = 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=800&auto=format&fit=crop&q=80';

const TEMPLATES = [
  {
    id: 'vitrine_principal',
    category: 'vitrine',
    pt: {
      name: '🎀 Vitrine principal (com 2 botões de imagem)',
      description: 'Boas-vindas da loja com os botões de como criar a Gamepass, tabela de preços e compra.',
      data: {
        content: '✨ Bem-vindo(a) à nossa lojinha de Robux!',
        embed: {
          title: '🎀 {loja}',
          description: [
            'Robux com entrega rápida, segurança e atendimento de verdade.',
            '',
            '📦 **Status da loja:** {status_loja}',
            '💎 **Estoque:** `{estoque}`',
            '💰 **Cotação:** `{preco_1k}`',
            '',
            '### 📌 Como funciona',
            '> Você cria uma Gamepass no valor que a calculadora indicar e nós compramos.',
            '> O Roblox libera os Robux na sua conta no prazo padrão de 5 dias.',
            '',
            '-# 👇 Use os botões abaixo para ver os guias ou fazer seu pedido.',
          ].join('\n'),
          color: '#ec4899',
          imageUrl: '',
          thumbnailUrl: '',
          footerText: '{loja} • PIX • Entrega garantida',
          footerIconUrl: '',
          showTimestamp: true,
          fields: [
            { name: '⚡ Entrega rápida', value: 'Depois do PIX confirmado, compramos sua Gamepass em poucos minutos.', inline: true },
            { name: '🛡️ Seguro', value: 'Método oficial, sem risco para a sua conta do Roblox.', inline: true },
          ],
        },
        buttons: [
          {
            id: 'btn_como_criar',
            label: 'Como criar a Gamepass',
            emoji: '📘',
            style: 'Primary',
            actionType: 'image_response',
            responseEphemeral: true,
            responseText: '### 📸 Como criar sua Gamepass\n1. Acesse https://create.roblox.com/dashboard/creations\n2. Abra seu jogo padrão ➔ Passes ➔ Criar passe\n3. Coloque o valor que a calculadora indicar (com os 30%) e marque "À venda"!',
            responseImageUrl: GUIDE_IMAGE,
            subButtons: [
              { id: 'btn_sub_calc', label: 'Calcular meus 30%', emoji: '🧮', style: 'Success', actionType: 'calculator' },
              { id: 'btn_sub_buy', label: 'Quero comprar', emoji: '🛒', style: 'Primary', actionType: 'ticket' },
            ],
          },
          {
            id: 'btn_tabela_precos',
            label: 'Tabela de preços',
            emoji: '💰',
            style: 'Secondary',
            actionType: 'image_response',
            responseEphemeral: true,
            responseText: '💎 **Confira nossos pacotes de hoje:**',
            responseImageUrl: PRICES_IMAGE,
            subButtons: [
              { id: 'btn_sub_buy_2', label: 'Abrir pedido', emoji: '🛒', style: 'Success', actionType: 'ticket' },
            ],
          },
          { id: 'btn_calc_roblox', label: 'Calculadora 30%', emoji: '🧮', style: 'Success', actionType: 'calculator' },
          { id: 'btn_comprar_ticket', label: 'Comprar Robux', emoji: '🛒', style: 'Danger', actionType: 'ticket' },
        ],
      },
    },
    en: {
      name: '🎀 Main storefront (with 2 image buttons)',
      description: 'Shop welcome with buttons for how to create the Gamepass, the price list and buying.',
      data: {
        content: '✨ Welcome to our Robux shop!',
        embed: {
          title: '🎀 {loja}',
          description: [
            'Robux with fast delivery, safety and real support.',
            '',
            '📦 **Shop status:** {status_loja}',
            '💎 **Stock:** `{estoque}`',
            '💰 **Rate:** `{preco_1k}`',
            '',
            '### 📌 How it works',
            '> You create a Gamepass for the amount the calculator shows and we buy it.',
            '> Roblox releases the Robux to your account within the standard 5 days.',
            '',
            '-# 👇 Use the buttons below to see the guides or place your order.',
          ].join('\n'),
          color: '#ec4899',
          imageUrl: '',
          thumbnailUrl: '',
          footerText: '{loja} • PIX • Guaranteed delivery',
          footerIconUrl: '',
          showTimestamp: true,
          fields: [
            { name: '⚡ Fast delivery', value: 'Once the PIX is confirmed, we buy your Gamepass within minutes.', inline: true },
            { name: '🛡️ Safe', value: 'Official method, no risk to your Roblox account.', inline: true },
          ],
        },
        buttons: [
          {
            id: 'btn_como_criar',
            label: 'How to create the Gamepass',
            emoji: '📘',
            style: 'Primary',
            actionType: 'image_response',
            responseEphemeral: true,
            responseText: '### 📸 How to create your Gamepass\n1. Go to https://create.roblox.com/dashboard/creations\n2. Open your default game ➔ Passes ➔ Create a pass\n3. Set the amount the calculator shows (with the 30%) and tick "On sale"!',
            responseImageUrl: GUIDE_IMAGE,
            subButtons: [
              { id: 'btn_sub_calc', label: 'Calculate my 30%', emoji: '🧮', style: 'Success', actionType: 'calculator' },
              { id: 'btn_sub_buy', label: 'I want to buy', emoji: '🛒', style: 'Primary', actionType: 'ticket' },
            ],
          },
          {
            id: 'btn_tabela_precos',
            label: 'Price list',
            emoji: '💰',
            style: 'Secondary',
            actionType: 'image_response',
            responseEphemeral: true,
            responseText: '💎 **Check out today\'s packages:**',
            responseImageUrl: PRICES_IMAGE,
            subButtons: [
              { id: 'btn_sub_buy_2', label: 'Open an order', emoji: '🛒', style: 'Success', actionType: 'ticket' },
            ],
          },
          { id: 'btn_calc_roblox', label: '30% calculator', emoji: '🧮', style: 'Success', actionType: 'calculator' },
          { id: 'btn_comprar_ticket', label: 'Buy Robux', emoji: '🛒', style: 'Danger', actionType: 'ticket' },
        ],
      },
    },
  },
  {
    id: 'anuncio_estoque',
    category: 'anuncios',
    pt: {
      name: '💎 Aviso de reposição de estoque',
      description: 'Avisa os membros quando chega um lote novo de Robux.',
      data: {
        content: '🚨 **Estoque de Robux reabastecido!**',
        embed: {
          title: '✨ Estoque reposto',
          description: [
            'Acabamos de repor uma remessa de Robux pronta para entrega.',
            '',
            '📦 **Estoque:** `{estoque}`',
            '💵 **Preço:** `{preco_1k}`',
            '',
            '-# ⏳ Costuma acabar rápido. Use o botão abaixo para abrir seu pedido.',
          ].join('\n'),
          color: '#38bdf8',
          footerText: '{loja} • Enquanto durar o estoque',
          showTimestamp: true,
          fields: [],
        },
        buttons: [
          { id: 'btn_estoque_comprar', label: 'Comprar agora', emoji: '🛒', style: 'Success', actionType: 'ticket' },
          { id: 'btn_estoque_calc', label: 'Calcular valor', emoji: '🧮', style: 'Secondary', actionType: 'calculator' },
        ],
      },
    },
    en: {
      name: '💎 Stock restock notice',
      description: 'Lets members know when a new batch of Robux arrives.',
      data: {
        content: '🚨 **Robux stock restocked!**',
        embed: {
          title: '✨ Stock restocked',
          description: [
            'We just restocked a batch of Robux ready for delivery.',
            '',
            '📦 **Stock:** `{estoque}`',
            '💵 **Price:** `{preco_1k}`',
            '',
            '-# ⏳ It usually goes fast. Use the button below to open your order.',
          ].join('\n'),
          color: '#38bdf8',
          footerText: '{loja} • While stock lasts',
          showTimestamp: true,
          fields: [],
        },
        buttons: [
          { id: 'btn_estoque_comprar', label: 'Buy now', emoji: '🛒', style: 'Success', actionType: 'ticket' },
          { id: 'btn_estoque_calc', label: 'Calculate price', emoji: '🧮', style: 'Secondary', actionType: 'calculator' },
        ],
      },
    },
  },
  {
    id: 'guia_gamepass_grupo',
    category: 'guias',
    pt: {
      name: '📖 Guia: a taxa de 30% e os 5 dias',
      description: 'Explica a taxa de 30% do Roblox e os 5 dias de pendência.',
      data: {
        content: '',
        embed: {
          title: '📖 Como você recebe os Robux',
          description: [
            'Veja como funciona o processo oficial:',
            '',
            '### 🔸 A taxa de 30% do Roblox',
            '> Quando alguém compra uma Gamepass sua, o Roblox fica com 30% do valor.',
            '> *Exemplo:* para receber **`1.000` Robux limpos**, a Gamepass deve custar **`1.429` Robux**. Nós pagamos os `1.429`!',
            '',
            '### 🔸 Quando os Robux caem na conta',
            '> Assim que compramos sua Gamepass, o Roblox deixa o saldo como **pendente**.',
            '> O prazo do Roblox para liberar é de **5 dias corridos**.',
            '> Acompanhe em [roblox.com/transactions](https://www.roblox.com/transactions).',
          ].join('\n'),
          color: '#a855f7',
          footerText: '{loja} • Dúvidas? Abra um ticket!',
          showTimestamp: true,
          fields: [],
        },
        buttons: [
          { id: 'btn_guia_calc', label: 'Testar a calculadora', emoji: '🧮', style: 'Primary', actionType: 'calculator' },
          { id: 'btn_guia_duvidas', label: 'Tirar dúvidas', emoji: '💬', style: 'Secondary', actionType: 'ticket' },
        ],
      },
    },
    en: {
      name: '📖 Guide: the 30% fee and the 5 days',
      description: 'Explains the Roblox 30% fee and the 5 pending days.',
      data: {
        content: '',
        embed: {
          title: '📖 How you get the Robux',
          description: [
            'Here is how the official process works:',
            '',
            '### 🔸 The Roblox 30% fee',
            '> When someone buys your Gamepass, Roblox keeps 30% of the amount.',
            '> *Example:* to receive **`1,000` clean Robux**, the Gamepass must cost **`1,429` Robux**. We pay the `1,429`!',
            '',
            '### 🔸 When the Robux reach your account',
            '> Once we buy your Gamepass, Roblox marks the balance as **pending**.',
            '> Roblox takes **5 days** to release it.',
            '> Track it at [roblox.com/transactions](https://www.roblox.com/transactions).',
          ].join('\n'),
          color: '#a855f7',
          footerText: '{loja} • Questions? Open a ticket!',
          showTimestamp: true,
          fields: [],
        },
        buttons: [
          { id: 'btn_guia_calc', label: 'Try the calculator', emoji: '🧮', style: 'Primary', actionType: 'calculator' },
          { id: 'btn_guia_duvidas', label: 'Ask a question', emoji: '💬', style: 'Secondary', actionType: 'ticket' },
        ],
      },
    },
  },
  {
    id: 'termos_compra',
    category: 'termos',
    pt: {
      name: '🛡️ Termos de compra',
      description: 'Regras de compra que protegem a loja de disputas e golpes.',
      data: {
        content: '',
        embed: {
          title: '🛡️ Termos de compra',
          description: [
            'Ao comprar na nossa loja, você concorda com estes termos:',
            '',
            '1. **Pagamento:** aceitamos só PIX. O envio começa assim que o pagamento cai.',
            '2. **Gamepass certa:** quem compra cria a Gamepass no valor informado e desativa os preços regionais.',
            '3. **Pendência do Roblox:** não controlamos o prazo de pendência do Roblox (em geral 5 dias).',
            '4. **Comprovante:** sempre enviamos o print da compra com o seu nick na tela.',
          ].join('\n'),
          color: '#10b981',
          footerText: '{loja} • Segurança e transparência',
          showTimestamp: true,
          fields: [],
        },
        buttons: [
          { id: 'btn_concordo_comprar', label: 'Concordo e quero comprar', emoji: '✅', style: 'Success', actionType: 'ticket' },
        ],
      },
    },
    en: {
      name: '🛡️ Purchase terms',
      description: 'Purchase rules that protect the shop from disputes and scams.',
      data: {
        content: '',
        embed: {
          title: '🛡️ Purchase terms',
          description: [
            'By buying from our shop, you agree to these terms:',
            '',
            '1. **Payment:** we only accept PIX. Delivery starts as soon as the payment clears.',
            '2. **Correct Gamepass:** the buyer creates the Gamepass for the given amount and turns off regional pricing.',
            '3. **Roblox pending time:** we don\'t control Roblox\'s pending period (usually 5 days).',
            '4. **Proof:** we always send a screenshot of the purchase with your username on screen.',
          ].join('\n'),
          color: '#10b981',
          footerText: '{loja} • Safety and transparency',
          showTimestamp: true,
          fields: [],
        },
        buttons: [
          { id: 'btn_concordo_comprar', label: 'I agree and want to buy', emoji: '✅', style: 'Success', actionType: 'ticket' },
        ],
      },
    },
  },
  {
    id: 'painel_ticket',
    category: 'tickets',
    pt: {
      name: '🎫 Painel de atendimento e compras',
      description: 'Card para os clientes abrirem salas privadas de compra e suporte.',
      data: {
        content: '',
        embed: {
          title: '🎫 Atendimento e pedidos',
          description: [
            'Pronto(a) para fazer seu pedido de Robux?',
            '',
            'Clique no botão abaixo para abrir sua sala privada de compra.',
            'A equipe responde rapidinho com os dados do PIX e tira suas dúvidas.',
            '',
            '🕒 **Horário de atendimento:** `09:00` às `23:00`',
          ].join('\n'),
          color: '#f59e0b',
          footerText: '{loja} • Atendimento',
          showTimestamp: true,
          fields: [],
        },
        buttons: [
          { id: 'btn_open_ticket', label: 'Abrir ticket de compra', emoji: '🎫', style: 'Primary', actionType: 'ticket' },
        ],
      },
    },
    en: {
      name: '🎫 Support and orders panel',
      description: 'Card for customers to open private purchase and support rooms.',
      data: {
        content: '',
        embed: {
          title: '🎫 Support and orders',
          description: [
            'Ready to place your Robux order?',
            '',
            'Click the button below to open your private purchase room.',
            'The team replies quickly with the PIX details and answers your questions.',
            '',
            '🕒 **Support hours:** `09:00` to `23:00`',
          ].join('\n'),
          color: '#f59e0b',
          footerText: '{loja} • Support',
          showTimestamp: true,
          fields: [],
        },
        buttons: [
          { id: 'btn_open_ticket', label: 'Open a purchase ticket', emoji: '🎫', style: 'Primary', actionType: 'ticket' },
        ],
      },
    },
  },
];

function localize(tpl, lang) {
  const body = tpl[lang === 'pt' ? 'pt' : 'en'];
  return { id: tpl.id, category: tpl.category, name: body.name, description: body.description, data: body.data };
}

function getAllTemplates(lang = 'pt') {
  return TEMPLATES.map((tpl) => localize(tpl, lang));
}

function getTemplateById(id, lang = 'pt') {
  const tpl = TEMPLATES.find((x) => x.id === id);
  return tpl ? localize(tpl, lang) : null;
}

module.exports = {
  TEMPLATES,
  getAllTemplates,
  getTemplateById,
};
