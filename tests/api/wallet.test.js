const { db, api, as, clearFirestore, seedSkills, registerUser, makeAdmin, futureIso } = require('./helpers');

beforeEach(async () => {
  await clearFirestore();
  await seedSkills();
  await registerUser('ana', { displayName: 'Ana', offeredSkills: [{ skillId: 'guitarra', level: 'advanced' }] }); // docente
  await registerUser('beto', { displayName: 'Beto' }); // alumno
});

// Crea una sesión de 60 min ya aceptada (lista para confirmar).
async function acceptedSession(durationMinutes = 60) {
  const s = (await api().post('/api/sessions').set(as('beto')).send({
    teacherId: 'ana', skillId: 'guitarra', startAt: futureIso(24), durationMinutes,
  })).body;
  await api().post(`/api/sessions/${s.id}/accept`).set(as('ana'));
  return s;
}
const balance = async (uid) => (await db.collection('wallets').doc(uid).get()).data().balanceMinutes;
const confirm = (id, uid = 'beto') => api().post(`/api/sessions/${id}/confirm`).set(as(uid));

describe('Billetera', () => {
  test('al registrarse recibe 120 min de bienvenida, una sola vez', async () => {
    const first = await api().get('/api/wallet').set(as('ana'));
    const again = await api().get('/api/wallet').set(as('ana'));
    expect(first.body.balanceMinutes).toBe(120);
    expect(again.body.balanceMinutes).toBe(120);
    const ledger = await api().get('/api/wallet/transactions').set(as('ana'));
    expect(ledger.body).toHaveLength(1);
    expect(ledger.body[0]).toMatchObject({ type: 'bonus', amountMinutes: 120 });
  });
});

describe('Transferencia transaccional al confirmar', () => {
  test('PRUEBA FINAL: se acredita una hora UNA sola vez y se observa en el historial', async () => {
    const s = await acceptedSession(60);

    // El docente NO puede confirmar su propia sesión.
    expect((await confirm(s.id, 'ana')).status).toBe(403);

    const done = await confirm(s.id);
    expect(done.status).toBe(200);
    expect(done.body).toMatchObject({ status: 'completed', alreadyProcessed: false });

    expect(await balance('ana')).toBe(180); // 120 + 60
    expect(await balance('beto')).toBe(60); // 120 - 60 (partida doble: los créditos se mueven, no se crean)

    const teacherLedger = (await api().get('/api/wallet/transactions').set(as('ana'))).body;
    expect(teacherLedger.map((t) => t.type)).toEqual(['credit', 'bonus']);
    expect(teacherLedger[0]).toMatchObject({ amountMinutes: 60, balanceAfter: 180, sessionId: s.id, counterpartyId: 'beto' });

    const learnerLedger = (await api().get('/api/wallet/transactions').set(as('beto'))).body;
    expect(learnerLedger[0]).toMatchObject({ type: 'debit', amountMinutes: 60, balanceAfter: 60, counterpartyId: 'ana' });
  });

  test('un reintento de la confirmación es idempotente: 200 y sin mover créditos', async () => {
    const s = await acceptedSession(60);
    await confirm(s.id);
    const retry = await confirm(s.id);
    expect(retry.status).toBe(200);
    expect(retry.body.alreadyProcessed).toBe(true);
    expect(await balance('ana')).toBe(180);
    expect(await balance('beto')).toBe(60);
    const entries = await db.collection('creditTransactions').where('sessionId', '==', s.id).get();
    expect(entries.size).toBe(2); // un débito y un crédito, nunca más
  });

  test('5 confirmaciones simultáneas producen exactamente UNA transferencia', async () => {
    const s = await acceptedSession(60);
    const results = await Promise.all(Array.from({ length: 5 }, () => confirm(s.id)));

    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
    expect(results.filter((r) => r.body.alreadyProcessed === false)).toHaveLength(1);
    expect(await balance('ana')).toBe(180);
    expect(await balance('beto')).toBe(60);
    const entries = await db.collection('creditTransactions').where('sessionId', '==', s.id).get();
    expect(entries.size).toBe(2);
  });

  test('saldo insuficiente: 409, la sesión sigue aceptada y no se mueve nada', async () => {
    const s = await acceptedSession(60);
    await db.collection('wallets').doc('beto').update({ balanceMinutes: 30 }); // el alumno gastó su saldo
    const res = await confirm(s.id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INSUFFICIENT_CREDITS');

    expect((await db.collection('sessions').doc(s.id).get()).data().status).toBe('accepted');
    expect(await balance('ana')).toBe(120);
    expect(await balance('beto')).toBe(30);
    const entries = await db.collection('creditTransactions').where('sessionId', '==', s.id).get();
    expect(entries.size).toBe(0);
  });

  test('no se puede proponer una sesión si el saldo no alcanza', async () => {
    await api().get('/api/wallet').set(as('beto'));
    await db.collection('wallets').doc('beto').update({ balanceMinutes: 30 });
    const res = await api().post('/api/sessions').set(as('beto')).send({
      teacherId: 'ana', skillId: 'guitarra', startAt: futureIso(24), durationMinutes: 60,
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INSUFFICIENT_CREDITS');
  });
}); 

describe('Auditoría del libro de movimientos', () => {
  beforeEach(async () => {
    await registerUser('root', { displayName: 'Admin' });
    await makeAdmin('root');
  });

  test('tras varias operaciones cada saldo coincide con la suma de sus movimientos', async () => {
    await confirm((await acceptedSession(60)).id);
    const res = await api().get('/api/admin/audit').set(as('root'));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true, walletsChecked: 3, mismatches: [] });
    expect(res.body.totalMinutesInCirculation).toBe(360); // 3 usuarios × 120: ninguna hora se crea ni se pierde
  });

  test('detecta un saldo manipulado fuera del libro', async () => {
    await api().get('/api/wallet').set(as('ana'));
    await db.collection('wallets').doc('ana').update({ balanceMinutes: 999 });
    const res = await api().get('/api/admin/audit').set(as('root'));
    expect(res.body.ok).toBe(false);
    expect(res.body.mismatches[0]).toMatchObject({ userId: 'ana', balanceMinutes: 999, ledgerMinutes: 120 });
  });

  test('un miembro no puede consultar la auditoría', async () => {
    expect((await api().get('/api/admin/audit').set(as('ana'))).status).toBe(403);
  });
});