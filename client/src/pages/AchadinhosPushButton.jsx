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
      setStatus('Seu navegador não suporta Web Push. Use o feed RSS ao lado.');
      return;
    }
    try {
      setStatus('Solicitando permissão...');
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setStatus('Permissão negada — siga via RSS.');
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
      setStatus('Alertas ativados neste navegador!');
    } catch (_) {
      setStatus('Falha ao ativar alertas. Tente seguir pelo RSS.');
    }
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-2 rounded-2xl border border-[#8B5CF6]/35 bg-[#1C1C21]/90 px-3 py-2">
      <select
        value={preference}
        onChange={(e) => setPreference(e.target.value)}
        aria-label="Preferência de alertas"
        className="rounded-lg border border-[#8B5CF6]/40 bg-[#141416] px-2.5 py-1.5 text-xs font-semibold text-slate-100"
      >
        <option value="all">Todas as promoções</option>
        <option value="under20">Só abaixo de R$ 20</option>
      </select>
      <button
        type="button"
        onClick={handleSubscribe}
        className="inline-flex items-center gap-1.5 rounded-xl bg-[#8B5CF6]/20 px-3 py-1.5 text-xs font-bold text-purple-200 border border-[#8B5CF6]/45 hover:bg-[#8B5CF6]/35 transition"
      >
        {subscribed ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Bell className="w-3.5 h-3.5" />}
        Receber alertas de promoções
      </button>
      <a
        href="/achadinhos/rss.xml"
        className="inline-flex items-center gap-1.5 rounded-xl border border-[#E60067]/40 bg-[#E60067]/15 px-3 py-1.5 text-xs font-bold text-pink-200 hover:bg-[#E60067]/25 transition"
      >
        <Rss className="w-3.5 h-3.5" />
        Seguir via RSS
      </a>
      {status && <span className="text-xs text-purple-300">{status}</span>}
    </div>
  );
}
