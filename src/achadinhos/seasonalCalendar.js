/**
 * Calendário comercial brasileiro + Datas Duplas Shopee com antecedência determinística.
 * Sem chamadas externas e sem IA. Tudo em fuso America/Sao_Paulo.
 */

function getBrazilDateParts(now = new Date()) {
  const dtf = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const [yearStr, monthStr, dayStr] = dtf.format(now).split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  return { year, month, day, iso: `${yearStr}-${monthStr}-${dayStr}` };
}

function getBrazilTodayIso(now = new Date()) {
  return getBrazilDateParts(now).iso;
}

function toUtcDay(year, month, day) {
  return Date.UTC(year, month - 1, day);
}

function addDaysUtc(utcMs, days) {
  return utcMs + days * 86400 * 1000;
}

function diffDays(targetUtc, todayUtc) {
  return Math.round((targetUtc - todayUtc) / 86400000);
}

/** Algoritmo gregoriano anônimo para Páscoa (Carnaval = Páscoa - 47 dias). */
function computeEasterUtc(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(year, month - 1, day);
}

/** Encontra o N-ésimo dia da semana (0=Dom..6=Sáb) de um mês (1..12). */
function nthWeekdayOfMonthUtc(year, month, weekday, nth) {
  const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const offset = (weekday - firstDow + 7) % 7;
  const day = 1 + offset + (nth - 1) * 7;
  return Date.UTC(year, month - 1, day);
}

function buildEventsForYear(year) {
  const easter = computeEasterUtc(year);
  const carnival = addDaysUtc(easter, -47);
  const mothersDay = nthWeekdayOfMonthUtc(year, 5, 0, 2);
  const fathersDay = nthWeekdayOfMonthUtc(year, 8, 0, 2);
  const blackFriday = nthWeekdayOfMonthUtc(year, 11, 5, 4);

  const events = [
    {
      name: 'Carnaval',
      slug: 'carnaval',
      targetUtc: carnival,
      leadDays: 15,
      priority: 80,
      recommendedAngle: 'Fantasias, maquiagem glitter, pochetes antifurto, ventiladores portáteis e garrafas térmicas.',
    },
    {
      name: 'Dia das Mães',
      slug: 'dia-das-maes',
      targetUtc: mothersDay,
      leadDays: 15,
      priority: 85,
      recommendedAngle: 'Presentes úteis de casa, skincare, cafeteiras, organizadores e kits com ótimo custo-benefício.',
    },
    {
      name: 'Dia dos Namorados',
      slug: 'dia-dos-namorados',
      targetUtc: toUtcDay(year, 6, 12),
      leadDays: 15,
      priority: 85,
      recommendedAngle: 'Presentes criativos, luminárias aesthetic, kits de casal e eletrônicos compactos.',
    },
    {
      name: 'Dia dos Pais',
      slug: 'dia-dos-pais',
      targetUtc: fathersDay,
      leadDays: 15,
      priority: 85,
      recommendedAngle: 'Ferramentas, acessórios automotivos, fones TWS, carteiras slim e utilidades tech.',
    },
    {
      name: 'Dia das Crianças',
      slug: 'dia-das-criancas',
      targetUtc: toUtcDay(year, 10, 12),
      leadDays: 15,
      priority: 85,
      recommendedAngle: 'Brinquedos sensoriais, blocos de montar, fones infantis e itens criativos acessíveis.',
    },
    {
      name: 'Halloween',
      slug: 'halloween',
      targetUtc: toUtcDay(year, 10, 31),
      leadDays: 15,
      priority: 75,
      recommendedAngle: 'Decoração dark-kawaii, LEDs temáticos, fantasias rápidas e canecas colecionáveis.',
    },
    {
      name: 'Black Friday',
      slug: 'black-friday',
      targetUtc: blackFriday,
      leadDays: 20,
      priority: 100,
      recommendedAngle: 'Comparativos de custo-benefício, quedas reais de preço em eletrônicos, setup e casa inteligente.',
    },
    {
      name: 'Natal',
      slug: 'natal',
      targetUtc: toUtcDay(year, 12, 25),
      leadDays: 25,
      priority: 95,
      recommendedAngle: 'Presentes de amigo secreto até R$ 20, R$ 50 e R$ 100 + luzes e organização de fim de ano.',
    },
  ];

  for (let m = 1; m <= 12; m += 1) {
    events.push({
      name: `Data Dupla Shopee ${m}.${m}`,
      slug: `shopee-${m}-${m}`,
      targetUtc: toUtcDay(year, m, m),
      leadDays: 5,
      priority: 90,
      recommendedAngle: `Cupons relâmpago e combos do ${m}.${m} Shopee — foco em itens com frete grátis e desconto real.`,
    });
  }

  return events;
}

function getCurrentSeasonalEvent(now = new Date()) {
  const { year, month, day } = getBrazilDateParts(now);
  const todayUtc = toUtcDay(year, month, day);

  // Períodos contínuos de transição de calendário
  if ((month === 12 && day >= 26) || (month === 1 && day <= 10)) {
    const endYear = month === 12 ? year + 1 : year;
    const endUtc = toUtcDay(endYear, 1, 10);
    return {
      name: 'Ano Novo & Organização',
      slug: 'ano-novo-organizacao',
      daysRemaining: Math.max(0, diffDays(endUtc, todayUtc)),
      recommendedAngle: 'Organizadores modulares, planners, caixas acrílicas, limpeza prática e metas de rotina para o novo ano.',
    };
  }

  const allCandidates = [...buildEventsForYear(year), ...buildEventsForYear(year + 1)];
  const matched = [];
  for (const ev of allCandidates) {
    const rem = diffDays(ev.targetUtc, todayUtc);
    if (rem >= 0 && rem <= ev.leadDays) {
      matched.push({ ...ev, daysRemaining: rem });
    }
  }

  // Volta às Aulas de 10/01 a 15/02 (Datas Duplas 2.2 podem competir, prioriza pela maior prioridade)
  if ((month === 1 && day >= 10) || (month === 2 && day <= 15)) {
    matched.push({
      name: 'Volta às Aulas',
      slug: 'volta-as-aulas',
      daysRemaining: Math.max(0, diffDays(toUtcDay(year, 2, 15), todayUtc)),
      priority: 70,
      recommendedAngle: 'Mochilas ergonômicas, estojo organizador, timers Pomodoro, luminárias de mesa e material criativo.',
    });
  }

  if (matched.length > 0) {
    matched.sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority;
      return a.daysRemaining - b.daysRemaining;
    });
    const best = matched[0];
    return {
      name: best.name,
      slug: best.slug,
      daysRemaining: best.daysRemaining,
      recommendedAngle: best.recommendedAngle,
    };
  }

  return {
    name: 'Ofertas do Dia & Micro-Impulso',
    slug: 'ofertas-do-dia',
    daysRemaining: 0,
    recommendedAngle: 'Achados virais úteis até R$ 20 para ativar giro rápido e produtos high-intent com comparação técnica clara.',
  };
}

module.exports = {
  getBrazilDateParts,
  getBrazilTodayIso,
  computeEasterUtc,
  getCurrentSeasonalEvent,
};
