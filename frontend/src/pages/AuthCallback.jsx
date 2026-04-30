import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../App";
import { toast } from "sonner";

const AuthCallback = () => {
  const { handleOAuthCallback } = useAuth();
  const navigate = useNavigate();
  const hasProcessed = useRef(false);

  useEffect(() => {
    // Use useRef for the processed flag to prevent race conditions under StrictMode
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const processCallback = async () => {
      try {
        // Extract session_id from URL fragment
        const hash = window.location.hash;
        const params = new URLSearchParams(hash.replace("#", ""));
        const sessionId = params.get("session_id");

        if (!sessionId) {
          toast.error("Sessão inválida");
          navigate("/login");
          return;
        }

        // Exchange session_id for user data
        await handleOAuthCallback(sessionId);
        toast.success("Login realizado com sucesso!");
        
        // Clear the hash and navigate to dashboard
        window.history.replaceState(null, "", window.location.pathname);
        navigate("/", { replace: true });
      } catch (error) {
        if (process.env.NODE_ENV === "development") {
          console.error("OAuth callback error:", error);
        }
        toast.error("Erro ao processar login. Tente novamente.");
        navigate("/login");
      }
    };

    processCallback();
  }, [handleOAuthCallback, navigate]);

  return (
    <div className="h-screen flex items-center justify-center bg-[#050B14]">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-[#48CAE4] border-t-transparent rounded-full animate-spin"></div>
        <span className="text-[#94A3B8]">Processando login...</span>
      </div>
    </div>
  );
};

export default AuthCallback;
