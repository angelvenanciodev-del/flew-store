"use client";
import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function EmpleadoPage() {
  const [emailLogin, setEmailLogin] = useState("");
  const [empleadoActivo, setEmpleadoActivo] = useState<any>(null);
  const [errorLogin, setErrorLogin] = useState("");

  const [categorias, setCategorias] = useState<any[]>([]);
  const [tallas, setTallas] = useState<any[]>([]);
  const [productos, setProductos] = useState<any[]>([]);
  const [envios, setEnvios] = useState<any[]>([]);
  const [presenciales, setPresenciales] = useState<any[]>([]);

  const [nombre, setNombre] = useState("");
  const [precio, setPrecio] = useState("");
  const [idCate, setIdCate] = useState("1");
  const [idTalla, setIdTalla] = useState("3");
  const [stock, setStock] = useState("5");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [subiendo, setSubiendo] = useState(false);

  const iniciarSesionEmpleado = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorLogin("");
    const { data, error } = await supabase
      .from("user")
      .select("*")
      .ilike("email", emailLogin.trim())
      .eq("id_rol", 2)
      .limit(1)
      .maybeSingle();

    if (error || !data) {
      setErrorLogin("Acceso denegado. Usa un correo registrado con rol de Empleado.");
      return;
    }
    setEmpleadoActivo(data);
    cargarOperacion();
  };

  const cargarOperacion = async () => {
    const { data: cats } = await supabase.from("categoria").select("*");
    const { data: tals } = await supabase.from("tallas").select("*");
    const { data: prods } = await supabase
      .from("productos")
      .select("*, categoria(name_cate), produ_talla(id_prod_talla, stock, tallas(etiqueta_talla))")
      .order("id", { ascending: false });
    const { data: envs } = await supabase
      .from("envios")
      .select("*, direccion(calle, numero, colonia, ciudad, cod_postal)")
      .order("id_envio", { ascending: false });
    const { data: pres } = await supabase
      .from("entrega_presencial")
      .select("*")
      .order("id_entrega", { ascending: false });

    if (cats) setCategorias(cats);
    if (tals) setTallas(tals);
    if (prods) setProductos(prods);
    if (envs) setEnvios(envs);
    if (pres) setPresenciales(pres);
  };

  const handleSubirPrenda = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!archivo) return alert("Selecciona la fotografía de la prenda.");
    setSubiendo(true);

    const fileName = `${Date.now()}-${archivo.name}`;
    const { error: uploadError } = await supabase.storage.from("imagenes").upload(fileName, archivo);
    if (uploadError) {
      alert("Error subiendo foto: " + uploadError.message);
      setSubiendo(false);
      return;
    }

    const { data: urlData } = supabase.storage.from("imagenes").getPublicUrl(fileName);
    const { data: prodCreado } = await supabase
      .from("productos")
      .insert([{ nombre, precio: Number(precio), imagen: urlData.publicUrl, id_cate: Number(idCate) }])
      .select("id")
      .single();

    if (prodCreado) {
      await supabase.from("produ_talla").insert([
        { id_produ: prodCreado.id, id_talla: Number(idTalla), stock: Number(stock) },
      ]);
    }

    setNombre("");
    setPrecio("");
    setStock("5");
    setArchivo(null);
    setSubiendo(false);
    cargarOperacion();
    alert("✅ Prenda registrada en el inventario.");
  };

  const asignarPaqueteriaYEnviar = async (id_envio: number) => {
    const paq = prompt(
      "¿Qué paquetería asignas para este envío? (Ej. DHL Express, Estafeta, FedEx):",
      "DHL Express"
    );
    if (!paq) return;

    const guia = prompt(
      "Ingresa el número de guía rastreable:",
      `FLW-${Math.floor(100000 + Math.random() * 900000)}`
    );
    if (!guia) return;

    await supabase
      .from("envios")
      .update({
        paqueteria: paq.trim(),
        numero_guia: guia.trim(),
        estado_en: "enviado",
      })
      .eq("id_envio", id_envio);

    cargarOperacion();
    alert(`✅ Envío despachado: ${paq} — Guía ${guia}`);
  };

  const marcarPresencialEntregada = async (id_entrega: number) => {
    await supabase
      .from("entrega_presencial")
      .update({ estado_en: "entregado" })
      .eq("id_entrega", id_entrega);
    cargarOperacion();
  };

  const prendasAgotadas = productos.filter((p) => p.produ_talla?.some((pt: any) => pt.stock === 0));

  if (!empleadoActivo) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-6">
        <form onSubmit={iniciarSesionEmpleado} className="bg-zinc-900 border border-zinc-800 p-8 rounded-2xl max-w-md w-full space-y-4">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold uppercase tracking-widest text-cyan-400">Portal Interno</span>
            <Link href="/" className="text-xs text-zinc-400 hover:text-white">← Tienda</Link>
          </div>
          <h1 className="text-2xl font-black">ACCESO EMPLEADOS</h1>
          <p className="text-xs text-zinc-400">Ingresa tu correo operativo para gestionar envíos e inventario.</p>
          <input
            required
            type="email"
            placeholder="empleado@flewstore.com"
            value={emailLogin}
            onChange={(e) => setEmailLogin(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-700 p-3 rounded-xl text-sm text-white"
          />
          {errorLogin && <p className="text-xs text-red-400">{errorLogin}</p>}
          <button type="submit" className="w-full bg-cyan-500 text-zinc-950 font-black py-3 rounded-xl hover:bg-cyan-400">
            ENTRAR AL PANEL OPERATIVO
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="bg-zinc-900 text-white p-6 rounded-2xl flex flex-wrap justify-between items-center gap-4">
          <div>
            <span className="text-xs font-bold text-cyan-400 uppercase">📦 Rol: Empleado Operativo</span>
            <h1 className="text-2xl font-black">Hola, {empleadoActivo.name} {empleadoActivo.apellido}</h1>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/" className="bg-zinc-800 px-4 py-2 rounded-lg text-xs font-bold hover:bg-zinc-700">
              Ver Tienda
            </Link>
            <button onClick={() => setEmpleadoActivo(null)} className="bg-red-950 text-red-300 px-4 py-2 rounded-lg text-xs font-bold">
              Cerrar Sesión
            </button>
          </div>
        </div>

        {/* Alerta de productos agotados */}
        {prendasAgotadas.length > 0 && (
          <div className="bg-red-50 border border-red-200 p-4 rounded-2xl text-xs text-red-900">
            <p className="font-black text-sm">⚠️ AVISO DE STOCK AGOTADO</p>
            <p className="mt-1">
              Las siguientes prendas llegaron a 0 piezas y ya aparecen como <strong>AGOTADO</strong> al público:{" "}
              <strong>{prendasAgotadas.map((p) => p.nombre).join(", ")}</strong>.
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Alta de inventario con etiquetas claras y botón visual de imagen */}
          <form onSubmit={handleSubirPrenda} className="bg-white p-6 rounded-2xl border border-zinc-200 space-y-4 h-fit shadow-xs">
            <h2 className="font-black text-lg border-b pb-3">+ Registrar Prenda en Stock</h2>

            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Nombre de la prenda
              </label>
              <input
                required
                placeholder="Ej. Cargo Pants Negro"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full border border-zinc-300 p-2.5 rounded-xl text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Categoría
              </label>
              <select
                value={idCate}
                onChange={(e) => setIdCate(e.target.value)}
                className="w-full border border-zinc-300 p-2.5 rounded-xl text-sm bg-white"
              >
                {categorias.map((c) => (
                  <option key={c.id_categ} value={c.id_categ}>{c.name_cate}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                  Precio ($ MXN)
                </label>
                <input
                  required
                  type="number"
                  min="1"
                  placeholder="799"
                  value={precio}
                  onChange={(e) => setPrecio(e.target.value)}
                  className="w-full border border-zinc-300 p-2.5 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                  Talla
                </label>
                <select
                  value={idTalla}
                  onChange={(e) => setIdTalla(e.target.value)}
                  className="w-full border border-zinc-300 p-2.5 rounded-xl text-sm bg-white"
                >
                  {tallas.map((t) => (
                    <option key={t.id_talla} value={t.id_talla}>{t.etiqueta_talla}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                  Stock (Pzas)
                </label>
                <input
                  required
                  type="number"
                  min="1"
                  placeholder="5"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="w-full border border-zinc-300 p-2.5 rounded-xl text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Fotografía del Producto
              </label>
              <label className="flex flex-col items-center justify-center w-full p-4 border-2 border-dashed border-zinc-300 rounded-xl cursor-pointer bg-zinc-50 hover:bg-zinc-100 hover:border-cyan-500 transition text-center">
                <span className="bg-zinc-950 text-cyan-400 text-xs font-bold px-4 py-2 rounded-lg mb-1.5">
                  📷 Seleccionar Imagen
                </span>
                <span className="text-xs text-zinc-500">
                  {archivo ? <strong className="text-emerald-600">✓ {archivo.name}</strong> : "Formatos JPG, PNG o WEBP"}
                </span>
                <input
                  required
                  type="file"
                  accept="image/*"
                  onChange={(e) => setArchivo(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>

            <button
              disabled={subiendo}
              type="submit"
              className="w-full bg-zinc-950 text-cyan-400 font-black py-3.5 rounded-xl hover:bg-zinc-800 transition"
            >
              {subiendo ? "Subiendo prenda..." : "GUARDAR EN INVENTARIO"}
            </button>
          </form>

          {/* Logística: Envíos y Entregas Presenciales */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-zinc-200">
              <h2 className="font-black text-lg mb-3">🚚 Envíos Nacionales por Asignar / Despachar</h2>
              {envios.length === 0 ? (
                <p className="text-sm text-zinc-500">Sin envíos pendientes.</p>
              ) : (
                <div className="space-y-2">
                  {envios.map((env) => (
                    <div key={env.id_envio} className="flex flex-wrap justify-between items-center gap-3 p-3 bg-zinc-50 rounded-xl text-sm">
                      <div>
                        <p className="font-bold">
                          Pedido #{env.id_pedido} — Paquetería: <span className="text-cyan-700">{env.paqueteria}</span> | Guía: {env.numero_guia}
                        </p>
                        <p className="text-xs text-zinc-500">
                          Destino: {env.direccion?.calle} #{env.direccion?.numero}, {env.direccion?.colonia}, {env.direccion?.ciudad} (CP {env.direccion?.cod_postal})
                        </p>
                      </div>
                      {env.estado_en === "preparando" ? (
                        <button
                          onClick={() => asignarPaqueteriaYEnviar(env.id_envio)}
                          className="bg-cyan-500 text-zinc-950 font-bold px-3.5 py-2 rounded-lg text-xs hover:bg-cyan-400"
                        >
                          Asignar Paquetería y Enviar
                        </button>
                      ) : (
                        <span className="text-xs font-bold text-emerald-600 uppercase">✓ {env.estado_en}</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white p-6 rounded-2xl border border-zinc-200">
              <h2 className="font-black text-lg mb-3">🤝 Entregas Personales en Pachuca</h2>
              {presenciales.length === 0 ? (
                <p className="text-sm text-zinc-500">Sin entregas presenciales.</p>
              ) : (
                <div className="space-y-2">
                  {presenciales.map((pr) => (
                    <div key={pr.id_entrega} className="flex justify-between items-center p-3 bg-zinc-50 rounded-xl text-sm">
                      <div>
                        <p className="font-bold">Pedido #{pr.id_pedido} — {pr.p_encuentro}</p>
                        <p className="text-xs text-zinc-500">Estado: {pr.estado_en}</p>
                      </div>
                      {pr.estado_en === "programada" ? (
                        <button
                          onClick={() => marcarPresencialEntregada(pr.id_entrega)}
                          className="bg-cyan-500 text-zinc-950 font-bold px-3.5 py-2 rounded-lg text-xs hover:bg-cyan-400"
                        >
                          Confirmar Entrega
                        </button>
                      ) : (
                        <span className="text-xs font-bold text-emerald-600 uppercase">✓ {pr.estado_en}</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white p-6 rounded-2xl border border-zinc-200">
              <h2 className="font-black text-lg mb-3">Consulta de Inventario (Solo lectura / Sin borrado)</h2>
              <div className="space-y-2">
                {productos.map((p) => {
                  const pt = p.produ_talla?.[0];
                  const cant = pt?.stock ?? 0;
                  return (
                    <div key={p.id} className="flex justify-between items-center border-b pb-2 text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{p.nombre} ({p.categoria?.name_cate})</span>
                        {cant === 0 && (
                          <span className="text-[10px] bg-red-600 text-white font-black px-2 py-0.5 rounded-full">
                            AGOTADO
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-zinc-500">
                        {p.produ_talla?.map((item: any) => `${item.tallas?.etiqueta_talla}: ${item.stock} pzas`).join(", ")}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}