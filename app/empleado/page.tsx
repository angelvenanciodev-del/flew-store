"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function EmpleadoPage() {
  const router = useRouter();
  const [empleadoActivo, setEmpleadoActivo] = useState<any>(null);
  const [verificando, setVerificando] = useState(true);
  const [tabActiva, setTabActiva] = useState<"logistica" | "inventario">("logistica");

  const [categorias, setCategorias] = useState<any[]>([]);
  const [tallas, setTallas] = useState<any[]>([]);
  const [productos, setProductos] = useState<any[]>([]);
  const [envios, setEnvios] = useState<any[]>([]);
  const [presenciales, setPresenciales] = useState<any[]>([]);

  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [precio, setPrecio] = useState("");
  const [idCate, setIdCate] = useState("");
  const [idTalla, setIdTalla] = useState("3");
  const [stock, setStock] = useState("5");
  const [archivos, setArchivos] = useState<File[]>([]);
  const [subiendo, setSubiendo] = useState(false);

  const cargarOperacion = async () => {
    const { data: cats } = await supabase
      .from("categoria")
      .select("*")
      .order("id_categ", { ascending: true });
    const { data: tals } = await supabase.from("tallas").select("*");
    const { data: prods } = await supabase
      .from("productos")
      .select("*, categoria(name_cate), produ_talla(id_prod_talla, stock, tallas(etiqueta_talla))")
      .order("id", { ascending: false });
    const { data: envs } = await supabase
      .from("envios")
      .select("*, direccion(calle, numero, colonia, cod_postal, codigo_postal(ciudad, estado))")
      .order("id_envio", { ascending: false });
    const { data: pres } = await supabase
      .from("entrega_presencial")
      .select("*")
      .order("id_entrega", { ascending: false });

    if (cats) {
      setCategorias(cats);
      if (cats.length > 0 && !idCate) setIdCate(String(cats[0].id_categ));
    }
    if (tals) setTallas(tals);
    if (prods) setProductos(prods);
    if (envs) setEnvios(envs);
    if (pres) setPresenciales(pres);
  };

  useEffect(() => {
    const validarAcceso = async () => {
      try {
        const raw = localStorage.getItem("flew_user");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.id_rol === 1 || parsed?.id_rol === 2) {
            setEmpleadoActivo(parsed);
            setVerificando(false);
            cargarOperacion();
            return;
          }
          router.replace("/");
          return;
        }

        const { data: authData } = await supabase.auth.getUser();
        if (authData?.user) {
          const { data: u } = await supabase
            .from("user")
            .select("*")
            .eq("auth_id", authData.user.id)
            .maybeSingle();

          if (u?.id_rol === 1 || u?.id_rol === 2) {
            localStorage.setItem("flew_user", JSON.stringify(u));
            setEmpleadoActivo(u);
            setVerificando(false);
            cargarOperacion();
            return;
          }
        }
      } catch {}
      router.replace("/login");
    };

    validarAcceso();
  }, [router]);

  const cerrarSesion = async () => {
    await supabase.auth.signOut();
    try {
      localStorage.removeItem("flew_user");
    } catch {}
    router.push("/login");
  };

  const handleSubirPrenda = async (e: React.FormEvent) => {
    e.preventDefault();
    if (archivos.length === 0) return alert("Selecciona al menos una fotografía.");
    setSubiendo(true);

    const urlsSubidas: string[] = [];
    for (const file of archivos) {
      const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${cleanName}`;
      const { error: uploadError } = await supabase.storage.from("imagenes").upload(fileName, file);
      if (uploadError) {
        alert("Error subiendo foto: " + uploadError.message);
        setSubiendo(false);
        return;
      }
      const { data: urlData } = supabase.storage.from("imagenes").getPublicUrl(fileName);
      urlsSubidas.push(urlData.publicUrl);
    }

    const { data: prodCreado, error: prodError } = await supabase
      .from("productos")
      .insert([
        {
          nombre: nombre.trim(),
          descripcion: descripcion.trim() || null,
          precio: Number(precio),
          imagen: urlsSubidas[0],
          imagenes: urlsSubidas,
          id_cate: Number(idCate || categorias[0]?.id_categ || 1),
        },
      ])
      .select("id")
      .single();

    if (prodError || !prodCreado) {
      alert("Error guardando producto: " + prodError?.message);
      setSubiendo(false);
      return;
    }

    await supabase.from("produ_talla").insert([
      { id_produ: prodCreado.id, id_talla: Number(idTalla), stock: Number(stock) },
    ]);

    setNombre("");
    setDescripcion("");
    setPrecio("");
    setStock("5");
    setArchivos([]);
    setSubiendo(false);
    cargarOperacion();
    alert("Prenda registrada en el inventario.");
  };

  const asignarPaqueteriaYEnviar = async (id_envio: number) => {
    const paq = prompt(
      "Paquetería utilizada (Ej. Estafeta, DHL, FedEx, Correos de México):",
      "Estafeta"
    );
    if (!paq) return;

    const guia = prompt("Número de guía real:");
    if (!guia || !guia.trim()) return alert("Ingresa un número de guía válido.");

    const { error } = await supabase
      .from("envios")
      .update({
        paqueteria: paq.trim(),
        numero_guia: guia.trim(),
        estado_envio: "enviado",
      })
      .eq("id_envio", id_envio);

    if (error) return alert("Error actualizando envío: " + error.message);
    cargarOperacion();
  };

  const marcarEnvioEntregado = async (id_envio: number) => {
    const { error } = await supabase
      .from("envios")
      .update({ estado_envio: "entregado" })
      .eq("id_envio", id_envio);

    if (error) return alert("Error actualizando envío: " + error.message);
    cargarOperacion();
  };

  const marcarPresencialEntregada = async (id_entrega: number) => {
    const { error } = await supabase
      .from("entrega_presencial")
      .update({
        estado_entrega: "entregado",
        fecha_entrega: new Date().toISOString(),
      })
      .eq("id_entrega", id_entrega);

    if (error) return alert("Error al confirmar entrega: " + error.message);
    cargarOperacion();
  };

  const editarPuntoEncuentro = async (pr: any) => {
    const nuevoPunto = prompt(
      "Punto de encuentro y horario acordado:",
      pr.p_encuentro || "Plaza Galerías Pachuca, 4:00 PM"
    );
    if (!nuevoPunto) return;

    const nuevasNotas = prompt("Notas adicionales (opcional):", pr.notas || "") || pr.notas || "";

    const { error } = await supabase
      .from("entrega_presencial")
      .update({
        p_encuentro: nuevoPunto.trim(),
        notas: nuevasNotas.trim(),
      })
      .eq("id_entrega", pr.id_entrega);

    if (error) return alert("Error al actualizar punto: " + error.message);
    cargarOperacion();
  };

  const prendasAgotadas = productos.filter((p) => p.produ_talla?.some((pt: any) => pt.stock === 0));

  if (verificando) {
    return (
      <div className="min-h-screen bg-white text-zinc-950 flex items-center justify-center">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-zinc-400">
          Verificando acceso operativo...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-zinc-950 selection:bg-zinc-950 selection:text-white">
      <div className="bg-zinc-950 text-white text-[11px] font-semibold tracking-wider uppercase py-2 px-4 text-center">
        PANEL OPERATIVO • LOGÍSTICA E INVENTARIO ({empleadoActivo?.name} {empleadoActivo?.apellido})
      </div>

      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-zinc-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="text-xl sm:text-2xl font-black tracking-[0.18em] uppercase text-zinc-950 hover:opacity-80 transition"
            >
              FLEW STORE
            </Link>
            <span className="hidden sm:inline-block text-[10px] font-black uppercase tracking-widest bg-zinc-200 text-zinc-900 px-2.5 py-1 rounded-full">
              OPERACIONES
            </span>
          </div>

          <div className="flex items-center gap-3">
            {empleadoActivo?.id_rol === 1 && (
              <Link
                href="/admin"
                className="border border-zinc-300 hover:border-zinc-950 text-zinc-950 px-3.5 py-2 rounded-full text-[11px] font-black uppercase tracking-wider transition"
              >
                Panel Dueño
              </Link>
            )}
            <Link
              href="/"
              className="bg-zinc-950 text-white px-4 py-2 rounded-full text-[11px] font-black uppercase tracking-wider hover:bg-zinc-800 transition"
            >
              Ver Tienda
            </Link>
            <button
              onClick={cerrarSesion}
              className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 hover:text-zinc-950 px-2 py-2 transition"
            >
              Salir
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-8">
        {prendasAgotadas.length > 0 && (
          <section className="bg-zinc-950 text-white p-5 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 text-xs">
              <p className="font-black uppercase tracking-wider">Aviso de Stock Agotado</p>
              <p className="text-zinc-300">
                Prendas en 0 piezas:{" "}
                <strong className="text-white">{prendasAgotadas.map((p) => p.nombre).join(", ")}</strong>
              </p>
            </div>
            <button
              onClick={() => setTabActiva("inventario")}
              className="bg-white text-zinc-950 px-4 py-2 rounded-full text-[11px] font-black uppercase tracking-wider shrink-0 hover:bg-zinc-200 transition"
            >
              Ver Inventario
            </button>
          </section>
        )}

        <nav className="flex flex-wrap gap-2 border-b border-zinc-200 pb-4">
          <button
            onClick={() => setTabActiva("logistica")}
            className={`px-5 py-2.5 rounded-full text-xs font-black uppercase tracking-wider transition ${
              tabActiva === "logistica"
                ? "bg-zinc-950 text-white"
                : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-950"
            }`}
          >
            Entregas y Envíos ({envios.length + presenciales.length})
          </button>
          <button
            onClick={() => setTabActiva("inventario")}
            className={`px-5 py-2.5 rounded-full text-xs font-black uppercase tracking-wider transition ${
              tabActiva === "inventario"
                ? "bg-zinc-950 text-white"
                : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-950"
            }`}
          >
            Alta e Inventario ({productos.length})
          </button>
        </nav>

        {tabActiva === "logistica" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <section className="space-y-4">
              <div className="border-b border-zinc-200 pb-3">
                <h2 className="text-xs font-black uppercase tracking-[0.15em] text-zinc-950">
                  Envíos Nacionales ({envios.length})
                </h2>
              </div>

              {envios.length === 0 ? (
                <p className="text-xs text-zinc-500">Sin envíos pendientes.</p>
              ) : (
                <div className="space-y-3">
                  {envios.map((env) => {
                    const estado = env.estado_envio || "preparando";
                    return (
                      <div
                        key={env.id_envio}
                        className="bg-zinc-50 border border-zinc-200/90 p-5 rounded-3xl space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-black text-sm uppercase">Orden #{env.id_pedido}</p>
                          <span
                            className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                              estado === "entregado"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-zinc-200 text-zinc-800"
                            }`}
                          >
                            {estado}
                          </span>
                        </div>

                        <div className="text-xs text-zinc-600 space-y-1">
                          <p>
                            Paquetería: <strong className="text-zinc-950">{env.paqueteria || "Por asignar"}</strong> • Guía:{" "}
                            <span className="font-mono">{env.numero_guia || "Pendiente"}</span>
                          </p>
                          {env.direccion && (
                            <p className="text-zinc-500">
                              Destino: {env.direccion.calle} #{env.direccion.numero}, {env.direccion.colonia},{" "}
                              {env.direccion.codigo_postal?.ciudad} (CP {env.direccion.cod_postal})
                            </p>
                          )}
                        </div>

                        <div className="pt-1">
                          {estado === "preparando" ? (
                            <button
                              onClick={() => asignarPaqueteriaYEnviar(env.id_envio)}
                              className="bg-zinc-950 text-white text-[11px] font-black uppercase tracking-wider px-4 py-2 rounded-full hover:bg-zinc-800 transition"
                            >
                              Asignar Guía y Despachar
                            </button>
                          ) : estado === "enviado" ? (
                            <button
                              onClick={() => marcarEnvioEntregado(env.id_envio)}
                              className="border border-zinc-950 text-zinc-950 text-[11px] font-black uppercase tracking-wider px-4 py-2 rounded-full hover:bg-zinc-950 hover:text-white transition"
                            >
                              Confirmar Entregado
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="space-y-4">
              <div className="border-b border-zinc-200 pb-3">
                <h2 className="text-xs font-black uppercase tracking-[0.15em] text-zinc-950">
                  Entregas Presenciales Pachuca ({presenciales.length})
                </h2>
              </div>

              {presenciales.length === 0 ? (
                <p className="text-xs text-zinc-500">Sin entregas presenciales.</p>
              ) : (
                <div className="space-y-3">
                  {presenciales.map((pr) => {
                    const estado = pr.estado_entrega || "programada";
                    return (
                      <div
                        key={pr.id_entrega}
                        className="bg-zinc-50 border border-zinc-200/90 p-5 rounded-3xl space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-black text-sm uppercase">
                            Orden #{pr.id_pedido} — {pr.p_encuentro}
                          </p>
                          <span
                            className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                              estado === "entregado"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-zinc-200 text-zinc-800"
                            }`}
                          >
                            {estado}
                          </span>
                        </div>

                        {pr.notas && <p className="text-xs text-zinc-500">Notas: {pr.notas}</p>}

                        {estado !== "entregado" && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              onClick={() => editarPuntoEncuentro(pr)}
                              className="border border-zinc-300 hover:border-zinc-950 text-zinc-950 text-[11px] font-black uppercase tracking-wider px-3.5 py-2 rounded-full transition"
                            >
                              Editar Punto / Notas
                            </button>
                            <button
                              onClick={() => marcarPresencialEntregada(pr.id_entrega)}
                              className="bg-zinc-950 text-white text-[11px] font-black uppercase tracking-wider px-4 py-2 rounded-full hover:bg-zinc-800 transition"
                            >
                              Confirmar Entrega
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {tabActiva === "inventario" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <form
              onSubmit={handleSubirPrenda}
              className="bg-zinc-50 border border-zinc-200/90 p-6 sm:p-7 rounded-3xl space-y-4 h-fit"
            >
              <div className="border-b border-zinc-200 pb-3">
                <h2 className="text-xs font-black uppercase tracking-[0.15em] text-zinc-950">
                  + Registrar Prenda en Stock
                </h2>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                  Nombre de la prenda
                </label>
                <input
                  required
                  placeholder="Ej. Cargo Pants Negro"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-3.5 py-2.5 rounded-2xl text-sm outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                  Categoría
                </label>
                <select
                  value={idCate}
                  onChange={(e) => setIdCate(e.target.value)}
                  className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-3.5 py-2.5 rounded-2xl text-sm outline-none"
                >
                  {categorias.map((c) => (
                    <option key={c.id_categ} value={c.id_categ}>
                      {c.name_cate}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                    Precio MXN
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    placeholder="799"
                    value={precio}
                    onChange={(e) => setPrecio(e.target.value)}
                    className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-3 py-2.5 rounded-2xl text-sm outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                    Talla
                  </label>
                  <select
                    value={idTalla}
                    onChange={(e) => setIdTalla(e.target.value)}
                    className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-3 py-2.5 rounded-2xl text-sm outline-none"
                  >
                    {tallas.map((t) => (
                      <option key={t.id_talla} value={t.id_talla}>
                        {t.etiqueta_talla}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                    Stock
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    placeholder="5"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-3 py-2.5 rounded-2xl text-sm outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                  Descripción
                </label>
                <textarea
                  rows={2}
                  placeholder="Detalles de corte, tela o condición."
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-3.5 py-2.5 rounded-2xl text-sm outline-none resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                  Fotografías
                </label>
                <label className="flex flex-col items-center justify-center w-full p-4 border border-dashed border-zinc-300 hover:border-zinc-950 rounded-2xl cursor-pointer bg-white transition text-center">
                  <span className="bg-zinc-950 text-white text-[11px] font-black uppercase tracking-wider px-4 py-2 rounded-full mb-1.5">
                    Seleccionar Fotos
                  </span>
                  <span className="text-xs text-zinc-500">
                    {archivos.length > 0 ? (
                      <strong className="text-emerald-700">{archivos.length} foto(s) lista(s)</strong>
                    ) : (
                      "JPG, PNG o WEBP"
                    )}
                  </span>
                  <input
                    required
                    multiple
                    type="file"
                    accept="image/*"
                    onChange={(e) => setArchivos(Array.from(e.target.files || []))}
                    className="hidden"
                  />
                </label>
              </div>

              <button
                disabled={subiendo}
                type="submit"
                className="w-full bg-zinc-950 text-white font-black text-xs uppercase tracking-[0.15em] py-4 rounded-full hover:bg-zinc-800 transition disabled:opacity-50"
              >
                {subiendo ? "Subiendo prenda..." : "Guardar en Inventario"}
              </button>
            </form>

            <div className="lg:col-span-2 space-y-3">
              {productos.map((p) => {
                const pt = p.produ_talla?.[0];
                const cant = pt?.stock ?? 0;
                return (
                  <div
                    key={p.id}
                    className="bg-zinc-50 border border-zinc-200/90 p-4 rounded-3xl flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5">
                      <img
                        src={p.imagen}
                        alt={p.nombre}
                        className="w-14 h-16 object-cover rounded-2xl bg-zinc-200"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-black text-sm uppercase">{p.nombre}</p>
                          <span className="text-[10px] font-bold uppercase bg-white border border-zinc-200 px-2.5 py-0.5 rounded-full text-zinc-600">
                            {p.categoria?.name_cate}
                          </span>
                          {cant === 0 && (
                            <span className="text-[10px] bg-zinc-950 text-white font-black uppercase px-2.5 py-0.5 rounded-full">
                              Agotado
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-500 mt-1">
                          {p.produ_talla
                            ?.map((item: any) => `Talla ${item.tallas?.etiqueta_talla}: ${item.stock} pzas`)
                            .join(" • ")}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}