import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, HelpCircle, LogOut, Moon, Sun } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { useTheme } from "../../contexts/ThemeContext";
import AjudaDrawer from "../ajuda/AjudaDrawer";

const btn =
  "flex h-8 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-xs font-bold text-slate-200 hover:bg-white/10";

// Barra fina (48px) das telas em tela cheia (PDV), no visual do tema v2.
export default function BarraTelaCheia({ titulo }) {
  const navigate = useNavigate();
  const { user, empresa, signOut, verificarAcessoModulo } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [ajudaAberta, setAjudaAberta] = useState(false);
  // Sem Dashboard (ex.: funcionário do caixa), "Sistema" leva à tela liberada que tem o menu.
  const voltarPara = [["dashboard", "/"], ["mesas", "/mesas"], ["pedidos", "/pedidos"]].find(([tela]) => verificarAcessoModulo(tela))?.[1];
  const nome = user?.user_metadata?.name || user?.email?.split("@")[0] || "";

  return (
    <>
      <header className="fixed left-0 right-0 top-0 z-50 flex h-12 items-center gap-3 border-b border-white/10 bg-[#070b12] px-3 text-white">
        {voltarPara && (
          <button type="button" className={btn} onClick={() => navigate(voltarPara)} title="Voltar ao sistema">
            <ArrowLeft size={15} /> <span className="max-sm:hidden">Sistema</span>
          </button>
        )}
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-600 text-sm font-black">
          {(empresa?.nome || "L").slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 leading-tight">
          <p className="truncate text-sm font-black">{titulo}</p>
          <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-slate-400">{empresa?.nome}</p>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <button type="button" className={btn} onClick={() => setAjudaAberta(true)} title="Ajuda">
            <HelpCircle size={15} /> <span className="max-sm:hidden">Ajuda</span>
          </button>
          <button type="button" className={btn} onClick={toggleTheme} title="Alternar tema" aria-label="Alternar tema">
            {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
          </button>
          {nome && <span className="px-1 text-xs font-bold text-slate-400 max-md:hidden">{nome}</span>}
          <button
            type="button"
            className={btn}
            onClick={async () => { await signOut(); navigate("/login", { replace: true }); }}
            title="Sair"
            aria-label="Sair"
          >
            <LogOut size={15} />
          </button>
        </div>
      </header>
      <AjudaDrawer open={ajudaAberta} onClose={() => setAjudaAberta(false)} />
    </>
  );
}
