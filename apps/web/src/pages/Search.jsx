import { useState } from 'react';
import { api } from '../api';
import { useSkills } from '../hooks';
import ErrorBox from '../components/ErrorBox';
import MatchCard from '../components/MatchCard';

export default function Search() {
  const { skills } = useSkills();
  const [skillId, setSkillId] = useState('');
  const [searched, setSearched] = useState('');
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);

  async function search(e) {
    e.preventDefault();
    setError(null);
    try {
      setResults(await api(`/api/matches?skillId=${encodeURIComponent(skillId)}`));
      setSearched(skillId);
    } catch (err) {
      setError(err);
    }
  }

  return (
    <section>
      <form className="card row" onSubmit={search}>
        <label className="grow">¿Qué quieres aprender?
          <select value={skillId} onChange={(e) => setSkillId(e.target.value)} required>
            <option value="">Elige una habilidad…</option>
            {skills.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <button type="submit">Buscar quién la enseña</button>
      </form>
      <ErrorBox error={error} />
      {results && results.length === 0 && <p className="muted">Nadie ofrece esta habilidad todavía.</p>}
      <div className="grid">
        {results?.map((m) => <MatchCard key={m.user.id} match={m} skillId={searched} />)}
      </div>
    </section>
  );
}