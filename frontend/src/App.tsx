import { useState } from "react";
import { hasToken, setToken } from "./api";
import AuthScreen from "./components/AuthScreen";
import Browse from "./components/Browse";
import ProfilePicker from "./components/ProfilePicker";
import type { Profile } from "./types";

export default function App() {
  const [signedIn, setSignedIn] = useState(hasToken());
  const [profile, setProfile] = useState<Profile | null>(null);

  const signOut = () => {
    setToken(null);
    setProfile(null);
    setSignedIn(false);
  };

  if (!signedIn) return <AuthScreen onDone={() => setSignedIn(true)} />;
  if (!profile) return <ProfilePicker onPick={setProfile} onSignOut={signOut} onExpired={signOut} />;
  return <Browse profile={profile} onSwitch={() => setProfile(null)} onSignOut={signOut} />;
}
