import React, { useState, useEffect } from 'react';
import { Search, Sparkles, Tag, TrendingUp, ExternalLink } from 'lucide-react';
import AchadinhosPushButton from './AchadinhosPushButton';

function formatBrl(v) {
  return `R$ ${Number(v || 0).toFixed(2).replace('.', ',')}`;
}

export default function AchadinhosVitrine() {
  const [posts, setPosts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [seasonalEvent, setSeasonalEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ promo: false, tier: 'all', sort: 'recent', category: '', q: '' });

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
        setCategories(data.categories || []);
        setSeasonalEvent(data.seasonalEvent || null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filter]);

  return (
    <div className="min-h-screen bg-[#141416] text-slate-100 px-4 py-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <section className="rounded-3xl border border-[#8B5CF6]/30 bg-gradient-to-br from-[#1C1C21] via-[#1B1328] to-[#261121] p-6 md:p-8 space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#8B5CF6]/45 bg-[#8B5CF6]/20 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-purple-200">
            <Sparkles className="w-3.5 h-3.5 text-[#E60067]" />
            {seasonalEvent?.name || 'Ofertas do Dia & Micro-Impulso'}
          </div>
          <h1 className="text-2xl md:text-4xl font-black text-white leading-tight">
            Achadinhos da Pyxie: Curadoria Verificada Shopee
          </h1>
          <p className="text-slate-300 max-w-2xl text-sm md:text-base">
            Reviews diretos com prós, limitações reais, comparativos e seleções abaixo de R$ 20 com links monitorados contra páginas quebradas.
          </p>
          <AchadinhosPushButton />
        </section>

        <section className="rounded-2xl border border-[#8B5CF6]/25 bg-[#1C1C21] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFilter({ promo: false, tier: 'all', sort: 'recent', category: '', q: filter.q })}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border ${!filter.promo && filter.tier === 'all' && filter.sort === 'recent' && !filter.category ? 'bg-[#E60067]/20 border-[#E60067] text-white' : 'bg-[#141416] border-white/10 text-slate-300'}`}
            >
              Mais Recentes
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
              <div key={i} className="h-72 rounded-2xl bg-[#1C1C21] animate-pulse border border-white/5" />
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="rounded-2xl border border-[#8B5CF6]/20 bg-[#1C1C21] p-8 text-center text-slate-300">
            Nenhum achadinho encontrado para este filtro no momento.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {posts.map((post) => (
              <article
                key={post.id}
                className="rounded-2xl border border-[#8B5CF6]/25 bg-[#1C1C21] overflow-hidden flex flex-col hover:border-[#E60067] transition"
              >
                <a href={`/achadinhos/${post.slug}`} className="relative aspect-video bg-[#0F0F12] block overflow-hidden">
                  <img
                    src={post.thumbPath || post.coverPath || '/assets/logo.png'}
                    alt={post.name}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                    {post.priceDropBadge && (
                      <span className="rounded-full bg-emerald-400 text-emerald-950 text-[11px] font-black px-2.5 py-0.5">
                        QUEDA DE PREÇO
                      </span>
                    )}
                    {post.discountPercent >= 15 && (
                      <span className="rounded-full bg-[#E60067] text-white text-[11px] font-black px-2.5 py-0.5">
                        -{Math.round(post.discountPercent)}% OFF
                      </span>
                    )}
                    {post.tier === 'micro_impulse' && (
                      <span className="rounded-full bg-[#8B5CF6] text-white text-[11px] font-black px-2.5 py-0.5">
                        Até R$ 20
                      </span>
                    )}
                  </div>
                </a>
                <div className="p-4 flex flex-col gap-2.5 flex-1">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-purple-300">
                    {post.category}
                  </span>
                  <a href={`/achadinhos/${post.slug}`} className="font-extrabold text-white text-base leading-snug hover:text-pink-300">
                    {post.editorialTitleH1}
                  </a>
                  <div className="mt-auto pt-2 flex items-baseline gap-2">
                    <span className="text-xl font-black text-pink-400">{formatBrl(post.currentPrice)}</span>
                    {post.originalPrice > post.currentPrice && (
                      <span className="text-xs text-slate-500 line-through">{formatBrl(post.originalPrice)}</span>
                    )}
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
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
