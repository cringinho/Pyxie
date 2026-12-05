import React, { useState, useEffect } from 'react';
import { ExternalLink, Check, AlertTriangle, ArrowLeft, Share2, Copy, MessageCircle, X } from 'lucide-react';
import AchadinhosPushButton from './AchadinhosPushButton';

function formatBrl(v) {
  return `R$ ${Number(v || 0).toFixed(2).replace('.', ',')}`;
}

export default function AchadinhosReview({ slug }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showFloating, setShowFloating] = useState(false);
  const [floatClosed, setFloatClosed] = useState(false);
  const [copiedLabel, setCopiedLabel] = useState('');
  const [activePhoto, setActivePhoto] = useState('');

  useEffect(() => {
    let active = true;
    fetch(`/api/achadinhos/posts/${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (!active || !res) return;
        if (res.redirectTo) {
          window.location.replace(res.redirectTo);
          return;
        }
        if (res.success) {
          setData(res);
          setActivePhoto(res.post?.coverPath || '/assets/logo.png');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      if (h > 0) setShowFloating((window.scrollY / h) * 100 >= 60);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (loading) {
    return <div className="min-h-screen bg-[#141416] text-slate-300 p-8 text-center">Carregando análise...</div>;
  }
  if (!data?.post) {
    return (
      <div className="min-h-screen bg-[#141416] text-slate-300 p-8 text-center space-y-4">
        <p>Achadinho não encontrado.</p>
        <a href="/achadinhos" className="text-pink-400 underline">Voltar para a vitrine</a>
      </div>
    );
  }

  const { post, comparisons = [], relatedPosts = [], microImpulsePosts = [] } = data;
  const goUrl = `/go/achado/${post.id}?post=${encodeURIComponent(post.slug)}`;
  const canonicalUrl = `${window.location.origin}/achadinhos/${post.slug}`;
  const sharePitch = `Olha esse achado por ${formatBrl(post.currentPrice)}: ${post.editorialTitleH1} — ${canonicalUrl}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(sharePitch)}`;
  const galleryAll = [post.coverPath || '/assets/logo.png', ...(post.galleryPaths || [])].filter(Boolean);

  const handleVote = async (vote) => {
    try {
      const r = await fetch('/api/achadinhos/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId: post.id, vote }),
      });
      const json = await r.json();
      if (json.success) {
        setData((cur) => ({ ...cur, post: { ...cur.post, temperature: json.temperature, votesHot: json.votesHot, votesCold: json.votesCold } }));
      }
    } catch (_) {}
  };

  const copyText = async (txt, key, channel = 'copy') => {
    try {
      await navigator.clipboard?.writeText(txt);
    } catch (_) {}
    setCopiedLabel(key);
    setTimeout(() => setCopiedLabel(''), 1800);
    fetch('/api/achadinhos/share', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postId: post.id, channel }),
    }).catch(() => {});
  };

  return (
    <div className="min-h-screen bg-[#141416] text-slate-100 px-4 py-8">
      <div className="max-w-4xl mx-auto space-y-5">
        <a href="/achadinhos" className="inline-flex items-center gap-1.5 text-sm text-purple-300 hover:text-white">
          <ArrowLeft className="w-4 h-4" /> Voltar para Achadinhos da Pyxie
        </a>

        <header className="rounded-3xl border border-[#8B5CF6]/30 bg-[#1B1B20] p-6 space-y-3">
          <span className="inline-block rounded-full bg-[#8B5CF6]/20 border border-[#8B5CF6]/45 px-3 py-1 text-xs font-extrabold uppercase text-purple-200">
            {post.category}
          </span>
          <h1 className="text-2xl md:text-4xl font-black text-white">{post.editorialTitleH1}</h1>
          <p className="text-slate-300">{post.hookIntro}</p>
          <p className="text-xs text-slate-400">Por <strong>Redação Achadinhos da Pyxie</strong> • Critério: ficha técnica, histórico de preço e avaliações reais</p>
        </header>

        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#8B5CF6]/25 bg-[#1B1B20] p-3">
          <div className="inline-flex items-center gap-1 rounded-full bg-white/5 border border-white/10 px-2.5 py-1 text-xs font-extrabold">
            <button type="button" onClick={() => handleVote('hot')} className="hover:text-orange-300 px-1">Esquentar +1</button>
            <span className="text-orange-300">{Number(post.temperature || 0)}°</span>
            <button type="button" onClick={() => handleVote('cold')} className="hover:text-sky-300 px-1">Esfriar -1</button>
          </div>
          <button
            type="button"
            onClick={() => (navigator.share ? navigator.share({ title: post.editorialTitleH1, url: canonicalUrl }).catch(() => {}) : copyText(canonicalUrl, 'share', 'webshare'))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-3 py-1.5 text-xs font-bold text-purple-200"
          >
            <Share2 className="w-3.5 h-3.5" /> Compartilhar
          </button>
          <button
            type="button"
            onClick={() => copyText(canonicalUrl, 'link', 'copy')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-3 py-1.5 text-xs font-bold text-purple-200"
          >
            <Copy className="w-3.5 h-3.5" /> {copiedLabel === 'link' ? 'Link copiado!' : 'Copiar link'}
          </button>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-3 py-1.5 text-xs font-bold text-purple-200"
          >
            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
          </a>
        </div>

        <div>
          <div className="rounded-3xl overflow-hidden border border-[#8B5CF6]/30 bg-[#0E0E11] group">
            <img src={activePhoto || post.coverPath || '/assets/logo.png'} alt={post.editorialTitleH1} className="w-full aspect-video object-cover transition-transform duration-500 group-hover:scale-105" />
          </div>
          {galleryAll.length > 1 && (
            <div className="flex gap-2 mt-2 overflow-x-auto">
              {galleryAll.map((src, idx) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setActivePhoto(src)}
                  className={`w-20 h-14 rounded-lg overflow-hidden border-2 shrink-0 ${activePhoto === src ? 'border-[#E60067]' : 'border-transparent'}`}
                >
                  <img src={src} alt={`${post.name} ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <section className="rounded-2xl border border-[#E60067]/45 bg-gradient-to-r from-[#E60067]/15 to-[#8B5CF6]/15 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-purple-200">{post.name}</div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-black text-pink-400">{formatBrl(post.currentPrice)}</span>
              {post.originalPrice > post.currentPrice && (
                <span className="text-sm text-slate-500 line-through">{formatBrl(post.originalPrice)}</span>
              )}
            </div>
          </div>
          <a
            href={goUrl}
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-2xl bg-[#E60067] px-5 py-3 text-sm font-black text-white shadow-lg"
          >
            Conferir preço atual na Shopee <ExternalLink className="w-4 h-4" />
          </a>
        </section>

        {post.verdict && (
          <section className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4">
            <strong className="block text-emerald-300 text-sm mb-1">Veredito rápido</strong>
            <p className="text-sm text-slate-200">{post.verdict}</p>
          </section>
        )}

        <section className="grid md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-emerald-500/35 bg-[#1B1B20] p-5">
            <h2 className="font-extrabold text-emerald-300 mb-3 flex items-center gap-1.5">
              <Check className="w-4 h-4" /> Pontos Positivos Reais
            </h2>
            <ul className="space-y-2 text-sm text-slate-200 list-disc pl-5">
              {(post.pros || []).map((p, i) => <li key={i}>{p}</li>)}
            </ul>
          </div>
          <div className="rounded-2xl border border-rose-500/35 bg-[#1B1B20] p-5">
            <h2 className="font-extrabold text-rose-300 mb-3 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" /> Pontos Negativos &amp; Limitações
            </h2>
            <ul className="space-y-2 text-sm text-slate-200 list-disc pl-5">
              {(post.cons || []).map((c, i) => <li key={i}>{c}</li>)}
            </ul>
          </div>
        </section>

        {comparisons.length > 0 && (
          <div className="space-y-3 md:hidden">
            {comparisons.map((c) => (
              <div key={c.id} className="rounded-2xl border border-[#8B5CF6]/25 bg-[#1B1B20] p-4 space-y-2 text-sm">
                <div className="flex justify-between font-bold text-white"><span>{c.name}</span><span className="text-pink-400">{formatBrl(c.price)}</span></div>
                <div className="text-xs text-slate-300"><strong className="text-purple-300">Destaque:</strong> {c.highlight}</div>
                <div className="text-xs text-slate-300"><strong className="text-purple-300">Ressalva:</strong> {c.drawback}</div>
                <a href={`/go/achado/cmp-${c.id}?post=${encodeURIComponent(post.slug)}`} target="_blank" rel="sponsored noopener noreferrer" className="inline-block text-xs font-bold text-pink-400 underline">Ver opção</a>
              </div>
            ))}
          </div>
        )}

        {comparisons.length > 0 && (
          <div className="hidden md:block overflow-x-auto rounded-2xl border border-[#8B5CF6]/25 bg-[#1B1B20]">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#8B5CF6]/15 text-purple-200">
                <tr>
                  <th className="p-3">Alternativa</th>
                  <th className="p-3">Preço</th>
                  <th className="p-3">Destaque</th>
                  <th className="p-3">Ressalva</th>
                  <th className="p-3">Link</th>
                </tr>
              </thead>
              <tbody>
                {comparisons.map((c) => (
                  <tr key={c.id} className="border-t border-white/5">
                    <td className="p-3 font-bold">{c.name}</td>
                    <td className="p-3">{formatBrl(c.price)}</td>
                    <td className="p-3">{c.highlight}</td>
                    <td className="p-3">{c.drawback}</td>
                    <td className="p-3">
                      <a
                        href={`/go/achado/cmp-${c.id}?post=${encodeURIComponent(post.slug)}`}
                        target="_blank"
                        rel="sponsored noopener noreferrer"
                        className="text-pink-400 font-bold underline"
                      >
                        Ver opção
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {post.video?.embedUrl && (
          <div className="rounded-2xl border border-[#8B5CF6]/25 bg-[#1B1B20] p-5 space-y-2">
            <h2 className="font-extrabold text-white">Vídeo demonstrativo</h2>
            <p className="text-xs text-slate-400">Créditos: {post.video.creatorName}</p>
            <iframe
              src={post.video.embedUrl}
              title={post.video.title || post.name}
              loading="lazy"
              className="w-full aspect-video rounded-xl border-0"
              allowFullScreen
            />
          </div>
        )}

        <section className="rounded-2xl border border-[#8B5CF6]/35 bg-gradient-to-br from-[#8B5CF6]/15 to-[#E60067]/10 p-5 space-y-3">
          <strong className="text-white block">Conhece alguém procurando por {post.name}?</strong>
          <div className="flex flex-wrap gap-2">
            <a href={waHref} target="_blank" rel="noopener noreferrer" className="rounded-xl bg-[#E60067] px-4 py-2 text-xs font-extrabold text-white">Mandar no WhatsApp</a>
            <button type="button" onClick={() => copyText(sharePitch, 'pitch', 'pitch')} className="rounded-xl border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-4 py-2 text-xs font-bold text-purple-200">
              {copiedLabel === 'pitch' ? 'Resumo copiado!' : 'Copiar resumo pronto'}
            </button>
          </div>
        </section>

        <AchadinhosPushButton />

        {(relatedPosts.length > 0 || microImpulsePosts.length > 0) && (
          <section className="space-y-4">
            <h2 className="text-xl font-black text-white">Mais achadinhos recomendados</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {[...relatedPosts, ...microImpulsePosts].slice(0, 4).map((item) => (
                <a
                  key={item.id}
                  href={`/achadinhos/${item.slug}`}
                  className="rounded-2xl border border-[#8B5CF6]/25 bg-[#1B1B20] p-4 flex items-center gap-3 hover:border-[#E60067]"
                >
                  <img src={item.thumbPath || '/assets/logo.png'} alt={item.name} className="w-20 h-14 object-cover rounded-lg" />
                  <div>
                    <div className="text-sm font-bold text-white">{item.editorialTitleH1}</div>
                    <div className="text-sm font-black text-pink-400">{formatBrl(item.currentPrice)}</div>
                  </div>
                </a>
              ))}
            </div>
          </section>
        )}
      </div>

      {showFloating && !floatClosed && (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-50 w-[min(560px,calc(100vw-24px))] rounded-full border border-[#E60067] bg-[#18181D]/95 px-4 py-2 shadow-2xl flex items-center gap-3">
          <span className="text-xs font-bold text-white truncate flex-1">{post.name} • <span className="text-pink-400">{formatBrl(post.currentPrice)}</span></span>
          <a
            href={goUrl}
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="rounded-full bg-[#E60067] px-3.5 py-1.5 text-xs font-black text-white shrink-0"
          >
            Ver na Shopee
          </a>
          <button type="button" onClick={() => setFloatClosed(true)} aria-label="Fechar" className="text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>
      )}
    </div>
  );
}
