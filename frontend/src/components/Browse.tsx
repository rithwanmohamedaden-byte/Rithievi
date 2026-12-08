import { useCallback, useEffect, useMemo, useState } from "react";
import { api, type HistoryItem, type ListItem } from "../api";
import { useDebounced } from "../hooks";
import type { CardData, Profile, Title } from "../types";
import { img } from "./Card";
import Modal from "./Modal";
import Row from "./Row";

interface Props {
  profile: Profile;
  onSwitch: () => void;
  onSignOut: () => void;
}

const toCard = (x: Title | ListItem | HistoryItem): CardData => ({
  id: "tmdbId" in x ? x.tmdbId : x.id,
  title: x.title,
  posterPath: x.posterPath,
  genreIds: x.genreIds,
  progress: "progress" in x ? x.progress : undefined,
});

export default function Browse({ profile, onSwitch, onSignOut }: Props) {
  const [trending, setTrending] = useState<Title[]>([]);
  const [list, setList] = useState<ListItem[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [recs, setRecs] = useState<{ variant: string; items: Title[] }>({ variant: "", items: [] });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState("");
  const debounced = useDebounced(query.trim(), 400);
  const [results, setResults] = useState<Title[] | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);

  const loadRecs = useCallback(() => {
    api.recommendations(profile.id).then(setRecs).catch(() => undefined);
  }, [profile.id]);

  useEffect(() => {
    setLoading(true);
    Promise.all([api.trending(), api.list(profile.id), api.history(profile.id)])
      .then(([t, l, h]) => {
        setTrending(t.items);
        setList(l.items);
        setHistory(h.items);
        loadRecs();
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [profile.id, loadRecs]);

  useEffect(() => {
    if (!debounced) return setResults(null);
    let cancelled = false; // ignore out-of-order responses
    api.search(debounced).then((r) => !cancelled && setResults(r.items)).catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [debounced]);

  const listIds = useMemo(() => new Set(list.map((l) => l.tmdbId)), [list]);
  const progressById = useMemo(() => new Map(history.map((h) => [h.tmdbId, h.progress])), [history]);
  const hero = trending.find((t) => t.backdropPath);

  const onListChange = (t: Title, add: boolean) => {
    setList((cur) =>
      add
        ? [{ tmdbId: t.id, title: t.title, posterPath: t.posterPath, genreIds: t.genreIds }, ...cur]
        : cur.filter((l) => l.tmdbId !== t.id),
    );
    loadRecs();
  };

  const onProgress = (t: Title, progress: number) => {
    const entry: HistoryItem = { tmdbId: t.id, title: t.title, posterPath: t.posterPath, genreIds: t.genreIds, progress };
    setHistory((cur) => [entry, ...cur.filter((h) => h.tmdbId !== t.id)]);
    loadRecs();
  };

  return (
    <div className="browse">
      <header className="topbar">
        <span className="wordmark small">Rithievi</span>
        <input
          className="search"
          type="search"
          placeholder="Search movies"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search movies"
        />
        <button className="link" onClick={onSwitch}>{profile.name}</button>
        <button className="link" onClick={onSignOut}>Sign out</button>
      </header>

      {error && <p role="alert" className="error pad">{error}</p>}

      {results ? (
        <Row
          title={`Results for "${debounced}"`}
          items={results.map(toCard)}
          empty="No matches. Try a different title."
          onOpen={setOpenId}
        />
      ) : (
        <>
          {hero && (
            <section className="hero" style={{ backgroundImage: `url(${img(hero.backdropPath, "w1280")})` }}>
              <div className="hero-copy">
                <p className="muted">Trending this week</p>
                <h1>{hero.title}</h1>
                <p className="hero-overview">{hero.overview}</p>
                <button className="btn primary" onClick={() => setOpenId(hero.id)}>See details</button>
              </div>
            </section>
          )}
          {loading && <p className="muted pad">Loading your rows</p>}
          <Row
            title="Continue watching"
            items={history.filter((h) => h.progress > 0 && h.progress < 100).map(toCard)}
            onOpen={setOpenId}
          />
          <Row
            title="Picked for you"
            note={recs.variant === "cold_start" ? "Watch something and these will get personal" : undefined}
            items={recs.items.map(toCard)}
            onOpen={setOpenId}
          />
          <Row title="My List" items={list.map(toCard)} empty="Nothing saved yet. Open a title and choose Add to My List." onOpen={setOpenId} />
          <Row title="Trending" items={trending.map(toCard)} onOpen={setOpenId} />
        </>
      )}

      {openId !== null && (
        <Modal
          titleId={openId}
          profileId={profile.id}
          inList={listIds.has(openId)}
          progress={progressById.get(openId) ?? 0}
          onClose={() => setOpenId(null)}
          onListChange={onListChange}
          onProgress={onProgress}
        />
      )}
    </div>
  );
}
