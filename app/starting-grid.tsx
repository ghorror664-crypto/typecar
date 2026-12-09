'use client';

import { useState } from 'react';
import { RotateCcw } from 'lucide-react';

const word = 'toshkent';

export function StartingGrid() {
  const [typed, setTyped] = useState('');
  const [mistake, setMistake] = useState(false);
  const finished = typed === word;

  return <div className="starting-grid">
    <div className="starting-car" style={{ transform: `translateX(${typed.length * 1.6}%)` }}>
      <img src="/coupe.webp" alt="Start chizig‘idagi kumush sport mashinasi" width="920" height="265" fetchPriority="high" />
    </div>
    <div className="starter-control">
      <label htmlFor="starter-word">{finished ? 'Marra!' : 'Sinab ko‘ring'}</label>
      <div className="starter-input" data-error={mistake}>
        <span aria-hidden="true"><b>{typed}</b>{word.slice(typed.length)}</span>
        <input id="starter-word" aria-label="toshkent so‘zini yozing" autoComplete="off" autoCapitalize="none" spellCheck={false}
          value={typed} onChange={event => {
            const next = event.target.value.toLowerCase();
            const valid = word.startsWith(next);
            setMistake(!valid);
            if (valid) setTyped(next);
          }} />
      </div>
      {finished && <button aria-label="Qayta yozish" onClick={() => {
        setTyped(''); setMistake(false); document.getElementById('starter-word')?.focus();
      }}><RotateCcw aria-hidden="true" /></button>}
      <span className="starter-note" role="status">{mistake ? 'Harfni tekshiring' : finished ? 'So‘z tugadi' : ''}</span>
    </div>
  </div>;
}
