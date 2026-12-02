const { serialize } = require('../utils/serialize');
const { rankCandidates } = require('./matching');
const { toPublicProfile } = require('./publicProfile');

// Catálogo completo como { id: nombre } (es pequeño) para redactar las explicaciones.
async function loadSkillNames(db) {
  const snap = await db.collection('skills').get();
  return Object.fromEntries(snap.docs.map((d) => [d.id, d.data().name]));
}

// Carga a quienes ofrecen la habilidad y los ordena con el motor de compatibilidad.
async function findMatches(db, requester, skillId, names, limit = 10) {
  const snap = await db.collection('users').where('offeredSkillIds', 'array-contains', skillId).limit(100).get();
  const candidates = snap.docs.map((d) => ({ id: d.id, ...serialize(d.data()) })).filter((u) => !u.disabled);
  return rankCandidates(requester, candidates, skillId, { names, limit }).map((r) => ({
    user: toPublicProfile(r.candidate),
    score: r.score,
    breakdown: r.breakdown,
    overlapMinutes: r.overlapMinutes,
    reasons: r.reasons,
  }));
}

module.exports = { loadSkillNames, findMatches };