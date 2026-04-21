import { useState, useCallback, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../App";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { toast } from "sonner";

// ====================== CONSTANTS ======================

const CPF_LENGTH = 11;
const MIN_PASSWORD_LENGTH = 6;
const HTTP_UNAUTHORIZED = 401;
const REDIRECT_DELAY_MS = 1500;

// ====================== HELPERS ======================

/**
 * Format CPF with dots and dash
 */
const formatCPF = (value) => {
  const numbers = value.replace(/\D/g, "");
  if (numbers.length <= 3) return numbers;
  if (numbers.length <= 6) return `${numbers.slice(0, 3)}.${numbers.slice(3)}`;
  if (numbers.length <= 9) {
    return `${numbers.slice(0, 3)}.${numbers.slice(3, 6)}.${numbers.slice(6)}`;
  }
  return `${numbers.slice(0, 3)}.${numbers.slice(3, 6)}.${numbers.slice(6, 9)}-${numbers.slice(9, CPF_LENGTH)}`;
};

/**
 * Validate registration form
 */
const validateForm = (formData) => {
  if (formData.password !== formData.confirmPassword) {
    return { valid: false, error: "As senhas não coincidem" };
  }
  if (formData.password.length < MIN_PASSWORD_LENGTH) {
    return { valid: false, error: `A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres` };
  }
  return { valid: true };
};

// ====================== COMPONENT ======================

const RegisterPage = () => {
  const [formData, setFormData] = useState({
    name: "",
    username: "",
    cpf: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [loading, setLoading] = useState(false);
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      navigate("/", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === "cpf" ? formatCPF(value) : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const validation = validateForm(formData);
    if (!validation.valid) {
      toast.error(validation.error);
      return;
    }

    setLoading(true);

    try {
      await register({
        name: formData.name,
        username: formData.username,
        cpf: formData.cpf.replace(/\D/g, ""),
        email: formData.email,
        password: formData.password,
      });
      toast.success("Cadastro realizado com sucesso! Faça login para continuar.");
      navigate("/login");
    } catch (err) {
      const message =
        err.response?.data?.detail || "Erro ao fazer cadastro. Tente novamente.";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-cover bg-center relative py-8"
      style={{
        backgroundImage:
          "url('https://images.pexels.com/photos/6918658/pexels-photo-6918658.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940')",
      }}
    >
      <div className="absolute inset-0 bg-[#050B14]/90 backdrop-blur-sm"></div>

      <div
        className="relative z-10 w-full max-w-md mx-4 p-8 border border-[#48CAE4]/40 bg-[#0A172A]/95 backdrop-blur-xl"
        data-testid="register-form"
      >
        {/* Logo */}
        <div className="flex flex-col items-center mb-6">
          <div className="flex flex-col">
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#48CAE4] to-[#023E8A] font-black text-5xl tracking-tighter leading-none font-['Chivo']">
              TW
            </span>
            <span className="text-[0.6rem] tracking-[0.2em] text-[#00B4D8] uppercase mt-1">
              Trade Winner
            </span>
          </div>
        </div>

        <h2 className="text-2xl font-bold text-[#F8FAFC] text-center mb-6 font-['Chivo']">
          Criar Conta
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name" className="text-[#94A3B8]">
              Nome Completo
            </Label>
            <Input
              id="name"
              name="name"
              type="text"
              value={formData.name}
              onChange={handleChange}
              placeholder="Seu nome completo"
              required
              className="bg-[#050B14] border-[#1E293B] text-white focus:border-[#48CAE4] focus:ring-1 focus:ring-[#48CAE4] rounded-none"
              data-testid="register-name-input"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="username" className="text-[#94A3B8]">
              Usuário
            </Label>
            <Input
              id="username"
              name="username"
              type="text"
              value={formData.username}
              onChange={handleChange}
              placeholder="seu_usuario"
              required
              className="bg-[#050B14] border-[#1E293B] text-white focus:border-[#48CAE4] focus:ring-1 focus:ring-[#48CAE4] rounded-none"
              data-testid="register-username-input"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="cpf" className="text-[#94A3B8]">
              CPF
            </Label>
            <Input
              id="cpf"
              name="cpf"
              type="text"
              value={formData.cpf}
              onChange={handleChange}
              placeholder="000.000.000-00"
              maxLength={14}
              required
              className="bg-[#050B14] border-[#1E293B] text-white focus:border-[#48CAE4] focus:ring-1 focus:ring-[#48CAE4] rounded-none"
              data-testid="register-cpf-input"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email" className="text-[#94A3B8]">
              E-mail
            </Label>
            <Input
              id="email"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="seu@email.com"
              required
              className="bg-[#050B14] border-[#1E293B] text-white focus:border-[#48CAE4] focus:ring-1 focus:ring-[#48CAE4] rounded-none"
              data-testid="register-email-input"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-[#94A3B8]">
              Senha
            </Label>
            <Input
              id="password"
              name="password"
              type="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="••••••••"
              required
              className="bg-[#050B14] border-[#1E293B] text-white focus:border-[#48CAE4] focus:ring-1 focus:ring-[#48CAE4] rounded-none"
              data-testid="register-password-input"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword" className="text-[#94A3B8]">
              Confirmar Senha
            </Label>
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              value={formData.confirmPassword}
              onChange={handleChange}
              placeholder="••••••••"
              required
              className="bg-[#050B14] border-[#1E293B] text-white focus:border-[#48CAE4] focus:ring-1 focus:ring-[#48CAE4] rounded-none"
              data-testid="register-confirm-password-input"
            />
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full bg-[#023E8A] hover:bg-[#00B4D8] text-white rounded-none border border-[#48CAE4]/30 font-medium py-3 transition-colors"
            data-testid="register-submit-button"
          >
            {loading ? "Cadastrando..." : "Cadastrar"}
          </Button>
        </form>

        <p className="text-center text-[#94A3B8] text-sm mt-6">
          Já tem uma conta?{" "}
          <Link
            to="/login"
            className="text-[#48CAE4] hover:text-[#00B4D8] transition-colors"
          >
            Entrar
          </Link>
        </p>
      </div>
    </div>
  );
};

export default RegisterPage;
