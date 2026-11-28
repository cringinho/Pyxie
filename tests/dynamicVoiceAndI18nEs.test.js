const assert = require('node:assert/strict');
const { getLanguage, setUserLanguage, t } = require('../src/utils/i18n');
const pyxieVoice = require('../src/services/pyxieVoice');
const { getServerVoteUrl } = require('../src/services/topgg');
const { setGuildSettings } = require('../src/services/database');
const dynamicVoice = require('../src/modules/dynamic-voice');

async function run() {
  // 1. Idioma pessoal sobrescreve idioma do servidor (ex.: usuário ES em servidor EN como Pyxie Devs)
  const testUserId = '999000111222333444';
  const foreignGuildId = '1564375898851909653';
  setUserLanguage(testUserId, 'auto');
  assert.equal(getLanguage({ guildId: foreignGuildId, user: { id: testUserId } }), 'en');

  setUserLanguage(testUserId, 'es');
  assert.equal(getLanguage({ guildId: foreignGuildId, user: { id: testUserId } }), 'es');
  assert.ok(t('partnerships.autoReplyTitle', { guildId: foreignGuildId, user: { id: testUserId } }).includes('alianza'));

  // 2. Personalidade tsundere em espanhol (pyxieVoice fallback)
  const esVoice = await pyxieVoice.line('daily', { nickname: 'Lê', userId: testUserId }, { inCringelandia: false, lang: 'es' });
  assert.equal(esVoice.source, 'fallback');
  assert.ok(esVoice.text.length > 10 && esVoice.text.includes('Lê'));

  // Limpa preferência do usuário de teste
  setUserLanguage(testUserId, 'auto');
  assert.equal(getLanguage({ guildId: foreignGuildId, user: { id: testUserId } }), 'en');

  // 3. Top.gg apenas por servidor/comunidade (nunca perfil privado do bot)
  const fakeGuild = '999888777666555444';
  assert.equal(getServerVoteUrl(fakeGuild), null, 'servidor sem cadastro Top.gg retorna null');
  setGuildSettings(fakeGuild, { topggServerUrl: 'https://top.gg/servers/999888777666555444/vote' });
  assert.equal(getServerVoteUrl(fakeGuild), 'https://top.gg/servers/999888777666555444/vote');
  setGuildSettings(fakeGuild, { topggServerUrl: '' });

  // 4. Calls dinâmicas (Join-to-Create cria e limpa quando vazia)
  dynamicVoice.setGuildDynamicVoiceConfig(fakeGuild, {
    enabled: true,
    hubChannelId: 'hub-1',
    nameTemplate: '🔊 {user}',
    userLimit: 6,
  });

  let createdSpec = null;
  let movedTo = null;
  let deleted = false;
  const fakeTempChannel = {
    id: 'temp-1',
    members: { filter: () => ({ size: 0 }) },
    async delete() {
      deleted = true;
    },
  };
  const fakeGuildObj = {
    id: fakeGuild,
    channels: {
      async create(spec) {
        createdSpec = spec;
        return fakeTempChannel;
      },
    },
  };
  const fakeMember = {
    id: 'user-1',
    displayName: 'Lê',
    user: { bot: false },
    voice: {
      async setChannel(ch) {
        movedTo = ch.id;
      },
    },
  };

  await dynamicVoice.handleVoiceStateUpdate(
    { guild: fakeGuildObj, channelId: null, channel: null },
    { guild: fakeGuildObj, channelId: 'hub-1', channel: { id: 'hub-1', parentId: 'cat-1' }, member: fakeMember }
  );
  assert.ok(createdSpec, 'deve criar canal temporário ao entrar no hub');
  assert.equal(createdSpec.name, '🔊 Lê');
  assert.equal(createdSpec.userLimit, 6);
  assert.equal(movedTo, 'temp-1');

  await dynamicVoice.handleVoiceStateUpdate(
    { guild: fakeGuildObj, channelId: 'temp-1', channel: fakeTempChannel },
    { guild: fakeGuildObj, channelId: null, channel: null, member: fakeMember }
  );
  assert.equal(deleted, true, 'canal temporário vazio deve ser apagado automaticamente');

  console.log('✅ dynamicVoice, i18n ES/pessoal e Top.gg por servidor verificados!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
