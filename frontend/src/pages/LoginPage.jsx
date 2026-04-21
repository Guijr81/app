import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../App";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { toast } from "sonner";

// ====================== CONSTANTS ======================

const HTTP_UNAUTHORIZED = 401;
const REDIRECT_DELAY_MS = 1500;

// ====================== COMPONENT ======================

const LoginPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      navigate("/", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      await login(email, password);
      toast.success("Login realizado com sucesso!");
      navigate("/");
    } catch (error) {
      const message = error.response?.data?.detail || "Email ou senha incorretos";
      toast.error(message);
      
      // Redirect to register if unauthorized
      if (error.response?.status === HTTP_UNAUTHORIZED) {
        toast.info("Redirecionando para cadastro...");
        setTimeout(() => navigate("/register"), REDIRECT_DELAY_MS);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-cover bg-center relative"
      style={{
        backgroundImage:
          "url('https://images.pexels.com/photos/6918658/pexels-photo-6918658.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940')",
      }}
    >
      <div className="absolute inset-0 bg-[#050B14]/90 backdrop-blur-sm"></div>

      <div
        className="relative z-10 w-full max-w-md mx-4 p-8 border border-[#48CAE4]/40 bg-[#0A172A]/95 backdrop-blur-xl"
        data-testid="login-form"
      >
        <div className="flex flex-col items-center mb-8">
          <div className="flex flex-col">
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#48CAE4] to-[#023E8A] font-black text-5xl tracking-tighter leading-none font-['Chivo']">
              TW
            </span>
            <span className="text-[0.6rem] tracking-[0.2em] text-[#00B4D8] uppercase mt-1">
              Trade Winner
            </span>
          </div>
          <p className="text-[#94A3B8] text-sm mt-4 italic">
            Domine o mercado em tempo real.
          </p>
        </div>

        <h2 className="text-2xl font-bold text-[#F8FAFC] text-center mb-6 font-['Chivo']">
          Entrar
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-[#94A3B8]">
              E-mail
            </Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu@email.com"
              required
              className="bg-[#050B14] border-[#1E293B] text-white focus:border-[#48CAE4] focus:ring-1 focus:ring-[#48CAE4] rounded-none"
              data-testid="login-email-input"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-[#94A3B8]">
              Senha
            </Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              className="bg-[#050B14] border-[#1E293B] text-white focus:border-[#48CAE4] focus:ring-1 focus:ring-[#48CAE4] rounded-none"
              data-testid="login-password-input"
            />
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full bg-[#023E8A] hover:bg-[#00B4D8] text-white rounded-none border border-[#48CAE4]/30 font-medium py-3 transition-colors"
            data-testid="login-submit-button"
          >
            {loading ? "Entrando..." : "Entrar"}
          </Button>
        </form>

        <p className="text-center text-[#94A3B8] text-sm mt-6">
          Não tem uma conta?{" "}
          <Link
            to="/register"
            className="text-[#48CAE4] hover:text-[#00B4D8] transition-colors"
          >
            Cadastre-se
          </Link>
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
