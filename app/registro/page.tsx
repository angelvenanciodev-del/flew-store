"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function RegistroClientePage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "", apellido: "", email: "", telefono: "",
    calle: "", numero: "", colonia: "", ciudad: "", estado: "Hidalgo", cod_postal: ""
  });
  const [loading, setLoading] = useState(false);
  const [mensaje, setMensaje] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMensaje("");

    const emailLimpio = form.email.trim().toLowerCase();

    const { data: userData, error: userError } = await supabase
      .from("user")
      .insert([{
        id_rol: 3,
        name: form.name.trim(),
        apellido: form.apellido.trim(),
        email: emailLimpio,
        telefono: form.telefono.trim(),
      }])
      .select("id_user, id_rol, name, apellido, email")
      .single();

    if (userError || !userData) {
      setMensaje("Error al registrar usuario: " + userError?.message);
      setLoading(false);
      return;
    }

    const { error: dirError } = await supabase
      .from("direccion")
      .insert([{
        id_user: userData.id_user,
        calle: form.calle.trim(),
        numero: form.numero.trim(),
        colonia: form.colonia.trim(),
        ciudad: form.ciudad.trim(),
        estado: form.estado.trim(),
        cod_postal: form.cod_postal.trim(),
      }]);

    if (dirError) {
      setMensaje("Usuario creado, pero error en dirección: " + dirError.message);
      setLoading(false);
      return;
    }

    // Guardar sesión activa automáticamente y redirigir a la tienda
    try {
      localStorage.setItem("flew_user", JSON.stringify(userData));
    } catch {}

    setMensaje("✅ ¡Cuenta creada! Entrando a Flew Store...");
    setTimeout(() => {
      router.push("/");
    }, 800);
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950 p-6 flex items-center justify-center">
      <div className="max-w-2xl w-full bg-white border border-zinc-200 rounded-2xl p-8 shadow-sm">
        <div className="flex justify-between items-center mb-6 border-b pb-4">
          <div>
            <h1 className="text-2xl font-black tracking-tight">FLEW STORE</h1>
            <p className="text-sm text-zinc-500">Crea tu cuenta para comprar en línea</p>
          </div>
          <Link href="/" className="text-sm font-semibold text-cyan-600 hover:underline">← Volver a la tienda</Link>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <h2 className="font-bold text-xs uppercase tracking-wider text-zinc-400">Datos Personales</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input required placeholder="Nombre(s)" value={form.name} onChange={e => setForm({...form, name: e.target.value})} className="border p-3 rounded-lg text-sm" />
            <input required placeholder="Apellidos" value={form.apellido} onChange={e => setForm({...form, apellido: e.target.value})} className="border p-3 rounded-lg text-sm" />
            <input required type="email" placeholder="Correo electrónico" value={form.email} onChange={e => setForm({...form, email: e.target.value})} className="border p-3 rounded-lg text-sm" />
            <input required placeholder="Teléfono / WhatsApp (10 dígitos)" value={form.telefono} onChange={e => setForm({...form, telefono: e.target.value})} className="border p-3 rounded-lg text-sm" />
          </div>

          <h2 className="font-bold text-xs uppercase tracking-wider text-zinc-400 pt-4">Dirección de Envío</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input required placeholder="Calle" value={form.calle} onChange={e => setForm({...form, calle: e.target.value})} className="border p-3 rounded-lg text-sm md:col-span-2" />
            <input required placeholder="Número (Ej. 124-B)" value={form.numero} onChange={e => setForm({...form, numero: e.target.value})} className="border p-3 rounded-lg text-sm" />
            <input required placeholder="Colonia" value={form.colonia} onChange={e => setForm({...form, colonia: e.target.value})} className="border p-3 rounded-lg text-sm" />
            <input required placeholder="Ciudad / Municipio" value={form.ciudad} onChange={e => setForm({...form, ciudad: e.target.value})} className="border p-3 rounded-lg text-sm" />
            <input required placeholder="Código Postal" value={form.cod_postal} onChange={e => setForm({...form, cod_postal: e.target.value})} className="border p-3 rounded-lg text-sm" />
          </div>

          <button disabled={loading} type="submit" className="w-full bg-zinc-950 text-cyan-400 font-bold py-3.5 rounded-xl hover:bg-zinc-800 transition mt-4">
            {loading ? "Creando tu cuenta..." : "CREAR CUENTA Y ENTRAR"}
          </button>

          {mensaje && <p className="p-3 rounded-lg bg-cyan-50 text-cyan-900 text-sm font-medium text-center">{mensaje}</p>}
        </form>
      </div>
    </div>
  );
}