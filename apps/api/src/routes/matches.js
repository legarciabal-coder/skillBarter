const express = require('express');
const { HttpError, asyncHandler } = require('../utils/errors');
const { validate } = require('../middleware/validate');
const { matchesQuerySchema } = require('../services/schemas');
const { loadSkillNames, findMatches } = require('../services/matchService');

module.exports = function matchesRouter({ db, auth }) {
  const router = express.Router();

  // Docentes recomendados para UNA habilidad, con puntaje y explicación.
  router.get(
    '/',
    ...auth.member,
    validate(matchesQuerySchema, 'query'),
    asyncHandler(async (req, res) => {
      const { skillId } = req.query;
      const names = await loadSkillNames(db);
      if (!names[skillId]) throw new HttpError(400, 'UNKNOWN_SKILL', `Habilidades inexistentes: ${skillId}`);
      res.json(await findMatches(db, req.user, skillId, names, 10));
    })
  );

  // Recomendaciones automáticas: las 3 mejores coincidencias para cada tema que quiero aprender.
  router.get(
    '/recommendations',
    ...auth.member,
    asyncHandler(async (req, res) => {
      const names = await loadSkillNames(db);
      const wanted = (req.user.wantedSkills || []).filter((id) => names[id]);
      const groups = await Promise.all(
        wanted.map(async (skillId) => ({
          skillId,
          skillName: names[skillId],
          matches: await findMatches(db, req.user, skillId, names, 3),
        }))
      );
      res.json(groups);
    })
  );

  return router;
};