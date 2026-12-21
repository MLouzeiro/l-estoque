import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from '../../../lib/supabaseClient'
import { useAuth } from "../../../contexts/AuthContext";
import MarcaDesenvolvedor from "../../../components/marca/MarcaDesenvolvedor";

export default function LoginV2() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (user) navigate("/", { replace: true });
  }, [user, navigate]);

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { error: err } = await supabase.auth.signInWithPassword({ email, password });
      if (err) throw err;
      navigate("/", { replace: true });
    } catch (err) {
      if (err.message?.includes("Invalid login credentials")) {
        setError("E-mail ou senha incorretos. Verifique suas credenciais.");
      } else if (err.message?.includes("Email not confirmed")) {
        setError("E-mail não confirmado. Confirme seu e-mail antes de fazer login.");
      } else {
        setError(err.message || "Erro ao fazer login.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="lsys-v2" style={{ minHeight: "100vh" }}>
      <div className="login-wrap">
        <div className="login-brand">
          <div className="brand-logo">
            <div className="brand-mark">L</div>
            <div className="brand-name">L-ESTOQUE <span>PRO</span></div>
            <div className="ed-pill">Edição Pro</div>
          </div>
          <div className="login-hero">
            <div className="over">GESTÃO INTEGRADA · ESTOQUE + PDV + FINANCEIRO + CRM</div>
            <h1>Controle total do seu negócio,<br />em <em>uma única tela.</em></h1>
            <p>Estoque em tempo real, PDV ágil, financeiro à vista, CRM e NFS-e. Tudo integrado, tudo no mesmo lugar — sem retrabalho, sem planilha.</p>
            <div className="login-points">
              <div className="login-point">
                <div className="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" /><path d="M3 8l9 5 9-5M12 13v8" /></svg></div>
                <div><b>Estoque inteligente</b><span>Saldo por unidade, alertas críticos e histórico completo.</span></div>
              </div>
              <div className="login-point">
                <div className="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="9" cy="21" r="1.5" /><circle cx="18" cy="21" r="1.5" /><path d="M2 3h3l2.6 12.4a2 2 0 002 1.6h8.7a2 2 0 002-1.6L22 7H6" /></svg></div>
                <div><b>PDV com scanner</b><span>Venda em segundos, código de barras integrado.</span></div>
              </div>
              <div className="login-point">
                <div className="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" /></svg></div>
                <div><b>Financeiro à vista</b><span>Receitas, despesas e metas — sempre atualizado.</span></div>
              </div>
            </div>
          </div>
          <div style={{ position: "relative", zIndex: 2, fontSize: ".7rem", color: "#8a94a6" }}>
            © 2026 · <MarcaDesenvolvedor tamanho={18} prefixo="Desenvolvido por" />
          </div>
        </div>

        <div className="login-panel">
          <div className="login-panel-inner">
            <h2>Bem-vindo de volta 👋</h2>
            <p className="sub">Entre com suas credenciais para acessar o painel.</p>

            {error && (
              <div className="login-error">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: 15, height: 15, flexShrink: 0 }}><circle cx="12" cy="12" r="9" /><path d="M12 8v4M12 16h.01" /></svg>
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="login-actions">
              <div className="field">
                <label>E-mail</label>
                <input type="email" required placeholder="voce@empresa.com.br" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="field">
                <label>Senha</label>
                <input type="password" required placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <button className="btn btn-primary" type="submit" disabled={loading} style={{ justifyContent: "center", padding: "13px 16px", fontSize: ".8rem", width: "100%" }}>
                {loading ? "Entrando…" : "Entrar no sistema →"}
              </button>
            </form>

            <div className="login-foot">
              <Link to="/reset-senha">Esqueci minha senha</Link>
              <Link to="/quero-assinar">Ainda não é cliente? Quero assinar</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
