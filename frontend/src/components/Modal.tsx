import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import type { Snapshot, Title } from "../types";
import { img } from "./Card";

interface Props {
  titleId: number;
  profileId: string;
  inList: boolean;
  progress: number;
  onClose: () => void;
  onListChange: (title: Title, add: boolean) => void;
  onProgress: (title: Title, progress: number) => void;
}

export default function Modal({ titleId, profileId, inList, progress, onClose, onListChange, onProgress }: Props) {
  const [title, setTitle] = useState<Title | null>(null);
  const [error, setError] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    api.details(titleId).then(setTitle).catch((e) => setError(e.message));
  }, [titleId]);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const snap = (t: Title): Snapshot => ({ title: t.title, posterPath: t.posterPath, genreIds: t.genreIds });

  async function toggleList(t: Title) {
    try {
      if (inList) await api.removeFromList(profileId, t.id);
      else await api.addToList(profileId, t.id, snap(t));
      onListChange(t, !inList);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update My List");
    }
  }

  // Placeholder for a real player: each press advances progress by 25%.
  async function play(t: Title) {
    const next = progress >= 100 ? 25 : Math.min(100, progress + 25);
    try {
      await api.saveProgress(profileId, t.id, snap(t), next);
      onProgress(t, next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save progress");
    }
  }

  const backdrop = img(title?.backdropPath ?? null, "w780");

  return (
    <div className="scrim" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title?.title ?? "Title details"} onClick={(e) => e.stopPropagation()}>
        <button ref={closeRef} className="close" onClick={onClose} aria-label="Close">×</button>
        {!title && !error && <p className="muted pad">Loading</p>}
        {title && (
          <>
            <div className="modal-art" style={backdrop ? { backgroundImage: `url(${backdrop})` } : undefined} />
            <div className="modal-body">
              <h2>{title.title}</h2>
              <p className="meta">{[title.year, `${title.rating} / 10`].filter(Boolean).join(", ")}</p>
              <p>{title.overview || "No description available."}</p>
              {progress > 0 && progress < 100 && <p className="muted">You're {progress}% through this title.</p>}
              <div className="actions">
                <button className="btn primary" onClick={() => play(title)}>
                  {progress >= 100 ? "Watch again" : progress > 0 ? "Resume" : "Play"}
                </button>
                <button className="btn" onClick={() => toggleList(title)}>
                  {inList ? "Remove from My List" : "Add to My List"}
                </button>
              </div>
            </div>
          </>
        )}
        {error && <p role="alert" className="error pad">{error}</p>}
      </div>
    </div>
  );
}
