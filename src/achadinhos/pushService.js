/**
 * Web Push nativo (VAPID local + `web-push`) com assinatura ilimitada e zero cota.
 * Disparo limitado a no máximo 1 broadcast por dia.
 */
const path = require('node:path');
const webpush = require('web-push');
const db = require('./database');
const { getBrazilTodayIso } = require('./seasonalCalendar');
const { readJson, writeJsonAtomic } = require('../utils/atomicJson');

function getVapidFilePath() {
  return path.join(db.getDataDir(), 'vapid.json');
}

function getSchedulerStatePath() {
  return path.join(db.getDataDir(), 'schedulerState.json');
}

function getVapidConfig() {
  const envPublic = String(process.env.ACHADINHOS_VAPID_PUBLIC_KEY || '').trim();
  const envPrivate = String(process.env.ACHADINHOS_VAPID_PRIVATE_KEY || '').trim();
  const subject = String(process.env.ACHADINHOS_VAPID_SUBJECT || 'mailto:contato@pyxie.com.br').trim();

  if (envPublic && envPrivate) {
    return { publicKey: envPublic, privateKey: envPrivate, subject };
  }

  const filePath = getVapidFilePath();
  const existing = readJson(filePath, null);
  if (existing && existing.publicKey && existing.privateKey) {
    return {
      publicKey: existing.publicKey,
      privateKey: existing.privateKey,
      subject: existing.subject || subject,
    };
  }

  const generated = webpush.generateVAPIDKeys();
  const saved = {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject,
    createdAt: new Date().toISOString(),
  };
  writeJsonAtomic(filePath, saved);
  return { publicKey: saved.publicKey, privateKey: saved.privateKey, subject: saved.subject };
}

function getPublicVapidKey() {
  return getVapidConfig().publicKey;
}

function isEligibleForPush(post) {
  if (!post) return false;
  return Number(post.discountPercent || 0) >= 25 || Boolean(post.isPromo);
}

async function dispatchPromoPushIfEligible(post, { sendNotificationImpl = null, now = new Date() } = {}) {
  if (!isEligibleForPush(post)) {
    return { sent: 0, skipped: true, reason: 'not_promo_or_low_discount' };
  }

  const todayBr = getBrazilTodayIso(now);
  const statePath = getSchedulerStatePath();
  const state = readJson(statePath, {});
  if (state.lastPushDateBr === todayBr) {
    return { sent: 0, skipped: true, reason: 'daily_push_limit_reached' };
  }

  const onlyUnder20Subscribers = Number(post.currentPrice) <= 20;
  const subs = db.listPushSubscriptions({ onlyUnder20Subscribers });
  if (!subs.length) {
    return { sent: 0, skipped: true, reason: 'no_subscribers' };
  }

  const vapid = getVapidConfig();
  if (!sendNotificationImpl) {
    webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);
  }
  const sender = sendNotificationImpl || ((sub, payload) => webpush.sendNotification(sub, payload));

  const baseUrl = String(process.env.PUBLIC_BASE_URL || 'https://pyxie.com.br').replace(/\/+$/, '');
  const priceFmt = `R$ ${Number(post.currentPrice).toFixed(2).replace('.', ',')}`;
  const discount = Number(post.discountPercent || 0);
  const body =
    discount >= 15
      ? `${post.name} por ${priceFmt} (-${Math.round(discount)}% OFF). Curadoria Pyxie.`
      : `${post.name} por ${priceFmt}. Confira os prós, contras e link verificado.`;

  const payload = JSON.stringify({
    title: post.seoTitle || post.editorialTitleH1 || 'Novo Achadinho em Promoção!',
    body,
    url: `${baseUrl}/achadinhos/${post.slug}`,
    icon: post.thumbPath ? `${baseUrl}${post.thumbPath}` : `${baseUrl}/assets/logo.png`,
    tag: `achadinhos-${todayBr}`,
  });

  let sent = 0;
  let removed = 0;
  const notifiedEndpoints = [];

  for (const sub of subs) {
    try {
      await sender({ endpoint: sub.endpoint, keys: sub.keys }, payload);
      sent += 1;
      notifiedEndpoints.push(sub.endpoint);
    } catch (err) {
      const status = Number(err?.statusCode || err?.status || 0);
      if (status === 404 || status === 410) {
        db.deletePushSubscription(sub.endpoint);
        removed += 1;
      }
    }
  }

  if (sent > 0) {
    db.markPushNotified(notifiedEndpoints);
    state.lastPushDateBr = todayBr;
    state.lastPushAt = new Date().toISOString();
    writeJsonAtomic(statePath, state);
  }

  return { sent, removed, skipped: false };
}

module.exports = {
  getVapidConfig,
  getPublicVapidKey,
  isEligibleForPush,
  dispatchPromoPushIfEligible,
};
