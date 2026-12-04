import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";

export default function SignOutLink({ className, children }) {
  const navigate = useNavigate();
  const [error, setError] = useState("");

  async function signOut(event) {
    event.preventDefault();
    setError("");
    try {
      await api.logout();
      navigate("/login", { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return <><a href="/login" className={className} onClick={signOut}>{children}</a>{error && <span role="alert">{error}</span>}</>;
}