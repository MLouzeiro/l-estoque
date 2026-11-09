import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ShieldCheck, Users, Building2 } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabaseClient";

export default function AdminMenu() {
  const { user } = useAuth();
  const location = useLocation();
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    checkAdmin();
  }, [user]);

  async function checkAdmin() {
    if (!user) return;
    // Busca se é super_admin
    const { data } = await supabase.from('perfis').select('cargo').eq('id', user.id).single();
    if (data?.cargo === 'super_admin') {
      setIsAdmin(true);
    }
  }

  if (!isAdmin) return null; // Se não for admin, não mostra nada

  const isActive = (path) => location.pathname.startsWith(path) 
    ? "bg-purple-600 text-white shadow-lg shadow-purple-900/20" 
    : "text-slate-400 hover:text-white hover:bg-white/10";

  return (
    <div className="flex items-center gap-1 border-l border-slate-700 ml-2 pl-2">
      <div className="text-[10px] font-bold text-slate-500 uppercase px-2 hidden lg:block">Admin</div>
      
      <Link to="/admin" className={`px-3 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-all ${isActive('/admin')}`}>
        <ShieldCheck size={16} />
        <span className="hidden xl:inline">Gestão Global</span>
      </Link>
    </div>
  );
}
