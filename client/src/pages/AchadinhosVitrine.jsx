import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Sparkles,
  Tag,
  TrendingUp,
  ExternalLink,
  Flame,
  Copy,
  Share2,
  Bookmark,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import AchadinhosPushButton from './AchadinhosPushButton';

function formatBrl(v) {
  return `R$ ${Number(v || 0).toFixed(2).replace('.', ',')}`;
}

function getSavedList() {
  try {
    return JSON.parse(localStorage.getItem('achadinhos_saved') || '[]');
  } catch (_) {
    return [];
  }
}

export default function AchadinhosVitrine() {
  const [posts, setPosts] = useState([]);
  const [seasonalHighlights, setSeasonalHighlights] = useState([]);
  const [portalMetrics, setPortalMetrics] = useState({});
  const [categories, setCategories] = useState([]);
  const [seasonalEvent, setSeasonalEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ promo: false, tier: 'all', sort: 'recent', category: '', q: '', savedOnly: false });
  const [copiedId, setCopiedId] = useState(null);
  const [savedIds, setSavedIds] = useState(getSavedList);
  const carouselRef = useRef(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (filter.promo) params.set('promo', '1');
    if (filter.tier !== 'all') params.set('tier', filter.tier);
    if (filter.sort !== 'recent') params.set('sort', filter.sort);
    if (filter.category) params.set('category', filter.category);
    if (filter.q.trim()) params.set('q', filter.q.trim());

    fetch(`/api/achadinhos/posts?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setPosts(data.posts || []);
        setSeasonalHighlights(data.seasonalHighlights || []);
        setPortalMetrics(data.portalMetrics || {});
        setCategories(data.categories || []);
        setSeasonalEvent(data.seasonalEvent || null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filter.promo, filter.tier, filter.sort, filter.category, filter.q]);

  const handleVote = async (postId, vote) => {
    try {
      const res = await fetch('/api/achadinhos/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId, vote }),
      });
      const json = await res.json();
      if (!json.success) return;
      const patchList = (list) =>
        list.map((p) => (p.id === postId ? { ...p, temperature: json.temperature, votesHot: json.votesHot, votesCold: json.votesCold } : p));
      setPosts(patchList);
      setSeasonalHighlights(patchList);
    } catch (_) {}
  };

  const handleCopy = async (post) => {
    const url = `${window.location.origin}/achadinhos/${post.slug}`;
    try {
      await navigator.clipboard?.writeText(url);
    } catch (_) {}
    setCopiedId(post.id);
    setTimeout(() => setCopiedId((cur) => (cur === post.id ? null : cur)), 1800);
    fetch('/api/achadinhos/share', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postId: post.id, channel: 'copy' }),
    }).catch(() => {});
  };

  const handleShare = async (post) => {
    const url = `${window.location.origin}/achadinhos/${post.slug}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: post.editorialTitleH1, url });
      } catch (_) {}
    } else {
      handleCopy(post);
    }
    fetch('/api/achadinhos/share', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postId: post.id, channel: 'webshare' }),
    }).catch(() => {});
  };

  const toggleSave = (postId) => {
    const key = String(postId);
    const next = savedIds.includes(key) ? savedIds.filter((x) => x !== key) : [...savedIds, key];
    setSavedIds(next);
    try {
      localStorage.setItem('achadinhos_saved', JSON.stringify(next));
    } catch (_) {}
  };

  const visiblePosts = filter.savedOnly ? posts.filter((p) => savedIds.includes(String(p.id))) : posts;
  const evName = seasonalEvent?.name || 'Ofertas do Dia';
  const daysRem = Number(seasonalEvent?.daysRemaining || 0);

  const renderCard = (post, extraClass = '') => (
    <article
      key={post.id}
      className={`group rounded-2xl border border-[#8B5CF6]/25 bg-[#1B1B20] overflow-hidden flex flex-col hover:border-[#E60067] transition ${extraClass}`}
    >
      <a href={`/achadinhos/${post.slug}`} className="relative aspect-video bg-[#0F0F12] block overflow-hidden shrink-0">
        <img
          src={post.thumbPath || post.coverPath || '/assets/logo.png'}
          alt={post.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />
        {(post.priceDropBadge || post.discountPercent >= 15 || post.tier === 'micro_impulse') && (
          <div className="absolute top-2.5 left-2.5">
            {post.priceDropBadge ? (
              <span className="rounded-full bg-emerald-400 text-emerald-950 text-[11px] font-black px-2.5 py-0.5">QUEDA DE PREÇO</span>
            ) : post.discountPercent >= 15 ? (
              <span className="rounded-full bg-[#E60067] text-white text-[11px] font-black px-2.5 py-0.5">
                -{Math.round(post.discountPercent)}% OFF
              </span>
            ) : (
              <span className="rounded-full bg-[#8B5CF6] text-white text-[11px] font-black px-2.5 py-0.5">Até R$ 20</span>
            )}
          </div>
        )}
      </a>
      <div className="p-4 flex flex-col gap-2.5 flex-1 min-w-0">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-purple-300">{post.category}</span>
        <a href={`/achadinhos/${post.slug}`} className="font-extrabold text-white text-base leading-snug line-clamp-2 hover:text-pink-300">
          {post.editorialTitleH1}
        </a>
        <div className="mt-auto pt-1 flex items-baseline gap-2">
          <span className="text-xl font-black text-pink-400">{formatBrl(post.currentPrice)}</span>
          {post.originalPrice > post.currentPrice && (
            <span className="text-xs text-slate-500 line-through">{formatBrl(post.originalPrice)}</span>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/5 min-w-0">
          <div className="inline-flex items-center gap-1 rounded-full bg-white/5 border border-white/10 px-2 py-0.5 text-xs font-extrabold">
            <button type="button" onClick={() => handleVote(post.id, 'hot')} className="hover:text-orange-300 px-1">
              +1
            </button>
            <span className="text-orange-300">{Number(post.temperature || 0)}°</span>
            <button type="button" onClick={() => handleVote(post.id, 'cold')} className="hover:text-sky-300 px-1">
              -1
            </button>
          </div>
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleCopy(post)}
              className="rounded-lg border border-[#8B5CF6]/30 bg-[#8B5CF6]/15 px-2 py-1 text-[11px] font-bold text-slate-200 hover:border-[#E60067]"
              title="Copiar link"
            >
              <Copy className="w-3 h-3 inline mr-1" />
              {copiedId === post.id ? 'Copiado!' : 'Copiar'}
            </button>
            <button
              type="button"
              onClick={() => handleShare(post)}
              className="rounded-lg border border-[#8B5CF6]/30 bg-[#8B5CF6]/15 p-1.5 text-slate-200 hover:border-[#E60067]"
              aria-label="Compartilhar"
            >
              <Share2 className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => toggleSave(post.id)}
              className={`rounded-lg border px-1.5 py-1.5 ${savedIds.includes(String(post.id)) ? 'border-pink-500 text-pink-300 bg-pink-500/20' : 'border-[#8B5CF6]/30 text-slate-200 bg-[#8B5CF6]/15'}`}
              aria-label="Salvar"
            >
              <Bookmark className="w-3 h-3" />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-[1fr_auto] gap-2 pt-1">
          <a
            href={`/go/achado/${post.id}?post=${encodeURIComponent(post.slug)}`}
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#E60067] px-3 py-2 text-xs font-extrabold text-white hover:brightness-110"
          >
            Ver oferta na Shopee <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href={`/achadinhos/${post.slug}`}
            className="rounded-xl border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-3 py-2 text-xs font-bold text-purple-200 hover:bg-[#8B5CF6]/30"
          >
            Análise
          </a>
        </div>
      </div>
    </article>
  );

  return (
    <div className="min-h-screen bg-[#141416] text-slate-100 px-4 py-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <section className="rounded-3xl border border-[#8B5CF6]/30 bg-gradient-to-br from-[#1B1B20] via-[#1B1328] to-[#261121] p-6 md:p-8 space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#8B5CF6]/45 bg-[#8B5CF6]/20 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-purple-200">
            <Sparkles className="w-3.5 h-3.5 text-[#E60067]" />
            {daysRem > 0 ? `${evName} • Faltam ${daysRem} dias` : evName}
          </div>
          <h1 className="text-2xl md:text-4xl font-black text-white leading-tight">
            Achadinhos da Pyxie: Reviews Práticos &amp; Ofertas Verificadas na Shopee
          </h1>
          <p className="text-slate-300 max-w-2xl text-sm md:text-base">
            Cada produto passa por análise de especificações, avaliações reais de compradores, prós e ressalvas antes de entrar na vitrine.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl bg-[#141416]/75 border border-[#8B5CF6]/25 p-3">
              <div className="text-lg font-black text-white">{portalMetrics.activeCount ?? posts.length}</div>
              <div className="text-xs text-slate-400">Análises ativas</div>
            </div>
            <div className="rounded-xl bg-[#141416]/75 border border-[#8B5CF6]/25 p-3">
              <div className="text-lg font-black text-white">{portalMetrics.microImpulseCount ?? 0}</div>
              <div className="text-xs text-slate-400">Achados até R$ 20</div>
            </div>
            <div className="rounded-xl bg-[#141416]/75 border border-[#8B5CF6]/25 p-3">
              <div className="text-lg font-black text-white">{portalMetrics.avgDiscount ? `-${portalMetrics.avgDiscount}%` : 'Reais'}</div>
              <div className="text-xs text-slate-400">Desconto médio</div>
            </div>
            <div className="rounded-xl bg-[#141416]/75 border border-[#8B5CF6]/25 p-3">
              <div className="text-lg font-black text-white">{daysRem > 0 ? `${daysRem} dias` : 'Ativo'}</div>
              <div className="text-xs text-slate-400">{evName}</div>
            </div>
          </div>
          <AchadinhosPushButton />
        </section>

        {seasonalHighlights.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-black text-white">Destaques de {evName}</h2>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => carouselRef.current?.scrollBy({ left: -320, behavior: 'smooth' })}
                  className="w-8 h-8 rounded-full border border-[#8B5CF6]/30 bg-[#1B1B20] flex items-center justify-center"
                  aria-label="Anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => carouselRef.current?.scrollBy({ left: 320, behavior: 'smooth' })}
                  className="w-8 h-8 rounded-full border border-[#8B5CF6]/30 bg-[#1B1B20] flex items-center justify-center"
                  aria-label="Próximo"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div ref={carouselRef} className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2">
              {seasonalHighlights.map((p) => renderCard(p, 'min-w-[280px] max-w-[300px] snap-start shrink-0'))}
            </div>
          </section>
        )}

        <section className="rounded-2xl border border-[#8B5CF6]/25 bg-[#1B1B20] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFilter({ promo: false, tier: 'all', sort: 'recent', category: '', q: filter.q, savedOnly: false })}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border ${!filter.promo && filter.tier === 'all' && filter.sort === 'recent' && !filter.category && !filter.savedOnly ? 'bg-[#E60067]/20 border-[#E60067] text-white' : 'bg-[#141416] border-white/10 text-slate-300'}`}
            >
              Mais Recentes
            </button>
            <button
              type="button"
              onClick={() => setFilter((f) => ({ ...f, sort: f.sort === 'hot' ? 'recent' : 'hot' }))}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border ${filter.sort === 'hot' ? 'bg-[#E60067]/20 border-[#E60067] text-white' : 'bg-[#141416] border-white/10 text-slate-300'}`}
            >
              <Flame className="w-3 h-3 inline mr-1" /> Mais Quentes
            </button>
            <button
              type="button"
              onClick={() => setFilter((f) => ({ ...f, promo: !f.promo }))}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border ${filter.promo ? 'bg-[#E60067]/20 border-[#E60067] text-white' : 'bg-[#141416] border-white/10 text-slate-300'}`}
            >
              <Tag className="w-3 h-3 inline mr-1" /> Em Promoção
            </button>
            <button
              type="button"
              onClick={() => setFilter((f) => ({ ...f, tier: f.tier === 'under20' ? 'all' : 'under20' }))}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border ${filter.tier === 'under20' ? 'bg-[#8B5CF6]/25 border-[#8B5CF6] text-white' : 'bg-[#141416] border-white/10 text-slate-300'}`}
            >
              Abaixo de R$ 20
            </button>
            <button
              type="button"
              onClick={() => setFilter((f) => ({ ...f, sort: f.sort === 'clicks' ? 'recent' : 'clicks' }))}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border ${filter.sort === 'clicks' ? 'bg-[#E60067]/20 border-[#E60067] text-white' : 'bg-[#141416] border-white/10 text-slate-300'}`}
            >
              <TrendingUp className="w-3 h-3 inline mr-1" /> Mais Clicados
            </button>
            <button
              type="button"
              onClick={() => setFilter((f) => ({ ...f, savedOnly: !f.savedOnly }))}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border ${filter.savedOnly ? 'bg-[#E60067]/20 border-[#E60067] text-white' : 'bg-[#141416] border-white/10 text-slate-300'}`}
            >
              Salvos
            </button>
            {categories.map((c) => (
              <button
                key={c.slug}
                type="button"
                onClick={() => setFilter((f) => ({ ...f, category: f.category === c.slug ? '' : c.slug }))}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border ${filter.category === c.slug ? 'bg-[#8B5CF6]/25 border-[#8B5CF6] text-white' : 'bg-[#141416] border-white/10 text-slate-300'}`}
              >
                {c.name} ({c.count})
              </button>
            ))}
          </div>
          <div className="relative flex-1 min-w-[220px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={filter.q}
              onChange={(e) => setFilter((f) => ({ ...f, q: e.target.value }))}
              placeholder="Buscar produto ou marca..."
              className="w-full rounded-xl border border-[#8B5CF6]/35 bg-[#141416] pl-9 pr-3 py-2 text-sm text-white placeholder-slate-500"
            />
          </div>
        </section>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-72 rounded-2xl bg-[#1B1B20] animate-pulse border border-white/5" />
            ))}
          </div>
        ) : visiblePosts.length === 0 ? (
          <div className="rounded-2xl border border-[#8B5CF6]/20 bg-[#1B1B20] p-8 text-center text-slate-300">
            Nenhum achadinho encontrado para este filtro no momento.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {visiblePosts.map((p) => renderCard(p))}
          </div>
        )}
      </div>
    </div>
  );
}
