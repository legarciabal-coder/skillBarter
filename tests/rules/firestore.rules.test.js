// Pruebas de las reglas de seguridad de Firestore (firebase/firestore.rules).
// Verifican que un cliente web NUNCA pueda escribir ni leer datos ajenos.
const fs = require('fs');
const path = require('path');
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');

let env;

beforeAll(async () => {
  // Las denegaciones son lo esperado: evitamos que el SDK las imprima como advertencias.
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const [host, port] = process.env.FIRESTORE_EMULATOR_HOST.split(':');
  env = await initializeTestEnvironment({
    projectId: 'demo-skillbarter-rules',
    firestore: {
      host,
      port: Number(port),
      rules: fs.readFileSync(path.resolve(__dirname, '../../firebase/firestore.rules'), 'utf8'),
    },
  });
  // Datos iniciales escritos sin pasar por las reglas (como lo hace la API con el Admin SDK).
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.doc('skills/guitarra').set({ name: 'Guitarra' });
    await db.doc('users/ana').set({ displayName: 'Ana', role: 'member' });
    await db.doc('users/beto').set({ displayName: 'Beto', role: 'member' });
    await db.doc('wallets/ana').set({ balanceMinutes: 120 });
    await db.doc('creditTransactions/t1').set({ userId: 'ana', amountMinutes: 120 });
    await db.doc('sessions/s1').set({ teacherId: 'ana', learnerId: 'beto' });
  });
});

afterAll(() => env.cleanup());

const asUser = (uid) => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();

describe('Reglas de Firestore', () => {
  test('sin sesión no se lee nada', async () => {
    await assertFails(anon().doc('skills/guitarra').get());
    await assertFails(anon().doc('users/ana').get());
  });

  test('con sesión se lee el catálogo, pero no se escribe', async () => {
    await assertSucceeds(asUser('ana').doc('skills/guitarra').get());
    await assertFails(asUser('ana').doc('skills/yoga').set({ name: 'Yoga' }));
  });

  test('cada usuario solo lee su propio perfil', async () => {
    await assertSucceeds(asUser('ana').doc('users/ana').get());
    await assertFails(asUser('ana').doc('users/beto').get());
  });

  test('nadie puede cambiarse el rol ni editar su perfil directamente', async () => {
    await assertFails(asUser('ana').doc('users/ana').update({ role: 'admin' }));
  });

  test('la billetera es de solo lectura y solo para su dueño: no se pueden regalar horas', async () => {
    await assertSucceeds(asUser('ana').doc('wallets/ana').get());
    await assertFails(asUser('beto').doc('wallets/ana').get());
    await assertFails(asUser('ana').doc('wallets/ana').update({ balanceMinutes: 99999 }));
  });

  test('los movimientos solo los lee su dueño y nadie puede escribirlos', async () => {
    await assertSucceeds(asUser('ana').doc('creditTransactions/t1').get());
    await assertFails(asUser('beto').doc('creditTransactions/t1').get());
    await assertFails(asUser('ana').doc('creditTransactions/t2').set({ userId: 'ana', amountMinutes: 5000 }));
  });

  test('una sesión solo la leen sus dos participantes', async () => {
    await assertSucceeds(asUser('ana').doc('sessions/s1').get());
    await assertSucceeds(asUser('beto').doc('sessions/s1').get());
    await assertFails(asUser('zoe').doc('sessions/s1').get());
    await assertFails(asUser('beto').doc('sessions/s1').update({ status: 'completed' }));
  });

  test('colecciones no declaradas quedan bloqueadas por defecto', async () => {
    await assertFails(asUser('ana').doc('secretos/x').get());
  });
});