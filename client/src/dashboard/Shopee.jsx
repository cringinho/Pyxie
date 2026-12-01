import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ImageDown,
  PackageCheck,
  PauseCircle,
  RefreshCw,
  Rss,
  Search,
  ShoppingBag,
  Trash2,
  PackageX,
  PlusCircle,
} from 'lucide-react';
import { api } from './api';
import { Badge, Button, Card, Notice, Spinner, StatTile, Switch } from './ui';
import { errorText } from './i18n';

const field = 'dash-field min-h-[40px] w-full rounded-xl px-3 text-sm';
const OUT = new Set(['out_of_stock', 'inactive']);
const EMPTY = { link: '', titulo: '', preco: '', tag: '', taxa_comissao: '', imagem: '' };

export default function Shopee({ t }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [feedForm, setFeedForm] = useState(null);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // all | datafeed | manual | active | paused
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api.shopee()
      .then((res) => {
        setData(res);
        if (res?.feedConfig) {
          setFeedForm((prev) => prev || {
            feedUrl: res.feedConfig.feedUrl || '',
            affiliateId: res.feedConfig.affiliateId || '',
            subIdPrefix: res.feedConfig.subIdPrefix || 'pyxie_hyperfokus',
            keywordsText: (res.feedConfig.keywords || []).join(', '),
            minRating: res.feedConfig.minRating ?? 4.7,
            maxPrice: res.feedConfig.maxPrice ?? 350,
            maxItems: res.feedConfig.maxItems ?? 160,
          });
        }
      })
      .catch((e) => setError(e.code || 'generic'));
  }, []);
  useEffect(load, [load]);

  const filteredItems = useMemo(() => {
    const list = data?.items || [];
    const q = search.trim().toLowerCase();
    return list.filter((item) => {
      if (filterMode === 'datafeed' && item.source !== 'datafeed') return false;
      if (filterMode === 'manual' && item.source === 'datafeed') return false;
      if (filterMode === 'active' && (item.active === false || OUT.has(item.status))) return false;
      if (filterMode === 'paused' && item.active !== false) return false;
      if (q) {
        const hay = `${item.titulo || ''} ${item.tag || ''} ${item.categoria || ''} ${item.loja || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, search, filterMode]);

  if (error) return <Notice tone="error">{errorText(t, error)}</Notice>;
  if (!data || !feedForm) return <Spinner label={t('app.loading')} />;

  const run = async (fn, okText) => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fn();
      const msg = typeof okText === 'function' ? okText(res) : t(okText);
      setNotice({ tone: 'ok', text: msg });
      load();
      return res;
    } catch (e) {
      setNotice({ tone: 'error', text: e.message || errorText(t, e.code || 'generic') });
      return null;
    } finally {
      setBusy(false);
    }
  };

  const buildFeedPayload = () => ({
    feedUrl: feedForm.feedUrl,
    affiliateId: feedForm.affiliateId,
    subIdPrefix: feedForm.subIdPrefix,
    keywords: String(feedForm.keywordsText || '').split(',').map((s) => s.trim()).filter(Boolean),
    minRating: Number(feedForm.minRating) || 4.7,
    maxPrice: Number(feedForm.maxPrice) || 350,
    maxItems: Number(feedForm.maxItems) || 160,
  });

  const preview = async () => {
    if (!form.link) return;
    setBusy(true);
    try {
      const meta = await api.shopeePreview(form.link);
      setForm({ ...form, titulo: form.titulo || meta.title || '', imagem: meta.image || form.imagem });
    } catch (_) {
      setNotice({ tone: 'error', text: t('shopee.previewFailed') });
    }
    setBusy(false);
  };

  const { stats, items, feedConfig } = data;
  const feedCount = items.filter((i) => i.source === 'datafeed').length;
  const manualCount = items.length - feedCount;

  const input = (key, label, props = {}) => (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-white/70">{label}</span>
      <input value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={field} {...props} />
    </label>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile icon={ShoppingBag} label={t('shopee.total')} value={stats.total} hint={`Feed: ${feedCount} · Manuais: ${manualCount}`} />
        <StatTile icon={PackageCheck} accent="green" label={t('shopee.active')} value={stats.activeCount} />
        <StatTile icon={PauseCircle} accent="violet" label={t('shopee.paused')} value={stats.pausedCount} />
        <StatTile icon={PackageX} accent="cyan" label={t('shopee.outOfStock')} value={stats.outOfStockCount} />
      </div>

      {/* Datafeed CSV Oficial da Shopee Affiliate */}
      <Card title="Datafeed CSV Shopee Affiliate (Produtos Automáticos Contextuais)">
        <div className="space-y-3 text-sm">
          <p className="text-xs text-white/70">
            Importa produtos em streaming direto do CSV oficial da Shopee (filtrando por nichos do Hyperfokus e avaliação mínima, sem lotar o disco da VPS).
            Para links <code className="rounded bg-white/10 px-1">shope.ee/an_redir</code> do CSV creditarem sua comissão, informe seu <strong>Affiliate ID</strong> abaixo.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-semibold text-white/70">URL do Feed CSV (Shopee Affiliate)</span>
              <input
                type="url"
                className={field}
                value={feedForm.feedUrl}
                onChange={(e) => setFeedForm({ ...feedForm, feedUrl: e.target.value })}
                placeholder="https://affiliate.shopee.com.br/api/v1/datafeed/download?id=..."
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-white/70">Seu Affiliate ID (Shopee)</span>
              <input
                type="text"
                className={field}
                value={feedForm.affiliateId}
                onChange={(e) => setFeedForm({ ...feedForm, affiliateId: e.target.value })}
                placeholder="Ex.: 18394020112 (ID da sua conta afiliada)"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-white/70">Sub-ID de rastreio</span>
              <input
                type="text"
                className={field}
                value={feedForm.subIdPrefix}
                onChange={(e) => setFeedForm({ ...feedForm, subIdPrefix: e.target.value })}
                placeholder="pyxie_hyperfokus"
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-semibold text-white/70">Palavras-chave de curadoria (separadas por vírgula)</span>
              <textarea
                rows={2}
                className={`${field} py-2`}
                value={feedForm.keywordsText}
                onChange={(e) => setFeedForm({ ...feedForm, keywordsText: e.target.value })}
              />
            </label>

            <div className="grid grid-cols-3 gap-2 sm:col-span-2">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-white/70">Nota mín.</span>
                <input type="number" step="0.1" min="0" max="5" className={field} value={feedForm.minRating} onChange={(e) => setFeedForm({ ...feedForm, minRating: e.target.value })} />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-white/70">Preço máx. (R$)</span>
                <input type="number" min="10" max="5000" className={field} value={feedForm.maxPrice} onChange={(e) => setFeedForm({ ...feedForm, maxPrice: e.target.value })} />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-white/70">Máx. itens</span>
                <input type="number" min="10" max="400" className={field} value={feedForm.maxItems} onChange={(e) => setFeedForm({ ...feedForm, maxItems: e.target.value })} />
              </label>
            </div>
          </div>

          {feedConfig?.lastSyncAt && (
            <p className="text-xs text-emerald-300/80">
              Última sincronização: {new Date(feedConfig.lastSyncAt).toLocaleString('pt-BR')}
              {feedConfig.lastSyncStats ? ` · ${feedConfig.lastSyncStats.importedCount} produtos importados (${feedConfig.lastSyncStats.scannedRows} linhas varridas)` : ''}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              disabled={busy || !feedForm.feedUrl}
              onClick={() => run(
                () => api.shopeeSyncFeed(buildFeedPayload()),
                (r) => `Feed sincronizado! ${r.importedCount} produtos importados (${r.scannedRows} linhas lidas).`
              )}
            >
              <RefreshCw size={15} className={busy ? 'animate-spin' : ''} />
              Sincronizar Feed Agora
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => run(() => api.shopeeSaveFeedConfig(buildFeedPayload()), () => 'Configuração do Datafeed salva!')}
            >
              <Rss size={15} />
              Salvar Config
            </Button>
            {feedCount > 0 && (
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => window.confirm('Remover os produtos importados do CSV (mantendo seus links manuais)?')
                  && run(() => api.shopeeClearFeed(), (r) => `${r.removed} itens do feed removidos.`)}
              >
                <Trash2 size={15} />
                Limpar Feed ({feedCount})
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Cadastro Manual de Link Encurtado Específico */}
      <details className="dash-card rounded-2xl p-4">
        <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-bold text-white">
          <PlusCircle size={16} className="text-pink-400" />
          {t('shopee.addTitle')} (Link Manual)
        </summary>
        <form
          className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => api.shopeeAdd(form), 'shopee.added').then(() => setForm(EMPTY));
          }}
        >
          <div className="sm:col-span-2">{input('link', t('shopee.link'), { required: true, type: 'url', placeholder: 'https://s.shopee.com.br/...' })}</div>
          {input('titulo', t('shopee.title'))}
          {input('preco', t('shopee.price'), { placeholder: 'R$ 29,90' })}
          {input('tag', t('shopee.tag'))}
          {input('taxa_comissao', t('shopee.rate'), { placeholder: '10%' })}
          {form.imagem && <img src={form.imagem} alt={form.titulo || t('shopee.title')} className="h-24 w-24 rounded-xl object-cover" />}
          <div className="flex gap-2 sm:col-span-2">
            <Button variant="ghost" onClick={preview} disabled={busy || !form.link}>
              {t('shopee.preview')}
            </Button>
            <Button type="submit" disabled={busy} className="flex-1">
              {t('shopee.add')}
            </Button>
          </div>
        </form>
      </details>

      {/* Filtros e Ações em Massa */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-3 text-white/40" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar produto, categoria ou loja..."
            className={`${field} pl-9`}
          />
        </div>
        {[
          ['all', `Todos (${items.length})`],
          ['datafeed', `Feed (${feedCount})`],
          ['manual', `Manuais (${manualCount})`],
          ['active', 'Ativos'],
          ['paused', 'Pausados'],
        ].map(([k, lbl]) => (
          <Button key={k} variant={filterMode === k ? 'primary' : 'ghost'} onClick={() => setFilterMode(k)}>
            {lbl}
          </Button>
        ))}
        <Button variant="ghost" disabled={busy} onClick={() => run(() => api.shopeeCheckAll(), 'shopee.checked')}>
          {t('shopee.checkAll')}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={() => run(() => api.shopeeSyncImages(), 'shopee.synced')}>
          {t('shopee.syncImages')}
        </Button>
      </div>

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {filteredItems.slice(0, 60).map((item) => (
          <li key={item.id} className="dash-card flex min-w-0 gap-3 rounded-2xl p-3">
            {item.imagem ? (
              <img src={item.imagem} alt="" loading="lazy" className="h-20 w-20 shrink-0 rounded-xl bg-black/40 object-cover" />
            ) : (
              <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-black/40 text-white/40" aria-hidden="true">
                <ShoppingBag size={28} />
              </span>
            )}
            <div className="min-w-0 flex-1 text-sm">
              <div className="flex items-start justify-between gap-2">
                <a href={item.link} target="_blank" rel="noopener noreferrer" className="line-clamp-2 font-semibold hover:underline">
                  {item.titulo}
                </a>
                <Switch checked={item.active !== false} label={t('shopee.toggle', { title: item.titulo })} onChange={(v) => run(() => api.shopeeToggle(item.id, v), 'shopee.saved')} />
              </div>
              <p className="text-white/60">
                {item.preco} {item.desconto ? `(${item.desconto})` : ''} · {item.loja} {item.avaliacao ? `· ★ ${item.avaliacao}` : ''}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge tone={OUT.has(item.status) ? 'red' : item.active === false ? 'muted' : 'green'}>
                  {t(`shopee.status.${OUT.has(item.status) ? 'out' : item.active === false ? 'paused' : 'active'}`)}
                </Badge>
                <Badge tone={item.source === 'datafeed' ? 'cyan' : 'violet'}>
                  {item.source === 'datafeed' ? 'Feed CSV' : 'Manual'}
                </Badge>
                {item.tag && <Badge tone="muted">{item.tag}</Badge>}
                <button type="button" className="min-h-[36px] px-1 text-xs text-mystic-glow hover:underline" onClick={() => run(() => api.shopeeSyncImage(item.id), 'shopee.synced')}>
                  <ImageDown size={13} className="mr-1 inline" aria-hidden="true" />
                  {t('shopee.syncOne')}
                </button>
                <button
                  type="button"
                  className="ml-auto flex h-9 w-9 items-center justify-center rounded-xl text-red-300 hover:bg-red-500/10"
                  aria-label={`${t('shopee.delete')}: ${item.titulo}`}
                  onClick={() => window.confirm(t('shopee.confirmDelete', { title: item.titulo })) && run(() => api.shopeeDelete(item.id), 'shopee.deleted')}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {filteredItems.length > 60 && (
        <p className="text-center text-xs text-white/50">
          Exibindo 60 de {filteredItems.length} produtos filtrados. Use a busca acima para refinar.
        </p>
      )}
    </div>
  );
}
