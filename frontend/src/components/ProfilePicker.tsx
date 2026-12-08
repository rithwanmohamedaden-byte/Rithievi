import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError } from "../api";
import type { Profile } from "../types";

interface Props {
  onPick: (p: Profile) => void;
  onSignOut: () => void;
  onExpired: () => void;
}

export default function ProfilePicker({ onPick, onSignOut, onExpired }: Props) {
  const [profiles, setProfiles] = useState<Profile[] | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api.profiles().then((r) => setProfiles(r.items)).catch((e) => {
      if (e instanceof ApiError && e.status === 401) onExpired();
      else setError(e.message);
    });
  }, [onExpired]);

  async function add(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const p = await api.createProfile(name);
      setProfiles((list) => [...(list ?? []), p]);
      setName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add profile");
    }
  }

  return (
    <main className="profiles">
      <h1>Who's watching?</h1>
      {profiles === null && !error && <p className="muted">Loading profiles</p>}
      <ul className="profile-grid">
        {profiles?.map((p) => (
          <li key={p.id}>
            <button className="profile" onClick={() => onPick(p)}>
              <span className="avatar" aria-hidden>{p.name[0]?.toUpperCase()}</span>
              {p.name}
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="inline-form">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New profile name" maxLength={20} required aria-label="New profile name" />
        <button className="btn">Add profile</button>
      </form>
      {error && <p role="alert" className="error">{error}</p>}
      <button className="link" onClick={onSignOut}>Sign out</button>
    </main>
  );
}
