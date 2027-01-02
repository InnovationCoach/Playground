import { ArrowRight } from 'lucide-react';

/** One big picture with one thing to do. */
export function BigCard({ art, phoneArt = art, calm, title, line, go, onGo }) {
  return <section className="sky-mission" aria-labelledby="sky-next">
    {!calm && <picture><source media="(max-width: 640px)" srcSet={phoneArt} /><img className="sky-campus" src={art} alt="" /></picture>}
    <div className="sky-mission-copy">
      <div className="sky-mission-words"><h2 id="sky-next" tabIndex={-1}>{title}</h2><p>{line}</p></div>
      <div className="sky-mission-go"><button type="button" className="ls-primary" onClick={onGo}>{go}<ArrowRight size={20} aria-hidden="true" /></button></div>
    </div>
  </section>;
}
