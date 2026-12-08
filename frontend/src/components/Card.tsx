import type { CardData } from "../types";

export const img = (path: string | null, size = "w342") =>
  path ? `https://image.tmdb.org/t/p/${size}${path}` : null;

export default function Card({ data, onOpen }: { data: CardData; onOpen: (id: number) => void }) {
  const src = img(data.posterPath);
  return (
    <button className="card" onClick={() => onOpen(data.id)} aria-label={data.title}>
      {src ? <img src={src} alt="" loading="lazy" /> : <span className="card-fallback">{data.title}</span>}
      {data.progress !== undefined && data.progress > 0 && data.progress < 100 && (
        <span className="progress" style={{ width: `${data.progress}%` }} />
      )}
    </button>
  );
}
