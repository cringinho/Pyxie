import React, { useState } from 'react';
import { Bell, Rss, CheckCircle2 } from 'lucide-react';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function AchadinhosPushButton() {
  const [preference, setPreference] = useState('all');
  const [status, setStatus] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = async () => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      setStatus('Navegador sem suporte a alertas push. Use o Feed RSS.');
      return;
    }
    try {
      setStatus('Ativando alertas...');
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setStatus('Permissão negada — acompanhe pelo Feed RSS.');
        return;
      }
      const reg = await navigator.serviceWorker.register('/achadinhos-sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;
      const keyRes = await fetch('/api/achadinhos/push-public-key');
      const { publicKey } = await keyRes.json();
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
      await fetch('/api/achadinhos/push-subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: sub, preference }),
      });
      setSubscribed(true);
      setStatus('Alertas ativados!');
    } catch (_) {
      setStatus('Falha ao ativar alertas. Use o Feed RSS.');
    }
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-2 rounded-2xl border border-[#8B5CF6]/35 bg-[#121218]/90 px-3 py-2">
      <div
        role="radiogroup"
        aria-label="Filtro de alertas"
        className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#0D0D11] p-1"
      >
        <button
          type="button"
          role="radio"
          aria-checked={preference === 'all'}
          onClick={() => setPreference('all')}
          className={`rounded-full px-3 py-1 text-xs font-bold transition ${
            preference === 'all'
              ? 'bg-gradient-to-r from-[#8B5CF6] to-[#E60067] text-white shadow'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          Todas as promos
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={preference === 'under20'}
          onClick={() => setPreference('under20')}
          className={`rounded-full px-3 py-1 text-xs font-bold transition ${
            preference === 'under20'
              ? 'bg-gradient-to-r from-[#8B5CF6] to-[#E60067] text-white shadow'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          Até R$ 20
        </button>
      </div>
      <button
        type="button"
        onClick={handleSubscribe}
        className="inline-flex items-center gap-1.5 rounded-full bg-[#8B5CF6]/20 px-3.5 py-1.5 text-xs font-extrabold text-purple-200 border border-[#8B5CF6]/45 hover:bg-[#8B5CF6]/35 transition"
      >
        {subscribed ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Bell className="w-3.5 h-3.5" />}
        Ativar alertas
      </button>
      <a
        href="/achadinhos/rss.xml"
        className="inline-flex items-center gap-1.5 rounded-full border border-[#E60067]/40 bg-[#E60067]/15 px-3.5 py-1.5 text-xs font-extrabold text-pink-200 hover:bg-[#E60067]/25 transition"
      >
        <Rss className="w-3.5 h-3.5" />
        Feed RSS
      </a>
      {status && <span className="text-xs text-purple-300">{status}</span>}
    </div>
  );
}
