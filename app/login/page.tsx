"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function LoginUnificadoPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");

    const { data: usuario, error } = await supabase
      .from("user")
      .select("id_user, id_rol, name, apellido, email")
      .ilike("email", email.trim())
      .limit(1)
      .maybeSingle();

    if (error || !usuario) {
      setErrorMsg(
        error
          ? `Error de conexión: ${error.message}`
          : "No encontramos una cuenta con ese correo. Verifica o regístrate como cliente."
      );
      setLoading(false);
      return;
    }

    try {
      localStorage.setItem("flew_user", JSON.stringify(usuario));
    } catch {}

    if (usuario.id_rol === 1) {
      router.push("/admin");
    } else if (usuario.id_rol === 2) {
      router.push("/empleado");
    } else {
      router.push("/");
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-6">
      <div className="bg-zinc-900 border border-zinc-800 p-8 rounded-2xl max-w-md w-full space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-black tracking-tight">FLEW STORE</h1>
            <p className="text-xs text-zinc-400">Acceso a tu cuenta</p>
          </div>
          <Link href="/" className="text-xs text-cyan-400 hover:underline">
            ← Volver a la tienda
          </Link>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-zinc-400 uppercase">Correo electrónico</label>
            <input
              required
              type="email"
              placeholder="tu@correo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-700 p-3.5 rounded-xl text-sm text-white mt-1 focus:border-cyan-400 outline-none"
            />
          </div>

          {errorMsg && (
            <p className="text-xs text-red-400 bg-red-950/50 border border-red-900 p-3 rounded-lg">
              {errorMsg}
            </p>
          )}

          <button
            disabled={loading}
            type="submit"
            className="w-full bg-cyan-500 text-zinc-950 font-black py-3.5 rounded-xl hover:bg-cyan-400 transition"
          >
            {loading ? "Verificando..." : "INICIAR SESIÓN"}
          </button>
        </form>

        <div className="border-t border-zinc-800 pt-4 text-center">
          <p className="text-xs text-zinc-400">
            ¿Aún no tienes cuenta para comprar?{" "}
            <Link href="/registro" className="text-cyan-400 font-bold hover:underline">
              Regístrate aquí
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}