import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import ErrorBox from '../components/ErrorBox';
import MatchCard from '../components/MatchCard';

// Recomendaciones automáticas a partir de los temas que el miembro dijo querer aprender.
export default function Recommendations() {
  const [groups, setGroups] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api('/api/matches/recommendations').then(setGroups).catch(setError);
  }, []);

  return (
    <section>
      <h1>Recomendado para ti</h1>
      <p className="muted">Calculado con tus temas de interés, tu disponibilidad, el intercambio mutuo y la reputación.</p>
      <ErrorBox error={error} />
      {groups && groups.length === 0 && (
        <p className="muted">Marca temas que quieres aprender en <Link to="/perfil">Mi perfil</Link> para recibir recomendaciones.</p>
      )}
      {groups?.map((g) => (
        <div key={g.skillId}>
          <h2>{g.skillName}</h2>
          {g.matches.length === 0 && <p className="muted">Todavía nadie ofrece esta habilidad.</p>}
          <div className="grid">
            {g.matches.map((m) => <MatchCard key={m.user.id} match={m} skillId={g.skillId} />)}
          </div>
        </div>
      ))}
    </section>
  );
}