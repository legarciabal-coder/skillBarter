const express = require('express');
const { HttpError, asyncHandler } = require('../utils/errors');
const { docToJson } = require('../utils/serialize');
const { validate } = require('../middleware/validate');
const { adminUserPatchSchema, idParams } = require('../services/schemas');
const { FieldValue } = require('firebase-admin/firestore');

module.exports = function adminRouter({ db, auth }) {
  const router = express.Router();
  router.use(...auth.member, auth.requireRole('admin'));

  const count = async (query) => (await query.count().get()).data().count;

  // Indicadores generales de la comunidad.
  router.get(
    '/stats',
    asyncHandler(async (_req, res) => {
      const statuses = ['pending', 'accepted', 'rejected', 'cancelled', 'completed'];
      const [users, skills, openRequests, ...bySession] = await Promise.all([
        count(db.collection('users')),
        count(db.collection('skills')),
        count(db.collection('learningRequests').where('status', '==', 'open')),
        ...statuses.map((s) => count(db.collection('sessions').where('status', '==', s))),
      ]);
      const completed = await db.collection('sessions').where('status', '==', 'completed').get();
      const minutesExchanged = completed.docs.reduce((sum, d) => sum + d.data().durationMinutes, 0);
      res.json({
        users,
        skills,
        openRequests,
        sessions: Object.fromEntries(statuses.map((s, i) => [s, bySession[i]])),
        minutesExchanged,
      });
    })
  );

  // Auditoría: el saldo de cada billetera debe ser igual a la suma de sus movimientos.
  // (Recorre las colecciones completas: válido para un MVP; en producción se haría por lotes.)
  router.get(
    '/audit',
    asyncHandler(async (_req, res) => {
      const [wallets, txs] = await Promise.all([db.collection('wallets').get(), db.collection('creditTransactions').get()]);
      const sums = new Map();
      for (const d of txs.docs) {
        const t = d.data();
        sums.set(t.userId, (sums.get(t.userId) || 0) + (t.type === 'debit' ? -t.amountMinutes : t.amountMinutes));
      }
      const mismatches = wallets.docs
        .map((w) => ({ userId: w.id, balanceMinutes: w.data().balanceMinutes, ledgerMinutes: sums.get(w.id) || 0 }))
        .filter((w) => w.balanceMinutes !== w.ledgerMinutes);
      res.json({
        ok: mismatches.length === 0,
        walletsChecked: wallets.size,
        transactionsChecked: txs.size,
        totalMinutesInCirculation: wallets.docs.reduce((n, w) => n + w.data().balanceMinutes, 0),
        mismatches,
      });
    })
  );

  router.get(
    '/users',
    asyncHandler(async (_req, res) => {
      const snap = await db.collection('users').orderBy('createdAt', 'desc').limit(100).get();
      res.json(snap.docs.map(docToJson));
    })
  );

  router.patch(
    '/users/:id',
    validate(idParams, 'params'),
    validate(adminUserPatchSchema),
    asyncHandler(async (req, res) => {
      if (req.params.id === req.user.id) {
        throw new HttpError(400, 'CANNOT_MODIFY_SELF', 'No puedes cambiar tu propio rol ni deshabilitarte');
      }
      const ref = db.collection('users').doc(req.params.id);
      if (!(await ref.get()).exists) throw new HttpError(404, 'NOT_FOUND', 'Usuario no encontrado');
      await ref.update({ ...req.body, updatedAt: FieldValue.serverTimestamp() });
      res.json(docToJson(await ref.get()));
    })
  );

  return router;
};