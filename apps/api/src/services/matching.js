// Motor de compatibilidad (v2). Funciones PURAS: sin Firestore, deterministas y explicables.
// Puntuación máxima = 100:
//   habilidad ofrecida (40) + nivel (hasta 10) + disponibilidad en común (hasta 25)
//   + reciprocidad (15) + reputación (hasta 10)

const WEIGHTS = {
  skill: 40,
  levelMax: 10,
  availabilityMax: 25,
  pointsPerHour: 5, // 5 h/semana en común => máximo
  reciprocity: 15,
  reputationMax: 10,
  neutralReputation: 5, // sin reseñas: ni premia ni castiga
};
const LEVEL_POINTS = { beginner: 0, intermediate: 5, advanced: 10 };
const LEVEL_LABEL = { beginner: 'básico', intermediate: 'intermedio', advanced: 'avanzado' };

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

// Une franjas que se traslapan dentro del mismo día para no contar dos veces el mismo tiempo.
function normalize(slots = []) {
  const byDay = new Map();
  for (const s of slots) {
    const list = byDay.get(s.day) || [];
    list.push([toMinutes(s.start), toMinutes(s.end)]);
    byDay.set(s.day, list);
  }
  const merged = [];
  for (const [day, list] of byDay) {
    list.sort((a, b) => a[0] - b[0]);
    let [cs, ce] = list[0];
    for (const [s, e] of list.slice(1)) {
      if (s <= ce) ce = Math.max(ce, e);
      else { merged.push({ day, start: cs, end: ce }); [cs, ce] = [s, e]; }
    }
    merged.push({ day, start: cs, end: ce });
  }
  return merged;
}

// Minutos por semana en los que ambas personas están disponibles.
function overlapMinutes(a, b) {
  const A = normalize(a);
  const B = normalize(b);
  let total = 0;
  for (const x of A) {
    for (const y of B) {
      if (x.day !== y.day) continue;
      const overlap = Math.min(x.end, y.end) - Math.max(x.start, y.start);
      if (overlap > 0) total += overlap;
    }
  }
  return total;
}

// names: { [skillId]: "Nombre legible" } solo para redactar las razones.
// Devuelve null si la persona no ofrece la habilidad (no es candidata).
function scoreCandidate(requester, candidate, skillId, names = {}) {
  const label = (id) => names[id] || id;
  const offer = (candidate.offeredSkills || []).find((o) => o.skillId === skillId);
  if (!offer) return null;

  const overlap = overlapMinutes(requester.availability, candidate.availability);

  // Reciprocidad: el docente quiere aprender algo que el solicitante ofrece.
  const myOffers = new Set((requester.offeredSkills || []).map((o) => o.skillId));
  const mutual = (candidate.wantedSkills || []).filter((id) => myOffers.has(id));

  const hasReviews = (candidate.ratingCount || 0) > 0;
  const reputation = hasReviews
    ? Math.round((candidate.ratingAvg / 5) * WEIGHTS.reputationMax)
    : WEIGHTS.neutralReputation;

  const breakdown = {
    skill: WEIGHTS.skill,
    level: Math.min(WEIGHTS.levelMax, LEVEL_POINTS[offer.level] ?? 0),
    availability: Math.min(WEIGHTS.availabilityMax, Math.round((overlap / 60) * WEIGHTS.pointsPerHour)),
    reciprocity: mutual.length ? WEIGHTS.reciprocity : 0,
    reputation: reputation,
  };
  const score = Object.values(breakdown).reduce((a, b) => a + b, 0);

  const reasons = [
    `Ofrece ${label(skillId)} (nivel ${LEVEL_LABEL[offer.level]}): +${breakdown.skill + breakdown.level} pts`,
    overlap > 0
      ? `Comparten ${(overlap / 60).toFixed(1)} h/semana de disponibilidad: +${breakdown.availability} pts`
      : 'Sin horarios en común registrados: +0 pts',
    mutual.length
      ? `Intercambio mutuo: quiere aprender ${mutual.map(label).join(', ')}, que tú ofreces: +${breakdown.reciprocity} pts`
      : 'Sin intercambio mutuo: +0 pts',
    hasReviews
      ? `Valoración ${candidate.ratingAvg}/5 (${candidate.ratingCount} reseñas): +${breakdown.reputation} pts`
      : `Aún sin reseñas (puntaje neutral): +${breakdown.reputation} pts`,
  ];
  return { score, breakdown, overlapMinutes: overlap, reasons };
}

// Ordena de mayor a menor puntaje; los empates se resuelven por nombre e id (resultado reproducible).
function rankCandidates(requester, candidates, skillId, { names = {}, limit = 10 } = {}) {
  return candidates
    .filter((c) => c.id !== requester.id)
    .map((candidate) => ({ candidate, result: scoreCandidate(requester, candidate, skillId, names) }))
    .filter((x) => x.result)
    .sort(
      (a, b) =>
        b.result.score - a.result.score ||
        a.candidate.displayName.localeCompare(b.candidate.displayName) ||
        a.candidate.id.localeCompare(b.candidate.id)
    )
    .slice(0, limit)
    .map(({ candidate, result }) => ({ candidate, ...result }));
}

module.exports = { WEIGHTS, normalize, overlapMinutes, scoreCandidate, rankCandidates };