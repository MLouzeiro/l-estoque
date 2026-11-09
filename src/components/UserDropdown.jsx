import React, { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { User, LogOut, Settings, ChevronDown } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";

export default function UserDropdown() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  // Fecha ao clicar fora
  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await signOut();
    navigate("/login");
  };

  return (
    <div className="relative" ref={menuRef}>
      <button 
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-lg hover:bg-white/10 transition-colors group"
      >
        <div className="w-8 h-8 bg-slate-700 rounded-full flex items-center justify-center text-slate-300 group-hover:bg-purple-600 group-hover:text-white transition-colors">
          <User size={16} />
        </div>
        <div className="text-left hidden md:block">
          <div className="text-xs font-bold text-slate-200 group-hover:text-white">Minha Conta</div>
          <div className="text-[10px] text-slate-500 truncate max-w-[100px] group-hover:text-slate-300">{user?.email}</div>
        </div>
        <ChevronDown size={14} className={`text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-200 z-50">
          <div className="p-3 border-b border-slate-50">
            <p className="text-xs font-bold text-slate-400 uppercase">Logado como</p>
            <p className="text-sm font-bold text-slate-800 truncate">{user?.email}</p>
          </div>

          <div className="p-2">
            <Link 
              to="/perfil" 
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 px-3 py-2 text-sm font-medium text-slate-600 rounded-lg hover:bg-slate-50 hover:text-purple-600 transition-colors"
            >
              <Settings size={16} /> Meu Perfil / Senha
            </Link>
            
            <button 
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3 py-2 text-sm font-medium text-red-500 rounded-lg hover:bg-red-50 transition-colors mt-1"
            >
              <LogOut size={16} /> Sair do Sistema
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
