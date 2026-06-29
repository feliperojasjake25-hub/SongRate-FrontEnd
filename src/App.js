import { useState, useEffect, useRef, useCallback } from 'react';

const STORAGE_KEY = 'songrate_db';
const DIFFICULTIES = {
  easy: { label: 'Fácil', duration: 3200, spawnMin: 1300, spawnMax: 1900, penalty: 1 },
  medium: { label: 'Medio', duration: 2100, spawnMin: 1000, spawnMax: 1450, penalty: 2 },
  hard: { label: 'Difícil', duration: 1300, spawnMin: 650, spawnMax: 1050, penalty: 3 }
};
const LANES = [
  { key: 'A', color: '#ff2d95' },
  { key: 'S', color: '#00f0ff' },
  { key: 'D', color: '#b300ff' },
  { key: 'F', color: '#39ff14' }
];
const PERFECT_START = 0.96;
const PERFECT_END = 1.02;
const HIT_START = 0.76;
const PERFECT_CENTER = 0.99;
const HIT_CENTER = 0.86;
const GAME_DURATION = 30;

function sanitizeInput(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/[<>/]/g, '').trim();
}
function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 14);
}
function Toast({ message, type, visible }) {
  if (!visible) return null;
  const colors = { success: '#39ff14', danger: '#ff2d95', warning: '#ffe600', info: '#00f0ff' };
  return (
    <div className="neon-toast" style={{
      position: 'fixed', top: 20, right: 20, zIndex: 9999,
      background: 'rgba(10, 0, 25, 0.92)', backdropFilter: 'blur(12px)',
      color: '#f0e6ff', padding: '14px 28px', borderRadius: 12,
      border: `1.5px solid ${colors[type] || colors.info}`,
      boxShadow: `0 0 20px ${colors[type] || colors.info}44, 0 0 60px ${colors[type] || colors.info}22`,
      animation: 'toastSlide 0.35s ease', minWidth: 260, maxWidth: 420,
      fontSize: '0.95rem', fontWeight: 500, letterSpacing: '0.3px'
    }}>
      <span style={{
        display: 'inline-block', width: 8, height: 8,
        borderRadius: '50%', background: colors[type] || colors.info,
        marginRight: 10, boxShadow: `0 0 8px ${colors[type] || colors.info}`
      }} />
      {message}
    </div>
  );
}

function UsernamePrompt({ onSet }) {
  const [val, setVal] = useState('');
  const handleSubmit = (e) => {
    e.preventDefault();
    const name = sanitizeInput(val);
    if (!name || name.length < 2) return;
    localStorage.setItem('songrate_username', name);
    onSet(name);
  };
  return (
    <div className="username-overlay">
      <div className="glass-card" style={{ maxWidth: 420, margin: '0 auto', padding: 32 }}>
        <h2 style={{ color: '#f0e6ff', fontSize: '1.5rem', textAlign: 'center', marginBottom: 8, letterSpacing: 3 }}>
          BIENVENIDO A<br />
          <span style={{
            background: 'linear-gradient(135deg, #ff2d95, #00f0ff)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
            fontSize: '2rem', letterSpacing: 6
          }}>SONGRATE</span>
        </h2>
        <p style={{ color: '#9a8ab0', textAlign: 'center', marginBottom: 24, fontSize: '0.85rem' }}>
          Ingresa tu nombre de usuario para comenzar
        </p>
        <form onSubmit={handleSubmit}>
          <input
            className="neon-input" value={val}
            onChange={e => setVal(e.target.value)}
            placeholder="Tu nombre de usuario"
            autoFocus
          />
          <button type="submit" className="neon-btn neon-btn-primary" style={{ width: '100%', marginTop: 16, justifyContent: 'center' }}>
            ENTRAR
          </button>
        </form>
      </div>
    </div>
  );
}

function RhythmArcade({ onClose }) {
  const [screen, setScreen] = useState('menu');
  const [difficulty, setDifficulty] = useState('medium');
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION);

  const [visibleNotes, setVisibleNotes] = useState([]);
  const [displayStats, setDisplayStats] = useState({ score: 0, perfects: 0, hits: 0, misses: 0, combo: 0 });
  const [feedback, setFeedback] = useState(null);

  const notesRef = useRef([]);
  const statsRef = useRef({ score: 0, perfects: 0, hits: 0, misses: 0, combo: 0, maxCombo: 0 });
  const gameRef = useRef('idle');
  const noteIdRef = useRef(0);
  const spawnTimer = useRef(null);
  const tickTimer = useRef(null);
  const countdownTimer = useRef(null);
  const audioRef = useRef(null);

  const cfg = DIFFICULTIES[difficulty];

  const addNote = useCallback(() => {
    if (gameRef.current !== 'running') return;
    const lane = Math.floor(Math.random() * 4);
    const id = noteIdRef.current++;
    notesRef.current = [...notesRef.current, {
      id, key: LANES[lane].key, lane,
      color: LANES[lane].color, spawnTime: Date.now(),
      duration: cfg.duration, status: 'falling'
    }];
    const delay = cfg.spawnMin + Math.random() * (cfg.spawnMax - cfg.spawnMin);
    spawnTimer.current = setTimeout(addNote, delay);
  }, [cfg]);

  const stopGame = (silent) => {
    gameRef.current = 'stopped';
    if (!silent && statsRef.current.score > 0) {
      const hs = parseInt(localStorage.getItem('songrate_highscore') || '0', 10);
      if (statsRef.current.score > hs) localStorage.setItem('songrate_highscore', statsRef.current.score.toString());
      const ms = parseInt(localStorage.getItem('songrate_beststreak') || '0', 10);
      if (statsRef.current.maxCombo > ms) localStorage.setItem('songrate_beststreak', statsRef.current.maxCombo.toString());
    }
    if (spawnTimer.current) clearTimeout(spawnTimer.current);
    if (tickTimer.current) clearInterval(tickTimer.current);
    if (countdownTimer.current) clearInterval(countdownTimer.current);
    if (audioRef.current) { audioRef.current.pause(); audioRef.current.currentTime = 0; }
    notesRef.current = [];
    setVisibleNotes([]);
    if (!silent) setScreen('results');
    else setScreen('menu');
  };

  const startGame = () => {
    notesRef.current = [];
    statsRef.current = { score: 0, perfects: 0, hits: 0, misses: 0, combo: 0, maxCombo: 0 };
    noteIdRef.current = 0;
    setVisibleNotes([]);
    setDisplayStats({ score: 0, perfects: 0, hits: 0, misses: 0, combo: 0 });
    setFeedback(null);
    setTimeLeft(GAME_DURATION);
    setScreen('playing');
    gameRef.current = 'running';

    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.volume = 0.35;
      audioRef.current.play().catch(() => {});
    }

    spawnTimer.current = setTimeout(addNote, 500);
    countdownTimer.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          stopGame(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  useEffect(() => {
    if (screen !== 'playing') return;
    tickTimer.current = setInterval(() => {
      const now = Date.now();
      const active = notesRef.current.filter(n => {
        const elapsed = now - n.spawnTime;
        return elapsed < n.duration * 1.1 && n.status === 'falling';
      });
      const expired = notesRef.current.filter(n => {
        const elapsed = now - n.spawnTime;
        return elapsed >= n.duration * 1.1 && n.status === 'falling';
      });
      if (expired.length > 0) {
        statsRef.current.misses += expired.length;
        statsRef.current.combo = 0;
        statsRef.current.score = Math.max(0, statsRef.current.score - cfg.penalty * expired.length);
        notesRef.current = active;
        setDisplayStats({ ...statsRef.current });
        setFeedback({ type: 'miss', text: 'FALLO' });
        setTimeout(() => setFeedback(null), 300);
      } else {
        notesRef.current = active;
      }
      setVisibleNotes([...active]);
      setDisplayStats(prev => {
        const s = statsRef.current;
        return prev.score !== s.score || prev.combo !== s.combo ? { ...s } : prev;
      });
    }, 80);
    return () => clearInterval(tickTimer.current);
  }, [screen, cfg]);

  useEffect(() => {
    if (screen !== 'playing') return;
    const handleKey = (e) => {
      const key = e.key.toUpperCase();
      if (!['A', 'S', 'D', 'F'].includes(key)) return;
      const now = Date.now();

      let perfectNote = null, perfectDist = Infinity;
      let hitNote = null, hitDist = Infinity;

      for (const n of notesRef.current) {
        if (n.key !== key || n.status !== 'falling') continue;
        const pos = (now - n.spawnTime) / n.duration;

        if (pos >= PERFECT_START && pos <= PERFECT_END) {
          const dist = Math.abs(pos - PERFECT_CENTER);
          if (dist < perfectDist) { perfectDist = dist; perfectNote = n; }
        } else if (pos >= HIT_START && pos < PERFECT_START) {
          const dist = Math.abs(pos - HIT_CENTER);
          if (dist < hitDist) { hitDist = dist; hitNote = n; }
        }
      }

      const chosen = perfectNote || hitNote;
      const isPerfect = !!perfectNote;

      if (chosen) {
        chosen.status = isPerfect ? 'perfect' : 'hit';
        notesRef.current = notesRef.current.filter(n => n.id !== chosen.id);
        setVisibleNotes(prev => prev.filter(n => n.id !== chosen.id));
        statsRef.current.combo += 1;
        const s = statsRef.current;
        if (isPerfect) {
          s.perfects += 1;
          s.score += 80 + Math.min(s.combo, 10) * 5;
        } else {
          s.hits += 1;
          s.score += 30 + Math.min(s.combo, 10) * 2;
        }
        if (s.combo > s.maxCombo) s.maxCombo = s.combo;
        setDisplayStats({ ...s });
        setFeedback({ type: isPerfect ? 'perfect' : 'hit', text: isPerfect ? (s.combo > 2 ? `${s.combo}x PERFECT!` : 'PERFECT') : 'BIEN' });
      } else {
        statsRef.current.combo = 0;
        statsRef.current.misses += 1;
        statsRef.current.score = Math.max(0, statsRef.current.score - cfg.penalty);
        setDisplayStats({ ...statsRef.current });
        setFeedback({ type: 'miss', text: 'FALLO' });
      }
      setTimeout(() => setFeedback(null), 280);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [screen, cfg]);

  useEffect(() => () => {
    if (spawnTimer.current) clearTimeout(spawnTimer.current);
    if (tickTimer.current) clearInterval(tickTimer.current);
    if (countdownTimer.current) clearInterval(countdownTimer.current);
    gameRef.current = 'stopped';
    if (audioRef.current) { audioRef.current.pause(); audioRef.current.currentTime = 0; }
  }, []);

  if (screen === 'results') {
    const s = statsRef.current;
    return (
      <div className="rhythm-arcade">
        <div className="ra-results-modal">
          <h5 className="ra-results-title">RESULTADOS</h5>
          <div className="ra-results-grid">
            <div className="ra-result-item"><span className="ra-result-label">PUNTAJE</span><span className="ra-result-value" style={{ color: '#39ff14' }}>{s.score}</span></div>
            <div className="ra-result-item"><span className="ra-result-label">PERFECT</span><span className="ra-result-value" style={{ color: '#00f0ff' }}>{s.perfects}</span></div>
            <div className="ra-result-item"><span className="ra-result-label">ACIERTOS</span><span className="ra-result-value" style={{ color: '#ffe600' }}>{s.hits}</span></div>
            <div className="ra-result-item"><span className="ra-result-label">FALLOS</span><span className="ra-result-value" style={{ color: '#ff2d95' }}>{s.misses}</span></div>
            <div className="ra-result-item"><span className="ra-result-label">RACHA MÁX</span><span className="ra-result-value" style={{ color: '#b300ff' }}>{s.maxCombo}x</span></div>
            <div className="ra-result-item"><span className="ra-result-label">DIFICULTAD</span><span className="ra-result-value" style={{ color: '#9a8ab0' }}>{cfg.label}</span></div>
          </div>
          <div className="d-flex gap-2 justify-content-center mt-3">
            <button className="neon-btn neon-btn-primary" onClick={() => setScreen('menu')}>JUGAR DE NUEVO</button>
            <button className="neon-btn neon-btn-ghost" onClick={onClose}>CERRAR</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rhythm-arcade">
      <audio ref={audioRef} preload="auto" loop>
        <source src="https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3" type="audio/mpeg" />
      </audio>
      <div className="ra-header">
        <h5>RHYTHM ARCADE</h5>
        <button className="ra-close" onClick={() => { stopGame(true); onClose(); }}>✕</button>
      </div>

      {screen === 'menu' && (
        <div className="ra-menu">
          <div className="ra-lanes-preview">
            {LANES.map(l => (
              <span key={l.key} className="ra-lane-badge" style={{ borderColor: l.color, color: l.color, textShadow: `0 0 10px ${l.color}` }}>{l.key}</span>
            ))}
          </div>
          <p className="ra-desc">Presiona las teclas al ritmo — <strong>30 segundos</strong> de juego</p>
          <p className="ra-highscore">Mejor puntuación: <span>{parseInt(localStorage.getItem('songrate_highscore') || '0', 10)}</span></p>
          <div className="ra-difficulty">
            <span className="neon-label">DIFICULTAD</span>
            <div className="d-flex gap-2 justify-content-center">
              {Object.entries(DIFFICULTIES).map(([k, v]) => (
                <button key={k}
                  className={`ra-diff-btn ${difficulty === k ? 'ra-diff-active' : ''}`}
                  style={{
                    borderColor: difficulty === k ? '#00f0ff' : 'rgba(255,255,255,0.1)',
                    color: difficulty === k ? '#00f0ff' : '#9a8ab0'
                  }}
                  onClick={() => setDifficulty(k)}
                >{v.label}</button>
              ))}
            </div>
          </div>
          <button className="ra-btn ra-btn-start" onClick={startGame}>COMENZAR</button>
        </div>
      )}

      {screen === 'playing' && (
        <div className="ra-game">
          <div className="ra-stats-top">
            <div className="ra-stat-mini"><span className="ra-stat-label">PUNTAJE</span><span className="ra-stat-value" style={{ color: '#39ff14' }}>{displayStats.score}</span></div>
            <div className="ra-stat-mini ra-timer" style={{
              color: timeLeft <= 10 ? '#ff2d95' : '#00f0ff',
              textShadow: timeLeft <= 10 ? '0 0 20px #ff2d95, 0 0 40px rgba(255,45,149,0.3)' : 'none',
              animation: timeLeft <= 10 ? 'timerPulse 0.5s ease-in-out infinite' : 'none'
            }}>
              <span className="ra-stat-label">TIEMPO</span>
              <span className="ra-stat-value">{timeLeft}s</span>
            </div>
            <div className="ra-stat-mini"><span className="ra-stat-label">RACHA</span><span className="ra-stat-value" style={{ color: displayStats.combo > 0 ? '#ffe600' : '#9a8ab0' }}>{displayStats.combo > 0 ? `${displayStats.combo}x` : '-'}</span></div>
          </div>

          {feedback && <div className={`ra-feedback ra-feedback-${feedback.type}`}>{feedback.text}</div>}

          <div className="ra-board">
            {LANES.map((lane, i) => (
              <div key={lane.key} className="ra-lane">
                <div className="ra-lane-notes">
                  {visibleNotes.filter(n => n.lane === i).map(note => {
                    const elapsed = Date.now() - note.spawnTime;
                    const pos = Math.min(elapsed / note.duration, 1.0);
                    const isInPerfect = pos >= PERFECT_START && pos <= PERFECT_END;
                    const isInHit = pos >= HIT_START && pos < PERFECT_START;
                    return (
                      <div key={note.id} className="ra-note" style={{
                        top: `${pos * 88}%`,
                        background: `radial-gradient(circle at 30% 30%, ${note.color}, ${note.color}88)`,
                        boxShadow: `0 0 18px ${note.color}, 0 0 50px ${note.color}33`,
                        borderColor: isInPerfect ? '#ffe600' : isInHit ? note.color : 'transparent',
                        borderWidth: isInPerfect || isInHit ? 2 : 0,
                        borderStyle: 'solid'
                      }}>
                        {note.key}
                      </div>
                    );
                  })}
                </div>
                <div className="ra-lane-hit" style={{ borderColor: lane.color, boxShadow: `0 0 15px ${lane.color}66`, borderWidth: 2 }}>
                  <div className="ra-perfect-zone" style={{
                    position: 'absolute', left: 0, right: 0, top: '50%', height: '30%',
                    transform: 'translateY(-50%)',
                    background: `rgba(255, 230, 0, 0.06)`,
                    borderTop: '1px dashed rgba(255,230,0,0.15)',
                    borderBottom: '1px dashed rgba(255,230,0,0.15)'
                  }} />
                  <span className="ra-lane-key" style={{ color: lane.color, textShadow: `0 0 10px ${lane.color}` }}>{lane.key}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function App() {
  const [username, setUsername] = useState(() => localStorage.getItem('songrate_username') || '');
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ message: '', type: '', visible: false });
  const [editingId, setEditingId] = useState(null);
  const [showGame, setShowGame] = useState(false);
  const [filterAuthor, setFilterAuthor] = useState('all');
  const [filterRating, setFilterRating] = useState(0);
  const toastTimer = useRef(null);
  const [form, setForm] = useState({ title: '', type: 'Canción', rating: 3, review: '' });
  const [gameStats, setGameStats] = useState(() => ({
    highScore: parseInt(localStorage.getItem('songrate_highscore') || '0', 10),
    bestStreak: parseInt(localStorage.getItem('songrate_beststreak') || '0', 10)
  }));
  const [bio, setBio] = useState(() => localStorage.getItem('songrate_bio') || '');
  const [editingBio, setEditingBio] = useState(false);
  const [bioDraft, setBioDraft] = useState('');

  const showToastMsg = (message, type = 'success') => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ message, type, visible: true });
    toastTimer.current = setTimeout(() => setToast(prev => ({ ...prev, visible: false })), 3000);
  };

  useEffect(() => {
    const loadData = async () => {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setReviews(parsed);
            setLoading(false);
            return;
          }
        }
        const res = await fetch('https://jsonplaceholder.typicode.com/posts?_limit=6');
        if (!res.ok) throw new Error(`Error HTTP ${res.status}`);
        const data = await res.json();
        const types = ['Canción', 'Álbum', 'EP'];
        const mapped = data.map((item, i) => {
          const id = generateId();
          return {
            id, title: item.title.substring(0, 45), type: types[i % 3],
            rating: (item.id % 5) + 1, review: item.body.substring(0, 120),
            author: 'API', imageUrl: `https://picsum.photos/400/200?random=${id}`
          };
        });
        setReviews(mapped);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(mapped));
      } catch (err) {
        showToastMsg('Error al cargar datos: ' + err.message, 'danger');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const persistReviews = (updated) => {
    setReviews(updated);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const title = sanitizeInput(form.title);
    const review = sanitizeInput(form.review);

    if (!title) { showToastMsg('El título no puede estar vacío', 'warning'); return; }
    if (title.length < 2) { showToastMsg('El título debe tener al menos 2 caracteres', 'warning'); return; }
    if (!review) { showToastMsg('La reseña no puede estar vacía', 'warning'); return; }
    if (review.length < 5) { showToastMsg('La reseña debe tener al menos 5 caracteres', 'warning'); return; }

    if (editingId) {
      const updated = reviews.map(r =>
        r.id === editingId
          ? { ...r, title, type: form.type, rating: parseInt(form.rating, 10), review }
          : r
      );
      persistReviews(updated);
      showToastMsg('Reseña actualizada correctamente', 'success');
      setEditingId(null);
    } else {
      const id = generateId();
      const newReview = {
        id, title, type: form.type, rating: parseInt(form.rating, 10),
        review, author: username, imageUrl: `https://picsum.photos/400/200?random=${id}`
      };
      persistReviews([newReview, ...reviews]);
      showToastMsg('Reseña creada correctamente', 'success');
    }
    setForm({ title: '', type: 'Canción', rating: 3, review: '' });
  };

  const handleDelete = (id) => {
    persistReviews(reviews.filter(r => r.id !== id));
    showToastMsg('Reseña eliminada', 'danger');
  };

  const startEdit = (review) => {
    setEditingId(review.id);
    setForm({ title: review.title, type: review.type, rating: review.rating, review: review.review });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm({ title: '', type: 'Canción', rating: 3, review: '' });
  };

  const saveBio = () => {
    const cleaned = sanitizeInput(bioDraft);
    if (!cleaned) {
      setBio('');
      localStorage.setItem('songrate_bio', '');
    } else {
      setBio(cleaned);
      localStorage.setItem('songrate_bio', cleaned);
    }
    setEditingBio(false);
  };

  const startEditBio = () => {
    setBioDraft(bio);
    setEditingBio(true);
  };

  const renderStars = (rating) => '★'.repeat(rating) + '☆'.repeat(5 - rating);

  if (!username) return <UsernamePrompt onSet={setUsername} />;

  if (loading) {
    return (
      <div className="app-loading">
        <div className="loading-content">
          <div className="loading-spinner" />
          <p className="loading-text">CARGANDO RESEÑAS</p>
          <div className="loading-bar"><div className="loading-bar-fill" /></div>
        </div>
      </div>
    );
  }

  const filteredReviews = reviews.filter(r => {
    if (filterAuthor === 'mine' && r.author !== username) return false;
    if (filterRating > 0 && r.rating !== filterRating) return false;
    return true;
  });

  const userReviewsCount = reviews.filter(r => r.author === username).length;

  const avgStars = reviews.length > 0
    ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
    : '—';

  const topHits = reviews.filter(r => r.rating === 5).slice(0, 3);

  return (
    <div className="app">
      <Toast message={toast.message} type={toast.type} visible={toast.visible} />
      <div className="bg-overlay" /><div className="grid-overlay" />
      <div className="container-fluid py-4" style={{ position: 'relative', zIndex: 1 }}>

        <header className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-3 px-2">
          <div>
            <h1 className="app-title">SONGRATE</h1>
            <p className="app-subtitle">✦ {username} — {userReviewsCount} reseñas ✦</p>
          </div>
          <button className="neon-btn neon-btn-accent" onClick={() => setShowGame(!showGame)}>
            <span>{showGame ? '✕ CERRAR' : '🎸'} RHYTHM ARCADE</span>
          </button>
        </header>

        {showGame && <RhythmArcade onClose={() => { setShowGame(false); setGameStats({ highScore: parseInt(localStorage.getItem('songrate_highscore') || '0', 10), bestStreak: parseInt(localStorage.getItem('songrate_beststreak') || '0', 10) }); }} />}

        <div className="row g-4 px-2">
          <div className="col-12 col-lg-3">
            <div className="glass-card stats-panel mb-3">
              <div className="card-body p-4">
                <div className="stats-avatar">
                  <span className="stats-avatar-letter">{username.charAt(0).toUpperCase()}</span>
                </div>
                <h5 className="stats-username mb-1">{username}</h5>

                {editingBio ? (
                  <div className="mb-3">
                    <textarea
                      className="neon-input"
                      rows={2}
                      value={bioDraft}
                      onChange={e => setBioDraft(e.target.value)}
                      placeholder="Escribe una breve biografía..."
                      style={{ fontSize: '0.75rem', padding: '6px 10px', resize: 'none' }}
                    />
                    <div className="d-flex gap-2 mt-1">
                      <button className="neon-btn-sm neon-btn-edit" onClick={saveBio} style={{ fontSize: '0.6rem', padding: '4px 12px' }}>GUARDAR</button>
                      <button className="neon-btn-sm" onClick={() => setEditingBio(false)} style={{ fontSize: '0.6rem', padding: '4px 12px', background: 'rgba(255,255,255,0.04)', color: '#9a8ab0', border: '1px solid rgba(255,255,255,0.06)' }}>CANCELAR</button>
                    </div>
                  </div>
                ) : bio ? (
                  <div className="stats-bio mb-3">
                    <p className="stats-bio-text">{bio}</p>
                    <button className="neon-btn-sm" onClick={startEditBio} style={{ fontSize: '0.55rem', padding: '2px 10px', background: 'rgba(255,255,255,0.03)', color: '#7c6a9e', border: '1px solid rgba(255,255,255,0.05)', letterSpacing: '1px' }}>EDITAR BIO</button>
                  </div>
                ) : (
                  <div className="mb-3">
                    <p className="stats-bio-empty">Sin biografía aún.</p>
                    <button className="neon-btn-sm" onClick={startEditBio} style={{ fontSize: '0.55rem', padding: '2px 10px', background: 'rgba(255,255,255,0.03)', color: '#7c6a9e', border: '1px solid rgba(255,255,255,0.05)', letterSpacing: '1px' }}>AÑADIR BIO</button>
                  </div>
                )}

                <div className="stats-divider" />

                <p className="stats-subtitle">ESTADÍSTICAS</p>
                <div className="stats-row">
                  <span className="stats-label">Total reseñas</span>
                  <span className="stats-value">{reviews.length}</span>
                </div>
                <div className="stats-row">
                  <span className="stats-label">Promedio estrellas</span>
                  <span className="stats-value" style={{ color: 'var(--neon-yellow)' }}>{avgStars} ★</span>
                </div>

                <div className="stats-divider" />

                <p className="stats-subtitle">RHYTHM ARCADE</p>
                <div className="stats-row">
                  <span className="stats-label">Mejor puntaje</span>
                  <span className="stats-value" style={{ color: 'var(--neon-green)' }}>{gameStats.highScore}</span>
                </div>
                <div className="stats-row">
                  <span className="stats-label">Racha máxima</span>
                  <span className="stats-value" style={{ color: 'var(--neon-cyan)' }}>{gameStats.bestStreak}x</span>
                </div>
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-6">
            <div className="glass-card mb-3">
              <div className="card-body p-4">
                <h5 className="glass-card-title" style={{ fontSize: '0.85rem', marginBottom: 12 }}>
                  {editingId ? '✎ EDITAR RESEÑA' : '✦ NUEVA RESEÑA'}
                </h5>
                <form onSubmit={handleSubmit}>
                  <div className="row g-2">
                    <div className="col-12 col-md-5">
                      <input type="text" name="title" className="neon-input" value={form.title} onChange={handleFormChange} placeholder="Título" />
                    </div>
                    <div className="col-4 col-md-2">
                      <select name="type" className="neon-select" value={form.type} onChange={handleFormChange}>
                        <option>Canción</option><option>Álbum</option><option>EP</option>
                      </select>
                    </div>
                    <div className="col-4 col-md-2">
                      <select name="rating" className="neon-select" value={form.rating} onChange={handleFormChange}>
                        {[1,2,3,4,5].map(n => (<option key={n} value={n}>{'★'.repeat(n)}{'☆'.repeat(5-n)}</option>))}
                      </select>
                    </div>
                    <div className="col-4 col-md-3">
                      <button type="submit" className="neon-btn neon-btn-primary" style={{ width: '100%', padding: '8px 12px', fontSize: '0.75rem', justifyContent: 'center' }}>
                        {editingId ? 'EDITAR' : 'CREAR'}
                      </button>
                    </div>
                    <div className="col-12">
                      <textarea name="review" className="neon-input" rows={1} value={form.review} onChange={handleFormChange} placeholder="Escribe tu reseña..." />
                    </div>
                    {editingId && (
                      <div className="col-12">
                        <button type="button" className="neon-btn neon-btn-ghost" style={{ padding: '6px 16px', fontSize: '0.7rem' }} onClick={cancelEdit}>CANCELAR EDICIÓN</button>
                      </div>
                    )}
                  </div>
                </form>
              </div>
            </div>

            <div className="d-flex flex-wrap gap-3 align-items-center mb-3">
              <div className="d-flex align-items-center gap-2">
                <span className="neon-label" style={{ margin: 0, fontSize: '0.65rem' }}>AUTOR</span>
                <div className="d-flex gap-1">
                  <button className={`filter-btn ${filterAuthor === 'all' ? 'active' : ''}`} onClick={() => setFilterAuthor('all')}>Todos</button>
                  <button className={`filter-btn ${filterAuthor === 'mine' ? 'active' : ''}`} onClick={() => setFilterAuthor('mine')}>Mis reseñas</button>
                </div>
              </div>
              <div className="d-flex align-items-center gap-2">
                <span className="neon-label" style={{ margin: 0, fontSize: '0.65rem' }}>ESTRELLAS</span>
                <select className="neon-select" style={{ width: 'auto', padding: '4px 10px', fontSize: '0.8rem' }} value={filterRating} onChange={e => setFilterRating(parseInt(e.target.value, 10))}>
                  <option value={0}>Todas</option>
                  {[1,2,3,4,5].map(n => (<option key={n} value={n}>{'★'.repeat(n)}{'☆'.repeat(5-n)}</option>))}
                </select>
              </div>
              <span className="neon-label" style={{ margin: 0, color: '#9a8ab0', fontSize: '0.65rem' }}>{filteredReviews.length} resultados</span>
            </div>

            <div className="row g-3">
              {filteredReviews.length === 0 ? (
                <div className="col-12 text-center py-5">
                  <p className="neon-empty">
                    {filterAuthor === 'mine'
                      ? 'No has creado reseñas aún. ¡Escribe tu primera reseña!'
                      : 'No hay reseñas con ese filtro.'}
                  </p>
                </div>
              ) : (
                filteredReviews.map(review => (
                  <div key={review.id} className="col-12 col-sm-6">
                    <div className="glass-card h-100 review-card d-flex flex-column">
                      <div className="review-img-wrap">
                        <img
                          src={review.imageUrl || `https://picsum.photos/400/200?random=${review.id}`}
                          alt={review.title}
                          className="review-img"
                          loading="lazy"
                        />
                        <div className="review-img-overlay">
                          <span className="review-badge">{review.type}</span>
                        </div>
                      </div>
                      <div className="card-body d-flex flex-column p-3">
                        <h6 className="review-card-title mb-1">{review.title}</h6>
                        <p className="review-author" style={{ color: '#7c6a9e', fontSize: '0.72rem', letterSpacing: 1, marginBottom: 6 }}>
                          por <strong style={{ color: '#9a8ab0' }}>{review.author || 'API'}</strong>
                        </p>
                        <p className="review-stars">{renderStars(review.rating)}</p>
                        <p className="review-text">{review.review}</p>
                        <div className="d-flex gap-2 mt-auto pt-2">
                          {review.author === username && (
                            <>
                              <button className="neon-btn-sm neon-btn-edit" onClick={() => startEdit(review)}>Editar</button>
                              <button className="neon-btn-sm neon-btn-delete" onClick={() => handleDelete(review.id)}>Eliminar</button>
                            </>
                          )}
                          {review.author !== username && (
                            <span className="neon-label" style={{ fontSize: '0.65rem', color: '#5a4a70', margin: 0 }}>SOLO LECTURA</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="col-12 col-lg-3">
            <div className="glass-card mb-4">
              <div className="card-body p-4">
                <h5 className="glass-card-title" style={{ fontSize: '0.85rem', marginBottom: 12 }}>★ TOP 3 HITS</h5>
                {topHits.length === 0 ? (
                  <p className="neon-empty" style={{ fontSize: '0.75rem' }}>Aún no hay reseñas con 5 estrellas</p>
                ) : (
                  <div className="top-hits-list">
                    {topHits.map((hit, i) => (
                      <div key={hit.id} className="top-hit-item">
                        <span className="top-hit-rank" style={{
                          color: i === 0 ? '#ffe600' : i === 1 ? '#00f0ff' : '#b300ff',
                          textShadow: `0 0 10px ${i === 0 ? '#ffe600' : i === 1 ? '#00f0ff' : '#b300ff'}`
                        }}>#{i + 1}</span>
                        <div className="top-hit-info">
                          <span className="top-hit-title">{hit.title}</span>
                          <span className="top-hit-author">por {hit.author}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="glass-card">
              <div className="card-body p-4">
                <h5 className="glass-card-title" style={{ fontSize: '0.85rem', marginBottom: 12, textAlign: 'center' }}>✦ E C U A L I Z A D O R ✦</h5>
                <div className="equalizer">
                  {Array.from({ length: 20 }).map((_, i) => (
                    <div key={i} className="eq-bar" style={{
                      '--h': `${15 + Math.random() * 70}%`,
                      animationDelay: `${Math.random() * 1.5}s`,
                      animationDuration: `${0.4 + Math.random() * 0.8}s`
                    }} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <footer className="text-center mt-4 pt-3">
          <p className="app-footer">SONGRATE © {new Date().getFullYear()} — NEON ARCADE</p>
        </footer>
      </div>
    </div>
  );
}

export default App;
