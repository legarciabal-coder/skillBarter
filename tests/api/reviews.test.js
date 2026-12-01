const { db, api, as, clearFirestore, seedSkills, registerUser, futureIso } = require('./helpers');

beforeEach(async () => {
  await clearFirestore();
  await seedSkills();
  await registerUser('ana', { displayName: 'Ana', offeredSkills: [{ skillId: 'guitarra', level: 'advanced' }] });
  await registerUser('beto', { displayName: 'Beto' });
});

async function session({ complete = true } = {}) {
  const s = (await api().post('/api/sessions').set(as('beto')).send({
    teacherId: 'ana', skillId: 'guitarra', startAt: futureIso(24), durationMinutes: 60,
  })).body;
  await api().post(`/api/sessions/${s.id}/accept`).set(as('ana'));
  if (complete) await api().post(`/api/sessions/${s.id}/confirm`).set(as('beto'));
  return s;
}
const review = (id, uid, body) => api().post(`/api/sessions/${id}/reviews`).set(as(uid)).send(body);

describe('Valoraciones de sesiones completadas', () => {
  test('el alumno valora al docente y se actualiza su promedio', async () => {
    const s = await session();
    expect((await review(s.id, 'beto', { rating: 5, comment: 'Excelente clase' })).status).toBe(201);
    const ana = (await db.collection('users').doc('ana').get()).data();
    expect(ana).toMatchObject({ ratingCount: 1, ratingSum: 5, ratingAvg: 5 });
    expect((await db.collection('sessions').doc(s.id).get()).data().reviewedBy).toEqual(['beto']);
  });

  test('ambas personas pueden valorarse mutuamente; el promedio acumula', async () => {
    const s1 = await session();
    const s2 = await session();
    await review(s1.id, 'beto', { rating: 5 });
    await review(s2.id, 'beto', { rating: 4 });
    await review(s1.id, 'ana', { rating: 3 });
    const ana = (await db.collection('users').doc('ana').get()).data();
    expect(ana.ratingAvg).toBe(4.5);
    expect((await db.collection('users').doc('beto').get()).data().ratingAvg).toBe(3);
  });

  test('no se valora dos veces la misma sesión (409)', async () => {
    const s = await session();
    await review(s.id, 'beto', { rating: 5 });
    const dup = await review(s.id, 'beto', { rating: 1 });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('ALREADY_REVIEWED');
    expect((await db.collection('users').doc('ana').get()).data().ratingCount).toBe(1);
  });

  test('solo se valoran sesiones completadas', async () => {
    const s = await session({ complete: false });
    const res = await review(s.id, 'beto', { rating: 5 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SESSION_NOT_COMPLETED');
  });

  test('una persona ajena no puede valorar (403)', async () => {
    await registerUser('zoe', { displayName: 'Zoe' });
    const s = await session();
    expect((await review(s.id, 'zoe', { rating: 5 })).status).toBe(403);
  });

  test('valida el rango de la calificación (1 a 5)', async () => {
    const s = await session();
    expect((await review(s.id, 'beto', { rating: 0 })).status).toBe(400);
    expect((await review(s.id, 'beto', { rating: 6 })).status).toBe(400);
    expect((await review(s.id, 'beto', { rating: 4.5 })).status).toBe(400);
  });

  test('las reseñas recibidas son consultables', async () => {
    const s = await session();
    await review(s.id, 'beto', { rating: 5, comment: 'Muy buena' });
    const res = await api().get('/api/users/ana/reviews').set(as('beto'));
    expect(res.status).toBe(200);
    expect(res.body[0]).toMatchObject({ rating: 5, comment: 'Muy buena', reviewerName: 'Beto' });
  });
});