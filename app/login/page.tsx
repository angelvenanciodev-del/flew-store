"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function LoginUnificadoPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [verPass, setVerPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [recuperando, setRecuperando] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  const redirigirPorRol = (usuario: {
    id_user: number;
    id_rol: number;
    name: string;
    apellido: string;
    email: string;
  }) => {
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

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");
    setInfoMsg("");

    const emailLimpio = email.trim().toLowerCase();

    // 1. Intentar autenticación segura con Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: emailLimpio,
      password,
    });

    if (authData?.user) {
      // Buscar perfil en tabla normalizada "user" por auth_id o correo
      let { data: usuario } = await supabase
        .from("user")
        .select("id_user, id_rol, name, apellido, email, auth_id")
        .eq("auth_id", authData.user.id)
        .maybeSingle();

      if (!usuario) {
        const resCorreo = await supabase
          .from("user")
          .select("id_user, id_rol, name, apellido, email, auth_id")
          .ilike("email", emailLimpio)
          .limit(1)
          .maybeSingle();

        usuario = resCorreo.data;

        if (usuario && !usuario.auth_id) {
          await supabase
            .from("user")
            .update({ auth_id: authData.user.id })
            .eq("id_user", usuario.id_user);
        }
      }

      if (!usuario) {
        setErrorMsg("Tu cuenta de acceso existe, pero no encontramos tu perfil de cliente. Regístrate para completarlo.");
        setLoading(false);
        return;
      }

      redirigirPorRol(usuario);
      return;
    }

    // 2. Respaldo para cuentas legacy sin contraseña creada aún en Auth
    const { data: usuarioLegacy } = await supabase
      .from("user")
      .select("id_user, id_rol, name, apellido, email, auth_id")
      .ilike("email", emailLimpio)
      .limit(1)
      .maybeSingle();

    if (usuarioLegacy && !usuarioLegacy.auth_id) {
      redirigirPorRol(usuarioLegacy);
      return;
    }

    setErrorMsg(
      authError?.message === "Invalid login credentials"
        ? "Correo o contraseña incorrectos. Verifica tus datos."
        : authError?.message || "No pudimos iniciar sesión."
    );
    setLoading(false);
  };

  const handleRecuperarPassword = async () => {
    const emailLimpio = email.trim().toLowerCase();
    if (!emailLimpio) {
      setErrorMsg("Escribe primero tu correo electrónico arriba para enviarte el enlace de recuperación.");
      return;
    }
    setRecuperando(true);
    setErrorMsg("");
    setInfoMsg("");

    const { error } = await supabase.auth.resetPasswordForEmail(emailLimpio, {
      redirectTo: `${window.location.origin}/login`,
    });

    setRecuperando(false);
    if (error) {
      setErrorMsg("No se pudo enviar el correo: " + error.message);
    } else {
      setInfoMsg("Te enviamos un enlace a tu correo para restablecer tu contraseña.");
    }
  };

  return (
    <div className="min-h-screen bg-white text-zinc-950 flex flex-col justify-between selection:bg-zinc-950 selection:text-white">
      <div>
        <div className="bg-zinc-950 text-white text-[11px] font-semibold tracking-wider uppercase py-2 px-4 text-center">
          ENVÍOS A TODO MÉXICO 🇲🇽 &nbsp;•&nbsp; ENTREGAS PERSONALES EN PACHUCA, HGO. 📍
        </div>

        <header className="border-b border-zinc-200/80 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 grid grid-cols-3 items-center">
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-600 hover:text-zinc-950 transition"
              >
                <span>←</span>
                <span>Tienda</span>
              </Link>
            </div>

            <div className="text-center">
              <Link
                href="/"
                className="text-xl sm:text-2xl font-black tracking-[0.18em] uppercase text-zinc-950 hover:opacity-80 transition"
              >
                FLEW STORE
              </Link>
            </div>

            <div className="text-right">
              <Link
                href="/registro"
                className="text-xs font-bold uppercase tracking-wider text-zinc-600 hover:text-zinc-950 transition"
              >
                Crear Cuenta
              </Link>
            </div>
          </div>
        </header>
      </div>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-12">
        <div className="w-full max-w-md space-y-8">
          <div className="text-center space-y-2">
            <span className="inline-block text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">
              ACCESO SEGURO
            </span>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight uppercase text-zinc-950">
              INICIAR SESIÓN
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500 max-w-xs mx-auto leading-relaxed">
              Ingresa tu correo y contraseña para consultar pedidos, guardar favoritos o entrar a tu panel.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-black uppercase tracking-wider text-zinc-700">
                Correo electrónico
              </label>
              <input
                required
                type="email"
                placeholder="nombre@correo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-zinc-50 focus:bg-white border border-zinc-200 focus:border-zinc-950 px-4 py-3.5 rounded-2xl text-sm text-zinc-950 outline-none transition"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-black uppercase tracking-wider text-zinc-700">
                  Contraseña
                </label>
                <button
                  type="button"
                  disabled={recuperando}
                  onClick={handleRecuperarPassword}
                  className="text-[11px] font-semibold text-zinc-500 hover:text-zinc-950 underline transition"
                >
                  {recuperando ? "Enviando..." : "¿Olvidaste tu contraseña?"}
                </button>
              </div>

              <div className="relative">
                <input
                  required
                  type={verPass ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-zinc-50 focus:bg-white border border-zinc-200 focus:border-zinc-950 pl-4 pr-12 py-3.5 rounded-2xl text-sm text-zinc-950 outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setVerPass(!verPass)}
                  aria-label="Mostrar u ocultar contraseña"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-950 p-1 transition"
                >
                  {verPass ? (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 p-3.5 rounded-2xl font-medium">
                {errorMsg}
              </div>
            )}

            {infoMsg && (
              <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 p-3.5 rounded-2xl font-medium">
                {infoMsg}
              </div>
            )}

            <button
              disabled={loading}
              type="submit"
              className="w-full bg-zinc-950 text-white font-black text-xs uppercase tracking-[0.15em] py-4 rounded-full hover:bg-zinc-800 transition disabled:opacity-50"
            >
              {loading ? "Verificando credenciales..." : "Entrar a mi cuenta →"}
            </button>
          </form>

          <div className="border-t border-zinc-200 pt-6 text-center space-y-3">
            <p className="text-xs text-zinc-500">¿Aún no tienes cuenta en Flew Store?</p>
            <Link
              href="/registro"
              className="inline-block w-full border border-zinc-300 hover:border-zinc-950 text-zinc-950 font-black text-xs uppercase tracking-[0.15em] py-3.5 rounded-full transition"
            >
              Crear Cuenta Nueva
            </Link>
          </div>
        </div>
      </main>

      <footer className="border-t border-zinc-100 py-6 px-4 text-center text-[11px] text-zinc-400">
        FLEW STORE MX • Streetwear & Gymwear • Pachuca & Todo México
      </footer>
    </div>
  );
}
