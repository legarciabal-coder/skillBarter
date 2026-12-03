import { useState } from 'react';
import { DAYS, LEVELS, fmtMinutes } from '../hooks';
import ProposeForm from './ProposeForm';

// Tarjeta de coincidencia: puntaje, desglose explicable y acción para proponer sesión.
export default function MatchCard({ match, skillId }) {
  const { user: u, score, reasons, overlapMinutes } = match;
  const [open, setOpen] = useState(false);
  const offer = u.offeredSkills.find((o) => o.skillId === skillId);
  return (
    <article className="card match-card">
      <h3>
        {u.displayName} <span className="badge score">{score} pts</span>
        {u.ratingCount > 0 && <span className="stars" title={`${u.ratingCount} reseñas`}>★ {u.ratingAvg}</span>}
      </h3>
      <p className="bio">{u.bio}</p>
      <p className="meta">
        <span><strong>Nivel:</strong> {LEVELS[offer?.level]}</span>
        <span><strong>Horas en común:</strong> {fmtMinutes(overlapMinutes)}/sem</span>
      </p>
      <ul className="reasons">
        {reasons.map((r, i) => <li key={i}>{r}</li>)}
      </ul>
      {u.availability.length
        ? (
          <ul className="chips slots">
            {u.availability.map((s, i) => <li key={i}>{DAYS[s.day].slice(0, 3)} {s.start}-{s.end}</li>)}
          </ul>
        )
        : <p className="muted">Sin disponibilidad registrada</p>}
      {open ? <ProposeForm teacher={u} skillId={skillId} /> : <button type="button" onClick={() => setOpen(true)}>Proponer sesión</button>}
    </article>
  );
}