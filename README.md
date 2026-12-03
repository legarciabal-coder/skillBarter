# SkillBarter · Intercambio de habilidades mediante horas

> Proyecto 08 — Lenguajes Modernos de Programación (2026). Flujo central: **Sesión → confirmación → créditos**.

## Problema
Aprender una habilidad suele costar dinero y muchas personas tienen conocimientos que no saben cómo compartir.
Los intercambios informales fallan por falta de confianza: ¿quién cuenta las horas?, ¿quién confirma que la clase ocurrió?

## Objetivo
Una comunidad donde quien **enseña una hora gana una hora** y puede gastarla aprendiendo con otra persona, con un
saldo **auditable y consistente** (sin dobles acreditaciones).

## Alcance del MVP
- Registro/inicio de sesión y dos roles (miembro y administrador).
- Perfil con habilidades ofrecidas, temas a aprender y disponibilidad.
- Catálogo de habilidades, motor de compatibilidad v2 y recomendaciones personalizadas («Para ti»).
- Solicitudes de aprendizaje, sesiones (proponer, aceptar, rechazar, cancelar, confirmar), monedero e historial de movimientos.
- Valoraciones (reseñas) de sesiones completadas y auditoría del libro de créditos.
- Fuera de alcance: pagos reales, videollamadas, chat.

## Roles
| Rol | Puede |
|---|---|
| Miembro | Gestionar su perfil, buscar, publicar solicitudes, proponer/aceptar/confirmar sesiones, valorar y ver su monedero |
| Administrador | Todo lo anterior + gestionar catálogo y miembros, ver indicadores y auditoría |

## Equipo
| Integrante | Rol en el proyecto | GitHub |
|---|---|---|
| Leonardo | Líder de repositorio y documentación, Backend núcleo | legarciabal-coder |
| Kevin | Backend de datos y Firebase | kevingonzalez-maker |
| Jorge | Frontend base, Frontend y QA | jorgenri |

## Tecnología
Node.js 22 · Express 4 · Firebase Authentication · Cloud Firestore · React 19 + Vite · Jest + Supertest.

## Requisitos
Node 22, npm 10, Java 21 (emulador de Firestore), Git.

## Ejecución local
| Servicio | URL local |
|---|---|
| **Frontend (React + Vite)** | `http://localhost:5173` |
| **API (Node.js + Express)** | `http://localhost:3000` (comprobar: `/api/health`) |
| **Emuladores Firebase (UI)** | `http://localhost:4000` (Auth `9099` · Firestore `8080`) |

## Cuentas de prueba (ficticias)
Contraseña de todas: `Demo1234!`

| Correo | Rol |
|---|---|
| `admin@skillbarter.test` | Administrador |
| `ana@skillbarter.test` | Miembro · enseña guitarra e inglés |
| `beto@skillbarter.test` | Miembro · enseña Python y SQL |
| `carla@skillbarter.test` | Miembro · diseño y fotografía |
| `diego@skillbarter.test` | Miembro · cocina y Excel |

## Instalación y ejecución local (con emuladores)
```bash
git clone [https://github.com/legarciabal-coder/skillBarter.git](https://github.com/legarciabal-coder/skillBarter.git)
cd skillBarter
cp .env.example .env
npm install
```

Levanta el proyecto en **3 terminales**:
```bash
# Terminal 1: emuladores locales (requiere Java 21)
npm run emulators

# Terminal 2: datos ficticios de demostración y API (o npm run seed:skills para solo catálogo)
npm run seed:demo
npm run dev:api

# Terminal 3: frontend web
npm run dev:web
```

## Pruebas
```bash
npm test                 # 79 pruebas: 71 de API + 8 de reglas de Firestore
```

Para ejecutar solo la prueba de concurrencia (5 confirmaciones simultáneas):
```bash
npx firebase emulators:exec --only firestore --project demo-skillbarter "npx jest --runInBand -t simultáneas"
```

## Variables de entorno
Ver `.env.example`. **Nunca** se suben archivos `.env`, claves privadas ni credenciales de servicio.

## Documentación
- [Arquitectura](docs/arquitectura.md) · [API](docs/api.md) · [Esquema Firebase](docs/firebase.md) · [Modelo Firestore](docs/modelo-firestore.md)
- [Manual de usuario](docs/manual.md) · [Historias de usuario](docs/historias-usuario.md)
- Revisiones: [R1](docs/revisiones/R1.md) · [R2](docs/revisiones/R2.md) · [R3](docs/revisiones/R3.md)

## Estado
- [x] R1 — 19/11/2026: arquitectura y primera operación con Firebase (`revision-1-2026-11-19`)
- [x] R2 — 26/11/2026: flujo principal e innovación inicial (`revision-2-2026-11-26`)
- [x] R3 — 03/12/2026: MVP terminado y probado (`revision-3-2026-12-03`)