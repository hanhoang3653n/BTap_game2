import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type Phase = 'idle' | 'playing' | 'finished';

export function App() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [difficulty, setDifficulty] = useState<number>(2);
  const [score, setScore] = useState<number>(0);
  const [best, setBest] = useState<number>(Number(localStorage.getItem('fbBest') || '0'));
  const [last, setLast] = useState<number>(Number(localStorage.getItem('fbLast') || '0'));
  const [lastDiff, setLastDiff] = useState<number>(Number(localStorage.getItem('fbLastDiff') || '1'));
  const [history, setHistory] = useState<number[]>(() => { try { return JSON.parse(localStorage.getItem('fbHistory') || '[]'); } catch { return []; } });
  const [isConnected, setIsConnected] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  // game state
  const bird = useRef({ x: 120, y: 160, vy: 0 });
  const pipes = useRef<{ x: number; gapY: number; gapH: number; w: number }[]>([]);

  useEffect(() => {
    const t = setTimeout(() => setIsConnected(false), 100);
    return () => clearTimeout(t);
  }, []);

  const persist = (lastVal: number, bestVal: number, historyVals: number[], lastD: number) => {
    localStorage.setItem('fbLast', String(lastVal));
    localStorage.setItem('fbBest', String(bestVal));
    localStorage.setItem('fbLastDiff', String(lastD));
    localStorage.setItem('fbHistory', JSON.stringify(historyVals));
  };

  const startOnChain = async (d: number) => {
    // TODO: call IActions.start_game(difficulty=d)
  };
  const endOnChain = async (sc: number) => {
    // TODO: call IActions.submit_score(score=sc)
  };

  const resetWorld = useCallback(() => {
    bird.current = { x: 120, y: 160, vy: 0 };
    pipes.current = [];
    setScore(0);
  }, []);

  const spawnPipe = useCallback((canvas: HTMLCanvasElement) => {
    const gapHBase = 80;
    const gapH = Math.max(60, gapHBase - difficulty * 6);
    const topMin = 20; const bottomMin = 20;
    const gapY = Math.floor(Math.random() * (canvas.height - gapH - topMin - bottomMin)) + topMin;
    pipes.current.push({ x: canvas.width + 40, gapY, gapH, w: 40 });
    if (pipes.current.length > 5) pipes.current.shift();
  }, [difficulty]);

  const start = useCallback(async () => {
    const d = Math.max(1, Math.min(5, difficulty));
    await startOnChain(d);
    resetWorld();
    const canvas = canvasRef.current; if (canvas) { spawnPipe(canvas); }
    setPhase('playing');
  }, [difficulty, resetWorld, spawnPipe]);

  const gameOver = useCallback(async () => {
    const sc = score;
    await endOnChain(sc);
    const newLast = sc;
    const newBest = Math.max(best, newLast);
    const newHistory = [...history, newLast].slice(-10);
    setLast(newLast);
    setBest(newBest);
    setLastDiff(difficulty);
    setHistory(newHistory);
    persist(newLast, newBest, newHistory, difficulty);
    setPhase('finished');
  }, [score, best, history, difficulty]);

  const tick = useCallback(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // physics
    bird.current.vy += 0.4; // gravity
    bird.current.y += bird.current.vy;
    if (bird.current.y < 0) bird.current.y = 0;
    if (bird.current.y > canvas.height) { cancelAnimationFrame(rafRef.current!); rafRef.current = null; gameOver(); return; }

    // pipes movement and collisions
    const speed = 2 + difficulty * 0.5;
    let passed = false;
    for (const p of pipes.current) {
      p.x -= speed;
      // draw pipes
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(p.x, 0, p.w, p.gapY);
      ctx.fillRect(p.x, p.gapY + p.gapH, p.w, canvas.height - (p.gapY + p.gapH));
      // collision
      const bx = bird.current.x, by = bird.current.y, br = 8;
      const inX = bx + br > p.x && bx - br < p.x + p.w;
      const hitTop = by - br < p.gapY;
      const hitBottom = by + br > p.gapY + p.gapH;
      if (inX && (hitTop || hitBottom)) { cancelAnimationFrame(rafRef.current!); rafRef.current = null; gameOver(); return; }
      // score: when center passes pipe center
      if (!passed && p.x + p.w < bx - br) { passed = true; }
    }
    if (passed) setScore((s: number) => s + 1);

    // spawn new pipes
    if (pipes.current.length === 0 || pipes.current[pipes.current.length - 1].x < canvas.width - 140) spawnPipe(canvas);
    // cull old
    if (pipes.current.length && pipes.current[0].x + pipes.current[0].w < -20) pipes.current.shift();

    // draw bird
    ctx.beginPath(); ctx.arc(bird.current.x, bird.current.y, 8, 0, Math.PI * 2); ctx.fillStyle = '#22c55e'; ctx.fill();

    // hud
    ctx.fillStyle = '#94a3b8'; ctx.font = '12px system-ui'; ctx.fillText(`Score: ${score}`, 10, 16);
    ctx.fillText(`Diff: ${difficulty}`, 420, 16);

    rafRef.current = requestAnimationFrame(tick);
  }, [gameOver, difficulty, score, spawnPipe]);

  useEffect(() => {
    if (phase === 'playing' && !rafRef.current) rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; } };
  }, [phase, tick]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'playing') return;
      if (e.code === 'Space' || e.key === ' ') {
        bird.current.vy = -6 - difficulty * 0.8;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); };
  }, [phase, difficulty]);

  const color = useMemo(() => {
    if (phase === 'playing') return '#16a34a';
    if (phase === 'finished') return '#0ea5e9';
    return '#334155';
  }, [phase]);

  return (
    <div className="container">
      <h1>Flappy Bird (Dojo)</h1>
      <p className="sub">Fly through pipes. Space to flap. Best score is saved on-chain when connected.</p>

      {!isConnected && (
        <div className="status offline">
          <span>🔴 Offline Mode - Scores saved locally</span>
        </div>
      )}

      <div className="panel" style={{ background: color }}>
        {phase === 'idle' && (
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div className="msg" style={{ marginBottom: '.5rem' }}>Pick difficulty (1–5), then Start. Press Space to flap.</div>
            <div style={{ display: 'flex', gap: '.6rem', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
              <label>Difficulty <input type="number" min={1} max={5} value={difficulty} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDifficulty(Number(e.target.value))} style={{ width: 120, padding: '.4rem', borderRadius: 6, border: '1px solid #475569', background: '#111827', color: '#e5e7eb' }} /></label>
            </div>
          </div>
        )}
        {phase !== 'idle' && (
          <div className="result" style={{ textAlign: 'center' }}>
            <div className="msg" style={{ marginBottom: '.5rem' }}>Score: <strong>{score}</strong> · Diff: <strong>{difficulty}</strong></div>
            <canvas ref={canvasRef} width={480} height={320} style={{ background: '#0b1220', borderRadius: 6, border: '1px solid #334155' }} />
          </div>
        )}
        {phase === 'finished' && (
          <div className="result">
            <div>Last Score: <strong>{last}</strong> · Best Score: <strong>{best}</strong> · Last Diff: <strong>{lastDiff}</strong></div>
          </div>
        )}
      </div>

      <div className="actions">
        <button onClick={start} disabled={phase === 'playing'}>Start</button>
        <button onClick={() => gameOver()} disabled={phase !== 'playing'}>End</button>
        <button onClick={() => { setPhase('idle'); setScore(0); }}>Reset</button>
      </div>

      {history.length > 0 && (
        <div className="history">
          <h3>Recent Scores</h3>
          <div className="history-list">
            {history.slice().reverse().map((t: number, i: number) => (
              <span key={i} className="time-badge">{t}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
