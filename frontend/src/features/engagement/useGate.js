import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

// Fitur interaksi hanya untuk user login. Guest yang menekan tombol dibawa ke halaman login,
// lalu kembali ke halaman ini setelah masuk.
export function useGate() {
  const { user } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  return (fn) =>
    user ? fn() : nav("/masuk", { state: { from: loc.pathname + loc.search } });
}
