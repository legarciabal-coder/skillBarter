const { FieldValue } = require('firebase-admin/firestore');
const { HttpError } = require('../utils/errors');

const WELCOME_BONUS_MINUTES = 120; // 2 horas de bienvenida para poder empezar a aprender

// Crea la billetera con su bono de bienvenida. Es IDEMPOTENTE: si ya existe no hace nada,
// y el movimiento del bono tiene id determinista ("welcome_<uid>") para que no se duplique.
async function ensureWallet(db, uid) {
  const walletRef = db.collection('wallets').doc(uid);
  const bonusRef = db.collection('creditTransactions').doc(`welcome_${uid}`);
  await db.runTransaction(async (tx) => {
    const wallet = await tx.get(walletRef);
    if (wallet.exists) return;
    tx.create(walletRef, {
      userId: uid,
      balanceMinutes: WELCOME_BONUS_MINUTES,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.create(bonusRef, {
      userId: uid,
      type: 'bonus',
      amountMinutes: WELCOME_BONUS_MINUTES,
      balanceAfter: WELCOME_BONUS_MINUTES,
      sessionId: null,
      counterpartyId: null,
      description: 'Bono de bienvenida',
      createdAt: FieldValue.serverTimestamp(),
    });
  });
}

// TRANSFERENCIA alumno -> docente (partida doble). Debe llamarse DENTRO de una transacción
// y DESPUÉS de haber leído ambas billeteras con tx.get().
//  - Si el alumno no tiene saldo suficiente, lanza 409 y NO se escribe nada.
//  - Los movimientos tienen id determinista ("session_<id>_debit/credit"): tx.create() falla si
//    ya existen, así que es imposible cobrar o acreditar dos veces la misma sesión.
function transferWrites(tx, db, { session, sessionId, learnerWallet, teacherWallet }) {
  const minutes = session.durationMinutes;
  if (learnerWallet.balanceMinutes < minutes) {
    throw new HttpError(
      409,
      'INSUFFICIENT_CREDITS',
      `Saldo insuficiente: necesitas ${minutes} min y tienes ${learnerWallet.balanceMinutes} min`
    );
  }
  const learnerAfter = learnerWallet.balanceMinutes - minutes;
  const teacherAfter = teacherWallet.balanceMinutes + minutes;

  tx.update(db.collection('wallets').doc(session.learnerId), {
    balanceMinutes: learnerAfter,
    updatedAt: FieldValue.serverTimestamp(),
  });
  tx.update(db.collection('wallets').doc(session.teacherId), {
    balanceMinutes: teacherAfter,
    updatedAt: FieldValue.serverTimestamp(),
  });

  tx.create(db.collection('creditTransactions').doc(`session_${sessionId}_debit`), {
    userId: session.learnerId,
    type: 'debit',
    amountMinutes: minutes,
    balanceAfter: learnerAfter,
    sessionId,
    counterpartyId: session.teacherId,
    description: `Aprendiste ${session.skillName} con ${session.teacherName} (${minutes} min)`,
    createdAt: FieldValue.serverTimestamp(),
  });
  tx.create(db.collection('creditTransactions').doc(`session_${sessionId}_credit`), {
    userId: session.teacherId,
    type: 'credit',
    amountMinutes: minutes,
    balanceAfter: teacherAfter,
    sessionId,
    counterpartyId: session.learnerId,
    description: `Enseñaste ${session.skillName} a ${session.learnerName} (${minutes} min)`,
    createdAt: FieldValue.serverTimestamp(),
  });
}

module.exports = { WELCOME_BONUS_MINUTES, ensureWallet, transferWrites };