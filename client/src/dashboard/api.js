// Chamadas à API do painel. Pedidos que mudam algo levam o cabeçalho X-Pyxie-Panel (proteção CSRF).
export class ApiError extends Error {
  constructor(code, status, data = {}) {
    super(code);
    this.code = code;
    this.status = status;
    this.data = data;
  }
}

export async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(method !== 'GET' ? { 'X-Pyxie-Panel': '1' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = {};
  let parsed = false;
  try {
    data = await res.json();
    parsed = true;
  } catch (_) {}
  if (!res.ok || data.success === false) {
    // Bloqueio por plano traz o plano exigido no corpo: a tela usa isso para abrir o
    // paywall em vez do erro genérico (o backend continua recusando de verdade).
    const code =
      res.status === 403 && data.error === 'plan_required'
        ? `plan_required:${data.requiredPlan || 'premium'}`
        : data.error || `http_${res.status}`;
    // Login vencido com o painel aberto: avisa a casca do painel, que mostra "Sua sessão
    // expirou" com o botão de entrar de novo (Q111), em vez de erro técnico em cada tela.
    if (res.status === 401) {
      try {
        window.dispatchEvent(new CustomEvent('pyxie:session-expired'));
      } catch (_) {}
    }
    throw new ApiError(code, res.status, data);
  }
  // 200 sem JSON (proxy devolvendo HTML, deploy pela metade): erro explícito, nunca
  // um objeto vazio que estoura a tela do painel.
  if (!parsed) throw new ApiError('bad_response', res.status, {});
  return data;
}

export const api = {
  appeals: () => request('/api/dashboard/appeals'),
  sendAppeal: (guildId, text) => request(`/api/dashboard/appeals/${guildId}`, { method: 'POST', body: { text } }),
  me: () => request('/api/dashboard/me'),
  logout: () => request('/auth/logout', { method: 'POST' }),
  guild: (id) => request(`/api/dashboard/guilds/${id}`),
  channels: (id) => request(`/api/dashboard/guilds/${id}/channels`),
  roles: (id) => request(`/api/dashboard/guilds/${id}/roles`),
  lookupMembers: (id, ids) => request(`/api/dashboard/guilds/${id}/members/lookup?ids=${encodeURIComponent([...new Set(ids)].slice(0, 50).join(','))}`),
  features: (id) => request(`/api/dashboard/guilds/${id}/features`),
  saveFeatures: (id, body) => request(`/api/dashboard/guilds/${id}/features`, { method: 'PUT', body }),
  access: (id) => request(`/api/dashboard/guilds/${id}/access`),
  saveAccess: (id, body) => request(`/api/dashboard/guilds/${id}/access`, { method: 'PUT', body }),
  studioList: (id) => request(`/api/dashboard/guilds/${id}/studio`),
  studioEmojis: (id) => request(`/api/dashboard/guilds/${id}/studio-emojis`),
  studioGet: (id, msg) => request(`/api/dashboard/guilds/${id}/studio/${msg}`),
  studioSave: (id, msg, body) => request(`/api/dashboard/guilds/${id}/studio/${msg}`, { method: 'PUT', body }),
  studioDelete: (id, msg) => request(`/api/dashboard/guilds/${id}/studio/${msg}`, { method: 'DELETE' }),
  studioRestore: (id, msg, index) => request(`/api/dashboard/guilds/${id}/studio/${msg}/restore`, { method: 'POST', body: { index } }),
  studioSend: (id, msg, channelId) => request(`/api/dashboard/guilds/${id}/studio/${msg}/send`, { method: 'POST', body: { channelId } }),
  studioUpdateSent: (id, msg) => request(`/api/dashboard/guilds/${id}/studio/${msg}/update-sent`, { method: 'POST', body: {} }),
  studioPreview: (id, msg) => request(`/api/dashboard/guilds/${id}/studio/${msg}/preview`, { method: 'POST', body: {} }),
  partnershipDm: (id) => request(`/api/dashboard/guilds/${id}/partnership-dm`),
  savePartnershipDm: (id, body) => request(`/api/dashboard/guilds/${id}/partnership-dm`, { method: 'PUT', body }),
  guildCommands: (id) => request(`/api/dashboard/guilds/${id}/commands`),
  allCommands: () => request('/api/dashboard/global/commands'),
  emojiUsage: (id) => request(`/api/dashboard/guilds/${id}/emoji-usage`),
  campfire: (id) => request(`/api/dashboard/guilds/${id}/campfire`),
  saveCampfire: (id, body) => request(`/api/dashboard/guilds/${id}/campfire`, { method: 'PUT', body }),
  agenda: (id) => request(`/api/dashboard/guilds/${id}/agenda`),
  periodic: (id) => request(`/api/dashboard/guilds/${id}/periodic`),
  savePeriodic: (id, body) => request(`/api/dashboard/guilds/${id}/periodic`, { method: 'PUT', body }),
  welcome: (id) => request(`/api/dashboard/guilds/${id}/welcome`),
  saveWelcome: (id, body) => request(`/api/dashboard/guilds/${id}/welcome`, { method: 'PUT', body }),
  injections: (id) => request(`/api/dashboard/guilds/${id}/injections`),
  startInjection: (id, body) => request(`/api/dashboard/guilds/${id}/injections`, { method: 'POST', body }),
  injectionJob: (id, jobId) => request(`/api/dashboard/guilds/${id}/injections/jobs/${jobId}`),
  removeInjection: (id, injId, roles) => request(`/api/dashboard/guilds/${id}/injections/${injId}${roles ? '?roles=1' : ''}`, { method: 'DELETE' }),
  automations: (id) => request(`/api/dashboard/guilds/${id}/automations`),
  saveAutomation: (id, key, body) => request(`/api/dashboard/guilds/${id}/automations/${key}`, { method: 'PUT', body }),
  bulkAutomations: (id, body) => request(`/api/dashboard/guilds/${id}/automations/bulk`, { method: 'POST', body }),
  resetAutomationStats: (id, key = 'all') => request(`/api/dashboard/guilds/${id}/automations/${encodeURIComponent(key)}/reset-stats`, { method: 'POST', body: {} }),
  resetBumpState: (id) => request(`/api/dashboard/guilds/${id}/automations/bumpReminder/reset-state`, { method: 'POST', body: {} }),
  plan: (id) => request(`/api/dashboard/guilds/${id}/plan`),
  planCheckout: (id, body) => request(`/api/dashboard/guilds/${id}/plan/checkout`, { method: 'POST', body }),
  planCancel: (id) => request(`/api/dashboard/guilds/${id}/plan/cancel`, { method: 'POST', body: {} }),
  addons: (id) => request(`/api/dashboard/guilds/${id}/addons`),
  addonCheckout: (id, addonId, body) =>
    request(`/api/dashboard/guilds/${id}/addons/${encodeURIComponent(addonId)}/checkout`, { method: 'POST', body }),
  // Lojinha (extra `lojinha` ou zona Mary): produtos, painel do Discord e pedidos.
  storeProducts: (id) => request(`/api/dashboard/guilds/${id}/store/products`),
  storePanel: (id, channelId) => request(`/api/dashboard/guilds/${id}/store/panel`, { method: 'POST', body: { channelId } }),
  storeOrderFail: (id, orderId) => request(`/api/dashboard/guilds/${id}/store/orders/${encodeURIComponent(orderId)}/fail`, { method: 'POST', body: {} }),
  storeOrderConfirm: (id, orderId, payload = '') => request(`/api/dashboard/guilds/${id}/store/orders/${encodeURIComponent(orderId)}/confirm`, { method: 'POST', body: { payload } }),
  founder: () => request('/api/dashboard/global/founder'),
  refundPayment: (paymentId) => request('/api/dashboard/global/payments/refund', { method: 'POST', body: { paymentId } }),
  founderKey: (note) => request('/api/dashboard/global/founder/keys', { method: 'POST', body: { note } }),
  founderRedeem: (code, guildId) => request('/api/dashboard/global/founder/redeem', { method: 'POST', body: { code, guildId } }),
  founderRevoke: (guildId) => request('/api/dashboard/global/founder/revoke', { method: 'POST', body: { guildId } }),
  founderChecklist: (guildId, checklist) => request('/api/dashboard/global/founder/checklist', { method: 'POST', body: { guildId, checklist } }),
  activity: (id) => request(`/api/dashboard/guilds/${id}/activity`),
  botPermissions: (id) => request(`/api/dashboard/guilds/${id}/bot-permissions`),
  staleInvites: (id, days) => request(`/api/dashboard/guilds/${id}/invites/stale?days=${days}`),
  revokeInvites: (id, codes, days) => request(`/api/dashboard/guilds/${id}/invites/revoke`, { method: 'POST', body: { codes, days } }),
  security: (id) => request(`/api/dashboard/guilds/${id}/security`),
  saveSecurity: (id, body) => request(`/api/dashboard/guilds/${id}/security`, { method: 'PUT', body }),
  moderation: (id) => request(`/api/dashboard/guilds/${id}/moderation`),
  saveShield: (id, body) => request(`/api/dashboard/guilds/${id}/moderation/shield`, { method: 'PUT', body }),
  saveConflict: (id, body) => request(`/api/dashboard/guilds/${id}/moderation/conflict`, { method: 'PUT', body }),
  clearModerationIncidents: (id) => request(`/api/dashboard/guilds/${id}/moderation/incidents`, { method: 'DELETE' }),
  links: () => request('/api/dashboard/global/links'),
  addLink: (body) => request('/api/dashboard/global/links', { method: 'POST', body }),
  removeLink: (id) => request(`/api/dashboard/global/links/${id}`, { method: 'DELETE' }),
  testLink: (id) => request(`/api/dashboard/global/links/${id}/test`, { method: 'POST', body: {} }),
  community: (id) => request(`/api/dashboard/guilds/${id}/community`),
  saveCommunity: (id, body) => request(`/api/dashboard/guilds/${id}/community`, { method: 'PUT', body }),
  nitroPerks: (id) => request(`/api/dashboard/guilds/${id}/nitro-perks`),
  saveNitroPerks: (id, body) => request(`/api/dashboard/guilds/${id}/nitro-perks`, { method: 'PUT', body }),
  cleanupNitroPerks: (id) => request(`/api/dashboard/guilds/${id}/nitro-perks/cleanup`, { method: 'POST', body: {} }),
  assets: () => request('/api/dashboard/global/assets'),
  saveAsset: (body) => request('/api/dashboard/global/assets', { method: 'PUT', body }),
  embeds: (id) => request(`/api/dashboard/guilds/${id}/embeds`),
  saveEmbedsGlobal: (id, emojiSwaps) => request(`/api/dashboard/guilds/${id}/embeds-global`, { method: 'PUT', body: { emojiSwaps } }),
  embed: (id, key) => request(`/api/dashboard/guilds/${id}/embeds/${key}`),
  previewEmbed: (id, key, override) => request(`/api/dashboard/guilds/${id}/embeds/${key}/preview`, { method: 'POST', body: { override } }),
  saveEmbed: (id, key, override) => request(`/api/dashboard/guilds/${id}/embeds/${key}`, { method: 'PUT', body: { override } }),
  resetEmbed: (id, key) => request(`/api/dashboard/guilds/${id}/embeds/${key}`, { method: 'DELETE' }),
  updateSentEmbed: (id, key) => request(`/api/dashboard/guilds/${id}/embeds/${key}/update-sent`, { method: 'POST', body: {} }),
  publishColors: (id, channelId) => request(`/api/dashboard/guilds/${id}/colors/publish`, { method: 'POST', body: { channelId } }),
  servers: () => request('/api/dashboard/global/servers'),
  shopee: () => request('/api/admin/shopee'),
  shopeeAdd: (body) => request('/api/admin/shopee/add', { method: 'POST', body }),
  shopeePreview: (url) => request('/api/admin/shopee/preview-link', { method: 'POST', body: { url } }),
  shopeeToggle: (id, active) => request('/api/admin/shopee/toggle', { method: 'POST', body: { id, active } }),
  shopeeCheckAll: () => request('/api/admin/shopee/check', { method: 'POST', body: { checkAll: true } }),
  shopeeSyncImages: () => request('/api/admin/shopee/sync-all-images', { method: 'POST', body: {} }),
  shopeeSyncImage: (id) => request('/api/admin/shopee/sync-image', { method: 'POST', body: { id } }),
  shopeeDelete: (id) => request(`/api/admin/shopee/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  shopeeSaveFeedConfig: (body) => request('/api/admin/shopee/feed-config', { method: 'PUT', body }),
  shopeeSyncFeed: (body) => request('/api/admin/shopee/sync-feed', { method: 'POST', body }),
  shopeeClearFeed: () => request('/api/admin/shopee/feed-items', { method: 'DELETE' }),
  currencies: () => request('/api/admin/currencies'),
  saveCurrency: (currencyKey, emojiId) => request('/api/admin/currencies', { method: 'POST', body: { currencyKey, emojiId } }),
  embedSlots: () => request('/api/admin/embeds'),
  saveEmbedSlot: (embedId, slotKey, emojiId) => request('/api/admin/embeds/slot', { method: 'POST', body: { embedId, slotKey, emojiId } }),
  seasonalConfig: () => request('/api/admin/sazonal/config'),
  saveSeasonalConfig: (body) => request('/api/admin/sazonal/config', { method: 'POST', body }),
  seasonalDrops: () => request('/api/admin/sazonal/drops-info'),
  seasonalToggle: (active, broadcast) => request('/api/admin/sazonal/toggle', { method: 'POST', body: { active, broadcast } }),
  seasonalTrigger: (kind, body = {}) => request(`/api/admin/sazonal/trigger-${kind}`, { method: 'POST', body }),
  seasonalRestrictions: () => request('/api/admin/sazonal/restrictions'),
  seasonalRestrict: (action, body) => request(`/api/admin/sazonal/restrictions/${action}`, { method: 'POST', body }),
  seasonalReset: (userId) => request('/api/admin/sazonal/reset-user', { method: 'POST', body: { userId } }),
  partnershipConfig: () => request('/api/admin/modules/partnerships/config'),
  savePartnershipConfig: (body) => request('/api/admin/modules/partnerships/config', { method: 'POST', body }),
  partnerPostPanel: () => request('/api/admin/modules/partnerships/post-panel', { method: 'POST', body: {} }),
  partnerItems: () => request('/api/admin/modules/partnerships/items'),
  updatePartner: (id, body) => request(`/api/admin/modules/partnerships/items/${encodeURIComponent(id)}`, { method: 'PUT', body }),
  deletePartner: (id) => request(`/api/admin/modules/partnerships/items/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  blacklist: () => request('/api/admin/trust/blacklist'),
  redFlags: () => request('/api/dashboard/global/red-flags'),
  blockTarget: (body) => request('/api/admin/trust/blacklist', { method: 'POST', body }),
  unblockTarget: (body) => request('/api/admin/trust/unblacklist', { method: 'POST', body }),
  botConfig: () => request('/api/config'),
  saveEconomy: (minimum, maximum) => request('/api/config/economy', { method: 'POST', body: { minimum, maximum } }),
  museumArts: (page, q) => request(`/api/admin/modules/museum/arts?page=${page}&limit=24&q=${encodeURIComponent(q || '')}`),
  museumEdit: (id, body) => request(`/api/admin/modules/museum/art/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
  museumDelete: (id) => request(`/api/admin/modules/museum/art/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  museumHarvest: (limit) => request('/api/admin/modules/museum/harvester/trigger', { method: 'POST', body: { limit } }),
  health: () => request('/api/dashboard/global/health'),
  errors: (window) => request(`/api/dashboard/global/errors?window=${window}`),
  modules: () => request('/api/dashboard/global/modules'),
  moduleConfig: (id) => request(`/api/admin/modules/${encodeURIComponent(id)}/config`),
  saveModuleConfig: (id, body) => request(`/api/admin/modules/${encodeURIComponent(id)}/config`, { method: 'POST', body }),
  toggleModule: (id, enabled) => request(`/api/dashboard/global/modules/${id}/toggle`, { method: 'POST', body: { enabled } }),
  tickets: (id) => request(`/api/dashboard/guilds/${id}/tickets`),
  saveTickets: (id, body) => request(`/api/dashboard/guilds/${id}/tickets`, { method: 'PUT', body }),
  publishTickets: (id, repost) => request(`/api/dashboard/guilds/${id}/tickets/publish`, { method: 'POST', body: { repost } }),
  createTicketCategory: (id) => request(`/api/dashboard/guilds/${id}/tickets/category`, { method: 'POST' }),
  closeTicket: (id, ticketId) => request(`/api/dashboard/guilds/${id}/tickets/${encodeURIComponent(ticketId)}/close`, { method: 'POST' }),
  ticketsPreview: (id) => request(`/api/dashboard/guilds/${id}/tickets/preview`, { method: 'POST' }),
  myPrivacy: () => request('/api/dashboard/me/privacy'),
  eraseMyData: () => request('/api/dashboard/me/privacy', { method: 'DELETE', body: { confirm: true } }),
  diagnoseCommand: (id, cmd, query = '') => request(`/api/dashboard/guilds/${id}/commands/${encodeURIComponent(cmd)}/diagnose${query}`),
  commandPermissions: (id) => request(`/api/dashboard/guilds/${id}/command-permissions`),
  saveCommandPermissions: (id, rules) => request(`/api/dashboard/guilds/${id}/command-permissions`, { method: 'PUT', body: { rules } }),
  syncCommandMenu: (id) => request(`/api/dashboard/guilds/${id}/commands/sync-menu`, { method: 'POST', body: {} }),
  createRolePanelPreset: (id, body) => request(`/api/dashboard/guilds/${id}/studio-presets/role-panel`, { method: 'POST', body }),
  wellbeing: (id) => request(`/api/dashboard/guilds/${id}/wellbeing`),
  saveWellbeing: (id, body) => request(`/api/dashboard/guilds/${id}/wellbeing`, { method: 'PUT', body }),
  toggleEmergency: (id, body) => request(`/api/dashboard/guilds/${id}/security/emergency`, { method: 'POST', body }),
  publishVerification: (id) => request(`/api/dashboard/guilds/${id}/security/verification/publish`, { method: 'POST', body: {} }),
  saveWarningsConfig: (id, body) => request(`/api/dashboard/guilds/${id}/moderation/warnings-config`, { method: 'PUT', body }),
  updateModCase: (id, caseNumber, body) => request(`/api/dashboard/guilds/${id}/moderation/cases/${encodeURIComponent(caseNumber)}`, { method: 'PATCH', body }),
  voiceStatus: () => request('/api/dashboard/global/voice'),
  voiceGenerate: (body) => request('/api/dashboard/global/voice/generate', { method: 'POST', body }),
  voiceToggle: (id, active) => request(`/api/dashboard/global/voice/lines/${encodeURIComponent(id)}`, { method: 'PUT', body: { active } }),
  voiceEdit: (id, body) => request(`/api/dashboard/global/voice/lines/${encodeURIComponent(id)}`, { method: 'PUT', body }),
  voiceDelete: (id) => request(`/api/dashboard/global/voice/lines/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  hyperfokusQueue: (guildId) => request(`/api/dashboard/guilds/${guildId}/hyperfokus/queue`),
  hyperfokusArticles: (guildId, status = '') => request(`/api/dashboard/guilds/${guildId}/hyperfokus/articles${status ? `?status=${encodeURIComponent(status)}` : ''}`),
  hyperfokusArticle: (guildId, id) => request(`/api/dashboard/guilds/${guildId}/hyperfokus/articles/${encodeURIComponent(id)}`),
  hyperfokusSave: (guildId, id, body) => request(`/api/dashboard/guilds/${guildId}/hyperfokus/articles/${encodeURIComponent(id)}`, { method: 'PUT', body }),
  hyperfokusPublish: (guildId, id, body = {}) => request(`/api/dashboard/guilds/${guildId}/hyperfokus/articles/${encodeURIComponent(id)}/publish`, { method: 'POST', body }),
  hyperfokusReject: (guildId, id, reason) => request(`/api/dashboard/guilds/${guildId}/hyperfokus/articles/${encodeURIComponent(id)}/reject`, { method: 'POST', body: { reason } }),
  hyperfokusPins: (guildId) => request(`/api/dashboard/guilds/${guildId}/hyperfokus/pins`),
  hyperfokusTogglePin: (guildId, id) => request(`/api/dashboard/guilds/${guildId}/hyperfokus/pins/${encodeURIComponent(id)}/toggle`, { method: 'POST' }),
  hyperfokusDeletePin: (guildId, id) => request(`/api/dashboard/guilds/${guildId}/hyperfokus/pins/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  hyperfokusAnalytics: (guildId, days = 30, articleId = '') => request(`/api/dashboard/guilds/${guildId}/hyperfokus/analytics?days=${days}${articleId ? `&articleId=${encodeURIComponent(articleId)}` : ''}`),
  auditLogs: (guildId, limit = 50) => request(`/api/dashboard/guilds/${guildId}/audit-logs?limit=${limit}`),
  groqLogs: (guildId, limit = 50) => request(`/api/dashboard/guilds/${guildId}/groq-logs?limit=${limit}`),
  sanctumSync: (guildId) => request(`/api/dashboard/guilds/${guildId}/sanctum-sync`),
  saveSanctumSync: (guildId, body) => request(`/api/dashboard/guilds/${guildId}/sanctum-sync`, { method: 'PUT', body }),
  holidayEvents: (guildId) => request(`/api/dashboard/guilds/${guildId}/holiday-events`),
  saveHolidayConfig: (guildId, body) => request(`/api/dashboard/guilds/${guildId}/holiday-events/config`, { method: 'PUT', body }),
  adjustHolidayBalance: (guildId, body) => request(`/api/dashboard/guilds/${guildId}/holiday-events/christmas/balance`, { method: 'POST', body }),
  drawChristmasWinner: (guildId) => request(`/api/dashboard/guilds/${guildId}/holiday-events/christmas/draw`, { method: 'POST', body: {} }),
  addNewYearSubmission: (guildId, body) => request(`/api/dashboard/guilds/${guildId}/holiday-events/newyear/submissions`, { method: 'POST', body }),
  updateNewYearSubmission: (guildId, subId, body) => request(`/api/dashboard/guilds/${guildId}/holiday-events/newyear/submissions/${encodeURIComponent(subId)}`, { method: 'PATCH', body }),
  drawNewYearParticipant: (guildId) => request(`/api/dashboard/guilds/${guildId}/holiday-events/newyear/draw`, { method: 'POST', body: {} }),
  publishHolidayAnnouncement: (guildId, kind) => request(`/api/dashboard/guilds/${guildId}/holiday-events/publish`, { method: 'POST', body: { kind } }),
  openNewYearVoting: (guildId) => request(`/api/dashboard/guilds/${guildId}/holiday-events/newyear/voting/open`, { method: 'POST', body: {} }),
  closeNewYearVoting: (guildId) => request(`/api/dashboard/guilds/${guildId}/holiday-events/newyear/voting/close`, { method: 'POST', body: {} }),
  clearNewYearVotes: (guildId, subId) => request(`/api/dashboard/guilds/${guildId}/holiday-events/newyear/submissions/${encodeURIComponent(subId)}/clear-votes`, { method: 'POST', body: {} }),
  deleteHolidayTreeLetter: (guildId, ownerId, letterId) => request(`/api/dashboard/guilds/${guildId}/holiday-events/christmas/trees/${encodeURIComponent(ownerId)}/${encodeURIComponent(letterId)}`, { method: 'DELETE' }),
};
