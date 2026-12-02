import { useAuth } from "./context/AuthContext";
import AuthForm from "./components/AuthForm";
import ChatInterface from "./components/ChatInterface";

export default function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-400 flex items-center justify-center">
        Loading...
      </div>
    );
  }

  return user ? <ChatInterface /> : <AuthForm />;
}