import { useState } from 'react';
import { api } from '../api';
import ErrorBox from './ErrorBox';

// Formulario para proponer una sesión a un docente.
export default function ProposeForm({ teacher, skillId }) {
  const [startAt, setStartAt] = useState('');
  const [durationMinutes, setDuration] = useState(60);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError(null);
    try {
      await api('/api/sessions', {
        method: 'POST',
        body: {
          teacherId: teacher.id,
          skillId,
          startAt: new Date(startAt).toISOString(),
          durationMinutes: Number(durationMinutes),
          notes,
        },
      });
      setSent(true);
    } catch (err) {
      setError(err);
    }
  }

  if (sent) return <p className="ok">Propuesta enviada ✔ Revisa “Sesiones”.</p>;
  return (
    <form onSubmit={submit} className="row">
      <label>Fecha y hora
        <input type="datetime-local" required value={startAt} onChange={(e) => setStartAt(e.target.value)} />
      </label>
      <label>Duración
        <select value={durationMinutes} onChange={(e) => setDuration(e.target.value)}>
          {[30, 60, 90, 120].map((m) => <option key={m} value={m}>{m} min</option>)}
        </select>
      </label>
      <label className="grow">Mensaje (opcional)
        <input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} />
      </label>
      <button type="submit">Enviar propuesta</button>
      <ErrorBox error={error} />
    </form>
  );
}