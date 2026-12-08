import type { CardData } from "../types";
import Card from "./Card";

interface Props {
  title: string;
  note?: string;
  items: CardData[];
  empty?: string;
  onOpen: (id: number) => void;
}

export default function Row({ title, note, items, empty, onOpen }: Props) {
  if (items.length === 0 && !empty) return null;
  return (
    <section className="row">
      <h2>
        {title}
        {note && <small>{note}</small>}
      </h2>
      {items.length === 0 ? (
        <p className="muted">{empty}</p>
      ) : (
        <div className="row-scroll">
          {items.map((c) => (
            <Card key={c.id} data={c} onOpen={onOpen} />
          ))}
        </div>
      )}
    </section>
  );
}
