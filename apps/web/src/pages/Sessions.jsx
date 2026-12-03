import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { STATUS, fmtDate, fmtMinutes } from '../hooks';
import ErrorBox from '../components/ErrorBox';

function ReviewForm({ sessionId, onDone }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [error, setError] = useState(null);

  async function submit(e) {
    e.preventDefault();
    setError(null);
    try {
      await api(`/api/sessions/${sessionId}/reviews`, { method: 'POST', body: { rating: Number(rating), comment } });
      onDone();
    } catch (err) {
      setError(err);
    }
  }

  return (
    <form onSubmit={submit} className="row">
      <label>Calificación
        <select value={rating} onChange={(e) => setRating(e.target.value)}>
          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)} ({n})</option>)}
        </select>
      </label>
      <label className="grow">Comentario
        <input value={comment} maxLength={300} onChange={(e) => setComment(e.target.value)} />
      </label>
      <button type="submit">Valorar</button>
      <ErrorBox error={error} />
    </form>
  );
}

export default function Sessions() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    try { setItems(await api('/api/sessions')); } catch (err) { setError(err); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function act(id, action) {
    setError(null);
    setNotice(null);
    setBusy(id);
    try {
      const res = await api(`/api/sessions/${id}/${action}`, { method: 'POST' });
      if (res.alreadyProcessed) setNotice('Esta sesión ya estaba confirmada: no se volvió a cobrar ni a acreditar.');
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section>
      <h1>Mis sesiones</h1>
      <ErrorBox error={error} />
      {notice && <p className="ok">{notice}</p>}
      {items.length === 0 && <p className="muted">Aún no tienes sesiones. Busca a alguien y propón una.</p>}
      <div className="grid">
        {items.map((s) => {
          const iTeach = s.teacherId === user.uid;
          const reviewed = (s.reviewedBy || []).includes(user.uid);
          return (
            <article className="card" key={s.id} data-testid="session">
              <h3>{s.skillName} <span className={`badge ${s.status}`}>{STATUS[s.status]}</span></h3>
              <p>{iTeach ? `Enseñas a ${s.learnerName}` : `Aprendes con ${s.teacherName}`}</p>
              <p className="muted">{fmtDate(s.startAt)} · {fmtMinutes(s.durationMinutes)}</p>
              {s.notes && <p className="muted">“{s.notes}”</p>}
              <div className="row actions">
                {iTeach && s.status === 'pending' && (
                  <>
                    <button disabled={busy === s.id} onClick={() => act(s.id, 'accept')}>Aceptar</button>
                    <button className="secondary" disabled={busy === s.id} onClick={() => act(s.id, 'reject')}>Rechazar</button>
                  </>
                )}
                {!iTeach && s.status === 'accepted' && (
                  <button disabled={busy === s.id} onClick={() => act(s.id, 'confirm')}>Confirmar que se realizó</button>
                )}
                {['pending', 'accepted'].includes(s.status) && (
                  <button className="danger" disabled={busy === s.id} onClick={() => act(s.id, 'cancel')}>Cancelar</button>
                )}
              </div>
              {s.status === 'completed' && (reviewed
                ? <p className="muted">Ya valoraste esta sesión ✔</p>
                : <ReviewForm sessionId={s.id} onDone={load} />)}
            </article>
          );
        })}
      </div>
    </section>
  );
}