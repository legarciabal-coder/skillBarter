import { useState } from 'react';
import { DAYS, LEVELS, fmtMinutes } from '../hooks';
import ProposeForm from './ProposeForm';

// Tarjeta de coincidencia: puntaje, desglose explicable y acción para proponer sesión.
export default function MatchCard({ match, skillId }) {
  const { user: u, score, reasons, overlapMinutes } = match;
  const [open, setOpen] = useState(false);
  const offer = u.offeredSkills.find((o) => o.skillId === skillId);
  return (
    <article className="card">
      <h3>
        {u.displayName} <span className="badge open">{score} pts</span>
        {u.ratingCount > 0 && <span className="stars" title={`${u.ratingCount} reseñas`}> ★ {u.ratingAvg}</span>}
      </h3>
      <p>{u.bio}</p>
      <p><strong>Nivel:</strong> {LEVELS[offer?.level]} · <strong>Horas en común:</strong> {fmtMinutes(overlapMinutes)}/sem</p>
      <ul className="reasons">
        {reasons.map((r, i) => <li key={i}>{r}</li>)}
      </ul>
      <p className="muted">
        {u.availability.length
          ? u.availability.map((s) => `${DAYS[s.day].slice(0, 3)} ${s.start}-${s.end}`).join(' · ')
          : 'Sin disponibilidad registrada'}
      </p>
      {open ? <ProposeForm teacher={u} skillId={skillId} /> : <button type="button" onClick={() => setOpen(true)}>Proponer sesión</button>}
    </article>
  );
}