const { api, as, clearFirestore, seedSkills, registerUser } = require('./helpers');

beforeEach(async () => {
  await clearFirestore();
  await seedSkills();
});

const evening = [{ day: 1, start: '18:00', end: '20:00' }];

test('GET /api/matches devuelve docentes ordenados con puntaje y razones', async () => {
  await registerUser('yo', { displayName: 'Yo', availability: evening });
  await registerUser('ana', { displayName: 'Ana', offeredSkills: [{ skillId: 'guitarra', level: 'advanced' }], availability: evening });
  await registerUser('beto', { displayName: 'Beto', offeredSkills: [{ skillId: 'guitarra', level: 'advanced' }], availability: [{ day: 5, start: '08:00', end: '09:00' }] });
  await registerUser('carla', { displayName: 'Carla', offeredSkills: [{ skillId: 'python', level: 'advanced' }] });

  const res = await api().get('/api/matches?skillId=guitarra').set(as('yo'));
  expect(res.status).toBe(200);
  expect(res.body.map((m) => m.user.displayName)).toEqual(['Ana', 'Beto']); // Carla no ofrece guitarra
  expect(res.body[0]).toMatchObject({ score: 65, overlapMinutes: 120 });
  expect(res.body[1].score).toBe(55);
  expect(res.body[0].reasons).toHaveLength(4);
  expect(res.body[0].user.email).toBeUndefined();
});

test('el intercambio mutuo sube la posición de un docente', async () => {
  await registerUser('yo', { displayName: 'Yo', offeredSkills: [{ skillId: 'python', level: 'advanced' }] });
  await registerUser('ana', { displayName: 'Ana', offeredSkills: [{ skillId: 'guitarra', level: 'advanced' }] });
  await registerUser('beto', {
    displayName: 'Beto',
    offeredSkills: [{ skillId: 'guitarra', level: 'advanced' }],
    wantedSkills: ['python'], // quiere aprender lo que yo ofrezco
  });
  const res = await api().get('/api/matches?skillId=guitarra').set(as('yo'));
  expect(res.body.map((m) => m.user.displayName)).toEqual(['Beto', 'Ana']);
  expect(res.body[0].breakdown.reciprocity).toBe(15);
});

test('GET /api/matches/recommendations agrupa mejores coincidencias por tema deseado', async () => {
  await registerUser('yo', { displayName: 'Yo', wantedSkills: ['guitarra', 'python'] });
  await registerUser('ana', { displayName: 'Ana', offeredSkills: [{ skillId: 'guitarra', level: 'advanced' }] });
  const res = await api().get('/api/matches/recommendations').set(as('yo'));
  expect(res.status).toBe(200);
  expect(res.body.map((g) => g.skillId)).toEqual(['guitarra', 'python']);
  expect(res.body[0].matches[0].user.displayName).toBe('Ana');
  expect(res.body[1].matches).toEqual([]); // nadie ofrece python todavía
});

test('exige el parámetro skillId', async () => {
  await registerUser('yo', { displayName: 'Yo' });
  expect((await api().get('/api/matches').set(as('yo'))).status).toBe(400);
});