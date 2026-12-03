// Pruebas unitarias del motor de compatibilidad v2: no necesitan Firestore.
const { overlapMinutes, normalize, scoreCandidate, rankCandidates, WEIGHTS } = require('../../apps/api/src/services/matching');

const slot = (day, start, end) => ({ day, start, end });
const requester = {
  id: 'r',
  offeredSkills: [{ skillId: 'python', level: 'advanced' }],
  availability: [slot(1, '18:00', '20:00'), slot(3, '10:00', '12:00')],
};
const guitarist = (extra = {}) => ({
  id: 'c',
  displayName: 'Carla',
  offeredSkills: [{ skillId: 'guitarra', level: 'advanced' }],
  availability: [],
  wantedSkills: [],
  ...extra,
});

describe('overlapMinutes', () => {
  test('suma solo los traslapes del mismo día', () => {
    const other = [slot(1, '19:00', '21:00'), slot(2, '18:00', '20:00')];
    expect(overlapMinutes(requester.availability, other)).toBe(60);
  });

  test('no cuenta dos veces franjas propias que se traslapan', () => {
    const doubled = [slot(1, '18:00', '19:30'), slot(1, '19:00', '20:00')];
    expect(normalize(doubled)).toEqual([{ day: 1, start: 1080, end: 1200 }]);
    expect(overlapMinutes(doubled, [slot(1, '18:00', '20:00')])).toBe(120);
  });

  test('sin disponibilidad devuelve 0', () => {
    expect(overlapMinutes([], requester.availability)).toBe(0);
  });
});

describe('scoreCandidate', () => {
  test('quien no ofrece la habilidad no es candidato', () => {
    expect(scoreCandidate(requester, guitarist({ offeredSkills: [] }), 'guitarra')).toBeNull();
  });

  test('puntaje base = habilidad + nivel + disponibilidad + reputación neutral', () => {
    const c = guitarist({ availability: [slot(1, '18:00', '20:00')] });
    const r = scoreCandidate(requester, c, 'guitarra', { guitarra: 'Guitarra' });
    expect(r.breakdown).toEqual({ skill: 40, level: 10, availability: 10, reciprocity: 0, reputation: 5 });
    expect(r.score).toBe(65);
    expect(r.reasons).toHaveLength(4);
    expect(r.reasons[0]).toContain('Guitarra');
    expect(r.reasons[1]).toContain('2.0 h/semana');
  });

  test('reciprocidad: +15 si el docente quiere aprender algo que yo ofrezco', () => {
    const r = scoreCandidate(requester, guitarist({ wantedSkills: ['python'] }), 'guitarra', { python: 'Python' });
    expect(r.breakdown.reciprocity).toBe(WEIGHTS.reciprocity);
    expect(r.reasons[2]).toContain('Intercambio mutuo');
    expect(r.reasons[2]).toContain('Python');
  });

  test('reputación: usa el promedio de reseñas; sin reseñas es neutral', () => {
    const withReviews = scoreCandidate(requester, guitarist({ ratingAvg: 4.5, ratingCount: 3 }), 'guitarra');
    const without = scoreCandidate(requester, guitarist(), 'guitarra');
    expect(withReviews.breakdown.reputation).toBe(9); // 4.5 / 5 × 10
    expect(without.breakdown.reputation).toBe(5);
  });

  test('la disponibilidad tiene tope (25 pts) y el puntaje máximo es 100', () => {
    const wide = Array.from({ length: 7 }, (_, d) => slot(d, '08:00', '20:00'));
    const c = guitarist({ availability: wide, wantedSkills: ['python'], ratingAvg: 5, ratingCount: 10 });
    const r = scoreCandidate({ ...requester, availability: wide }, c, 'guitarra');
    expect(r.breakdown.availability).toBe(25);
    expect(r.score).toBe(100);
  });
});

describe('rankCandidates', () => {
  const mk = (id, name, level, availability = []) => ({
    id, displayName: name, offeredSkills: [{ skillId: 'guitarra', level }], availability, wantedSkills: [],
  });

  test('ordena por puntaje y es reproducible (mismos datos → mismo orden)', () => {
    const pool = [
      mk('c', 'Carla', 'beginner'),
      mk('a', 'Ana', 'advanced', [slot(1, '18:00', '20:00')]),
      mk('b', 'Beto', 'beginner'),
    ];
    const first = rankCandidates(requester, pool, 'guitarra').map((x) => x.candidate.id);
    const second = rankCandidates(requester, [...pool].reverse(), 'guitarra').map((x) => x.candidate.id);
    expect(first).toEqual(['a', 'b', 'c']); // empate b/c resuelto por nombre
    expect(second).toEqual(first);
  });

  test('excluye al propio solicitante y respeta el límite', () => {
    const pool = [mk('r', 'Yo', 'advanced'), mk('a', 'Ana', 'beginner'), mk('b', 'Beto', 'beginner')];
    expect(rankCandidates(requester, pool, 'guitarra').map((x) => x.candidate.id)).toEqual(['a', 'b']);
    expect(rankCandidates(requester, pool, 'guitarra', { limit: 1 })).toHaveLength(1);
  });
});