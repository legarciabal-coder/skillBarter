const { FieldValue } = require('firebase-admin/firestore');
const { HttpError } = require('../utils/errors');

// Cada participante de una sesión COMPLETADA puede valorar a la otra persona una sola vez.
// Id determinista "<sesión>_<autor>" => un segundo intento falla aunque lleguen dos peticiones a la vez.
async function createReview(db, reviewer, sessionId, { rating, comment }) {
  const sessionRef = db.collection('sessions').doc(sessionId);
  const reviewRef = db.collection('reviews').doc(`${sessionId}_${reviewer.id}`);

  await db.runTransaction(async (tx) => {
    const sSnap = await tx.get(sessionRef);
    if (!sSnap.exists) throw new HttpError(404, 'NOT_FOUND', 'Sesión no encontrada');
    const s = sSnap.data();
    if (![s.teacherId, s.learnerId].includes(reviewer.id)) {
      throw new HttpError(403, 'FORBIDDEN', 'Solo los participantes pueden valorar la sesión');
    }
    if (s.status !== 'completed') {
      throw new HttpError(409, 'SESSION_NOT_COMPLETED', 'Solo se valoran sesiones completadas');
    }
    const revieweeId = reviewer.id === s.teacherId ? s.learnerId : s.teacherId;
    const revieweeRef = db.collection('users').doc(revieweeId);

    const [existing, reviewee] = [await tx.get(reviewRef), await tx.get(revieweeRef)];
    if (existing.exists) throw new HttpError(409, 'ALREADY_REVIEWED', 'Ya valoraste esta sesión');

    const sum = (reviewee.data().ratingSum || 0) + rating;
    const count = (reviewee.data().ratingCount || 0) + 1;

    tx.create(reviewRef, {
      sessionId,
      reviewerId: reviewer.id,
      reviewerName: reviewer.displayName,
      revieweeId,
      skillName: s.skillName,
      rating,
      comment,
      createdAt: FieldValue.serverTimestamp(),
    });
    tx.update(revieweeRef, { ratingSum: sum, ratingCount: count, ratingAvg: Math.round((sum / count) * 100) / 100 });
    tx.update(sessionRef, { reviewedBy: FieldValue.arrayUnion(reviewer.id) });
  });
}

module.exports = { createReview };