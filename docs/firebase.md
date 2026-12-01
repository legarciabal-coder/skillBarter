# Esquema de Firebase

## Servicios
- **Authentication:** correo/contraseña.
- **Cloud Firestore:** base de datos principal (modo producción, reglas estrictas).
- **Hosting:** frontend. La API corre fuera de Firebase (Render) y usa el **Admin SDK**.

## Colecciones
| Colección | Documento | Campos principales | Quién escribe |
|---|---|---|---|
| `users` | `{uid}` | displayName, email, role, offeredSkills/offeredSkillIds, wantedSkills, availability, ratingSum/Count/Avg, disabled | API |
| `skills` | `{slug}` | name, category | API (admin) |
| `learningRequests` | `{id}` | requesterId, skillId, description, durationMinutes, status (`open/matched/fulfilled/cancelled`) | API |
| `sessions` | `{id}` | teacherId, learnerId, skillId, startAt, durationMinutes, status, history[], requestId, reviewedBy[] | API (transacciones) |
| `wallets` | `{uid}` | balanceMinutes | API (transacciones) |
| `creditTransactions` | `welcome_{uid}`, `session_{id}_debit`, `session_{id}_credit` | userId, type, amountMinutes, balanceAfter, sessionId, counterpartyId | API (transacciones) |
| `reviews` | `{sessionId}_{reviewerId}` | rating, comment, revieweeId | API (transacciones) |

## Reglas de seguridad (`firebase/firestore.rules`)
Todas las colecciones: **`allow write: if false`** para clientes. Lectura únicamente de lo propio (perfil, billetera, movimientos, sesiones donde se participa); catálogo, solicitudes y reseñas legibles para usuarios autenticados. Probadas en `tests/rules/`.

## Índices compuestos (`firebase/firestore.indexes.json`)
`sessions(teacherId, createdAt↓)`, `sessions(learnerId, createdAt↓)`, `creditTransactions(userId, createdAt↓)`, `reviews(revieweeId, createdAt↓)`.

## Comandos
```bash
npm run emulators                                            # Auth + Firestore locales (http://localhost:4000)
npx firebase deploy --only firestore --project <id>          # reglas + índices
npx firebase deploy --only hosting   --project <id>          # frontend
npm run seed:skills | npm run seed:demo                      # catálogo / datos ficticios
```