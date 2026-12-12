"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

const ESTADOS_MEXICO = [
  "Aguascalientes", "Baja California", "Baja California Sur", "Campeche",
  "Chiapas", "Chihuahua", "Ciudad de México", "Coahuila", "Colima",
  "Durango", "Estado de México", "Guanajuato", "Guerrero", "Hidalgo",
  "Jalisco", "Michoacán", "Morelos", "Nayarit", "Nuevo León", "Oaxaca",
  "Puebla", "Querétaro", "Quintana Roo", "San Luis Potosí", "Sinaloa",
  "Sonora", "Tabasco", "Tamaulipas", "Tlaxcala", "Veracruz", "Yucatán", "Zacatecas"
];

export default function RegistroClientePage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    apellido: "",
    email: "",
    password: "",
    telefono: "",
    calle: "",
    numero: "",
    colonia: "",
    ciudad: "",
    estado: "Hidalgo",
    cod_postal: "",
  });
  const [verPass, setVerPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [esError, setEsError] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensaje("");
    setEsError(false);

    if (form.password.length < 8) {
      setEsError(true);
      setMensaje("La contraseña debe tener al menos 8 caracteres.");
      return;
    }

    setLoading(true);
    const emailLimpio = form.email.trim().toLowerCase();

    // 1. Crear cuenta segura en Supabase Auth (contraseña encriptada)
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: emailLimpio,
      password: form.password,
      options: {
        data: {
          name: form.name.trim(),
          apellido: form.apellido.trim(),
        },
      },
    });

    if (authError || !authData.user) {
      setEsError(true);
      setMensaje(
        authError?.message === "User already registered"
          ? "Este correo ya está registrado. Inicia sesión con tu contraseña."
          : "Error al crear credenciales: " + (authError?.message || "Intenta de nuevo.")
      );
      setLoading(false);
      return;
    }

    const authId = authData.user.id;

    // 2. Vincular o crear registro en tabla normalizada "user" con rol Cliente (3)
    const { data: existente } = await supabase
      .from("user")
      .select("id_user, id_rol, name, apellido, email")
      .ilike("email", emailLimpio)
      .limit(1)
      .maybeSingle();

    let userData = existente;

    if (existente) {
      await supabase
        .from("user")
        .update({
          auth_id: authId,
          name: form.name.trim(),
          apellido: form.apellido.trim(),
          telefono: form.telefono.trim(),
        })
        .eq("id_user", existente.id_user);
    } else {
      const { data: nuevoUser, error: userError } = await supabase
        .from("user")
        .insert([
          {
            id_rol: 3,
            name: form.name.trim(),
            apellido: form.apellido.trim(),
            email: emailLimpio,
            telefono: form.telefono.trim(),
            auth_id: authId,
          },
        ])
        .select("id_user, id_rol, name, apellido, email")
        .single();

      if (userError || !nuevoUser) {
        setEsError(true);
        setMensaje("Error al guardar perfil de cliente: " + userError?.message);
        setLoading(false);
        return;
      }
      userData = nuevoUser;
    }

    // 3. Registrar código postal en catálogo 3FN
    const { error: cpError } = await supabase
      .from("codigo_postal")
      .upsert([
        {
          cod_postal: form.cod_postal.trim(),
          ciudad: form.ciudad.trim(),
          estado: form.estado.trim(),
        },
      ]);

    if (cpError) {
      setEsError(true);
      setMensaje("Cuenta creada, pero error en código postal: " + cpError.message);
      setLoading(false);
      return;
    }

    // 4. Registrar dirección vinculada al usuario
    const { error: dirError } = await supabase
      .from("direccion")
      .insert([
        {
          id_user: userData!.id_user,
          calle: form.calle.trim(),
          numero: form.numero.trim(),
          colonia: form.colonia.trim(),
          cod_postal: form.cod_postal.trim(),
        },
      ]);

    if (dirError) {
      setEsError(true);
      setMensaje("Cuenta creada, pero error en dirección: " + dirError.message);
      setLoading(false);
      return;
    }

    try {
      localStorage.setItem("flew_user", JSON.stringify(userData));
    } catch {}

    setEsError(false);
    setMensaje("¡Cuenta creada y protegida! Entrando a Flew Store...");
    setTimeout(() => {
      router.push("/");
    }, 800);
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
                href="/login"
                className="text-xs font-bold uppercase tracking-wider text-zinc-600 hover:text-zinc-950 transition"
              >
                Iniciar Sesión
              </Link>
            </div>
          </div>
        </header>
      </div>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-12">
        <div className="w-full max-w-2xl space-y-8">
          <div className="text-center space-y-2">
            <span className="inline-block text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">
              NUEVO CLIENTE
            </span>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight uppercase text-zinc-950">
              CREAR CUENTA
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500 max-w-md mx-auto leading-relaxed">
              Crea tu acceso seguro con contraseña y guarda tu dirección para comprar más rápido y rastrear tus pedidos.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="bg-zinc-50 border border-zinc-200/90 rounded-3xl p-6 sm:p-8 space-y-4">
              <div className="border-b border-zinc-200 pb-3">
                <h2 className="text-xs font-black uppercase tracking-[0.15em] text-zinc-950">
                  1. Datos de Cuenta y Contacto
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                    Nombre(s)
                  </label>
                  <input
                    required
                    placeholder="Ej. Carlos"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-4 py-3 rounded-2xl text-sm outline-none transition"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                    Apellidos
                  </label>
                  <input
                    required
                    placeholder="Ej. Hernández"
                    value={form.apellido}
                    onChange={(e) => setForm({ ...form, apellido: e.target.value })}
                    className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-4 py-3 rounded-2xl text-sm outline-none transition"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                    Correo Electrónico
                  </label>
                  <input
                    required
                    type="email"
                    placeholder="tu@correo.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-4 py-3 rounded-2xl text-sm outline-none transition"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    required
                    type="tel"
                    maxLength={10}
                    placeholder="10 dígitos (Ej. 7711234567)"
                    value={form.telefono}
                    onChange={(e) =>
                      setForm({ ...form, telefono: e.target.value.replace(/\D/g, "") })
                    }
                    className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-4 py-3 rounded-2xl text-sm outline-none transition"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                      Contraseña (mínimo 8 caracteres)
                    </label>
                    <span
                      className={`text-[11px] font-bold ${
                        form.password.length >= 8 ? "text-emerald-600" : "text-zinc-400"
                      }`}
                    >
                      {form.password.length}/8 caracteres
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      required
                      minLength={8}
                      type={verPass ? "text" : "password"}
                      placeholder="Crea una contraseña segura"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      className="w-full bg-white border border-zinc-200 focus:border-zinc-950 pl-4 pr-12 py-3 rounded-2xl text-sm outline-none transition"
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
              </div>
            </div>

            <div className="bg-zinc-50 border border-zinc-200/90 rounded-3xl p-6 sm:p-8 space-y-4">
              <div className="border-b border-zinc-200 pb-3">
                <h2 className="text-xs font-black uppercase tracking-[0.15em] text-zinc-950">
                  2. Dirección de Envío
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                    Calle
                  </label>
                  <input
                    required
                    placeholder="Ej. Av. Revolución"
                    value={form.calle}
                    onChange={(e) => setForm({ ...form, calle: e.target.value })}
                    className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-4 py-3 rounded-2xl text-sm outline-none transition"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                    Número Ext / Int
                  </label>
                  <input
                    required
                    placeholder="Ej. 124-B"
                    value={form.numero}
                    onChange={(e) => setForm({ ...form, numero: e.target.value })}
                    className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-4 py-3 rounded-2xl text-sm outline-none transition"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                    Colonia
                  </label>
                  <input
                    required
                    placeholder="Ej. Centro"
                    value={form.colonia}
                    onChange={(e) => setForm({ ...form, colonia: e.target.value })}
                    className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-4 py-3 rounded-2xl text-sm outline-none transition"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                    Ciudad / Municipio
                  </label>
                  <input
                    required
                    placeholder="Ej. Pachuca de Soto"
                    value={form.ciudad}
                    onChange={(e) => setForm({ ...form, ciudad: e.target.value })}
                    className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-4 py-3 rounded-2xl text-sm outline-none transition"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                    Código Postal
                  </label>
                  <input
                    required
                    maxLength={5}
                    inputMode="numeric"
                    placeholder="Ej. 42000"
                    value={form.cod_postal}
                    onChange={(e) =>
                      setForm({ ...form, cod_postal: e.target.value.replace(/\D/g, "") })
                    }
                    className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-4 py-3 rounded-2xl text-sm font-mono outline-none transition"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-3">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                    Estado
                  </label>
                  <select
                    value={form.estado}
                    onChange={(e) => setForm({ ...form, estado: e.target.value })}
                    className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-4 py-3 rounded-2xl text-sm outline-none transition"
                  >
                    {ESTADOS_MEXICO.map((est) => (
                      <option key={est} value={est}>
                        {est}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {mensaje && (
              <div
                className={`p-4 rounded-2xl text-xs font-bold text-center border ${
                  esError
                    ? "bg-red-50 text-red-700 border-red-200"
                    : "bg-emerald-50 text-emerald-800 border-emerald-200"
                }`}
              >
                {mensaje}
              </div>
            )}

            <button
              disabled={loading}
              type="submit"
              className="w-full bg-zinc-950 text-white font-black text-xs uppercase tracking-[0.15em] py-4 rounded-full hover:bg-zinc-800 transition disabled:opacity-50"
            >
              {loading ? "Creando cuenta segura..." : "Crear Cuenta y Entrar →"}
            </button>

            <div className="text-center pt-2">
              <p className="text-xs text-zinc-500">
                ¿Ya tienes una cuenta?{" "}
                <Link href="/login" className="font-black text-zinc-950 hover:underline">
                  Inicia sesión aquí
                </Link>
              </p>
            </div>
          </form>
        </div>
      </main>

      <footer className="border-t border-zinc-100 py-6 px-4 text-center text-[11px] text-zinc-400">
        FLEW STORE MX • Streetwear & Gymwear • Pachuca & Todo México
      </footer>
    </div>
  );
}