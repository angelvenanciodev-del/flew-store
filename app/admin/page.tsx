"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function AdminDuenoPage() {
  const router = useRouter();
  const [duenoActivo, setDuenoActivo] = useState<any>(null);
  const [verificando, setVerificando] = useState(true);
  const [tabActiva, setTabActiva] = useState<"catalogo" | "categorias" | "pedidos" | "equipo">("catalogo");

  const [categorias, setCategorias] = useState<any[]>([]);
  const [tallas, setTallas] = useState<any[]>([]);
  const [productos, setProductos] = useState<any[]>([]);
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [usuarios, setUsuarios] = useState<any[]>([]);
  const [hoyISO, setHoyISO] = useState("");

  // Formulario de nueva prenda
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [precio, setPrecio] = useState("");
  const [idCate, setIdCate] = useState("");
  const [idTalla, setIdTalla] = useState("3");
  const [stock, setStock] = useState("5");
  const [archivos, setArchivos] = useState<File[]>([]);
  const [subiendo, setSubiendo] = useState(false);

  // Modal de edición de producto existente
  const [prodEditando, setProdEditando] = useState<any>(null);
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);

  // Gestión de Categorías
  const [nuevaCatNombre, setNuevaCatNombre] = useState("");
  const [nuevaCatEtiqueta, setNuevaCatEtiqueta] = useState("");
  const [catEditando, setCatEditando] = useState<any>(null);

  // Formulario para alta rápida de empleado
  const [nuevoEmpNombre, setNuevoEmpNombre] = useState("");
  const [nuevoEmpApellido, setNuevoEmpApellido] = useState("");
  const [nuevoEmpEmail, setNuevoEmpEmail] = useState("");
  const [nuevoEmpTel, setNuevoEmpTel] = useState("");

  useEffect(() => {
    const validarAcceso = async () => {
      try {
        const raw = localStorage.getItem("flew_user");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.id_rol === 1) {
            setDuenoActivo(parsed);
            setVerificando(false);
            cargarTodo();
            return;
          } else {
            router.replace("/");
            return;
          }
        }

        const { data: authData } = await supabase.auth.getUser();
        if (authData?.user) {
          const { data: u } = await supabase
            .from("user")
            .select("*")
            .eq("auth_id", authData.user.id)
            .maybeSingle();

          if (u?.id_rol === 1) {
            localStorage.setItem("flew_user", JSON.stringify(u));
            setDuenoActivo(u);
            setVerificando(false);
            cargarTodo();
            return;
          }
        }
      } catch {}

      router.replace("/login");
    };

    validarAcceso();
  }, [router]);

  const obtenerFechaLocal = (fecha = new Date()) => {
    const y = fecha.getFullYear();
    const m = String(fecha.getMonth() + 1).padStart(2, "0");
    const d = String(fecha.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };

  const cargarTodo = async () => {
    setHoyISO(obtenerFechaLocal());
    const { data: cats } = await supabase
      .from("categoria")
      .select("*")
      .order("id_categ", { ascending: true });
    const { data: tals } = await supabase.from("tallas").select("*");
    const { data: prods } = await supabase
      .from("productos")
      .select("*, categoria(name_cate, etiqueta), produ_talla(id_prod_talla, id_talla, stock, tallas(etiqueta_talla))")
      .order("id", { ascending: false });
    const { data: peds } = await supabase
      .from("pedido")
      .select(`
        *,
        user(name, apellido, email),
        pagos(metodo_pag, estado_pag, fecha_pag),
        envios(id_envio, paqueteria, numero_guia, estado_envio),
        entrega_presencial(id_entrega, p_encuentro, estado_entrega, notas)
      `)
      .order("id_pedido", { ascending: false });
    const { data: usrs } = await supabase
      .from("user")
      .select("*, rol(name_rol)")
      .order("id_user", { ascending: true });

    if (cats) {
      setCategorias(cats);
      if (cats.length > 0 && !idCate) {
        setIdCate(String(cats[0].id_categ));
      }
    }
    if (tals) setTallas(tals);
    if (prods) setProductos(prods);
    if (peds) setPedidos(peds);
    if (usrs) setUsuarios(usrs);
  };

  const cerrarSesion = async () => {
    await supabase.auth.signOut();
    try {
      localStorage.removeItem("flew_user");
    } catch {}
    router.push("/login");
  };

  // --- CRUD DE CATEGORÍAS ---
  const crearCategoria = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevaCatNombre.trim()) return;
    const { error } = await supabase.from("categoria").insert([
      {
        name_cate: nuevaCatNombre.trim(),
        etiqueta: nuevaCatEtiqueta.trim().toUpperCase() || null,
      },
    ]);
    if (error) return alert("Error creando categoría: " + error.message);
    setNuevaCatNombre("");
    setNuevaCatEtiqueta("");
    cargarTodo();
  };

  const guardarEdicionCategoria = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catEditando) return;
    const { error } = await supabase
      .from("categoria")
      .update({
        name_cate: catEditando.name_cate.trim(),
        etiqueta: catEditando.etiqueta?.trim().toUpperCase() || null,
      })
      .eq("id_categ", catEditando.id_categ);

    if (error) return alert("Error actualizando categoría: " + error.message);
    setCatEditando(null);
    cargarTodo();
  };

  const eliminarCategoria = async (id_categ: number, nombreCat: string) => {
    if (!confirm(`¿Eliminar la categoría "${nombreCat}"? Asegúrate de no tener prendas asignadas a ella.`)) return;
    const { error } = await supabase.from("categoria").delete().eq("id_categ", id_categ);
    if (error) return alert("No se pudo eliminar (tiene productos asociados): " + error.message);
    cargarTodo();
  };

  // --- CRUD DE PRODUCTOS (MÚLTIPLES FOTOS + DESCRIPCIÓN) ---
  const handleSubirPrenda = async (e: React.FormEvent) => {
    e.preventDefault();
    if (archivos.length === 0) return alert("Selecciona al menos una fotografía de la prenda.");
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
    cargarTodo();
    alert("Prenda publicada correctamente en el catálogo.");
  };

  const abrirModalEdicion = (p: any) => {
    const pt = p.produ_talla?.[0];
    setProdEditando({
      id: p.id,
      nombre: p.nombre,
      descripcion: p.descripcion || "",
      precio: p.precio,
      id_cate: p.id_cate || categorias[0]?.id_categ || 1,
      id_prod_talla: pt?.id_prod_talla || null,
      id_talla: pt?.id_talla || 3,
      stock: pt?.stock ?? 0,
    });
  };

  const guardarEdicionProducto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodEditando) return;
    setGuardandoEdicion(true);

    await supabase
      .from("productos")
      .update({
        nombre: prodEditando.nombre.trim(),
        descripcion: prodEditando.descripcion.trim() || null,
        precio: Number(prodEditando.precio),
        id_cate: Number(prodEditando.id_cate),
      })
      .eq("id", prodEditando.id);

    if (prodEditando.id_prod_talla) {
      await supabase
        .from("produ_talla")
        .update({
          id_talla: Number(prodEditando.id_talla),
          stock: Number(prodEditando.stock),
        })
        .eq("id_prod_talla", prodEditando.id_prod_talla);
    }

    setGuardandoEdicion(false);
    setProdEditando(null);
    cargarTodo();
  };

  const surtirStock = async (id_prod_talla: number, stockActual: number) => {
    const extra = prompt("¿Cuántas piezas nuevas llegaron de esta prenda?", "5");
    if (!extra || isNaN(Number(extra))) return;
    await supabase
      .from("produ_talla")
      .update({ stock: stockActual + Number(extra) })
      .eq("id_prod_talla", id_prod_talla);
    cargarTodo();
  };

  const eliminarProducto = async (id: number) => {
    if (!confirm("¿Seguro que deseas eliminar esta prenda permanentemente?")) return;
    await supabase.from("productos").delete().eq("id", id);
    cargarTodo();
  };

  // --- GESTIÓN DE PERSONAL Y ROLES ---
  const crearEmpleado = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("user").insert([
      {
        id_rol: 2,
        name: nuevoEmpNombre.trim(),
        apellido: nuevoEmpApellido.trim(),
        email: nuevoEmpEmail.trim().toLowerCase(),
        telefono: nuevoEmpTel.trim(),
      },
    ]);
    if (error) return alert("Error creando empleado: " + error.message);
    setNuevoEmpNombre("");
    setNuevoEmpApellido("");
    setNuevoEmpEmail("");
    setNuevoEmpTel("");
    cargarTodo();
  };

  const cambiarRolUsuario = async (id_user: number, nuevoRol: number) => {
    if (id_user === duenoActivo?.id_user) {
      return alert("No puedes modificar el rol de tu propia cuenta de Dueño.");
    }
    const { error } = await supabase
      .from("user")
      .update({ id_rol: nuevoRol })
      .eq("id_user", id_user);

    if (error) return alert("Error cambiando rol: " + error.message);
    cargarTodo();
  };

  const eliminarUsuario = async (id_user: number, nombreUser: string) => {
    if (id_user === duenoActivo?.id_user) return;
    if (!confirm(`¿Seguro que deseas eliminar la cuenta de ${nombreUser}?`)) return;
    const { error } = await supabase.from("user").delete().eq("id_user", id_user);
    if (error) return alert("No se pudo eliminar (tiene pedidos asociados): " + error.message);
    cargarTodo();
  };

  // --- CONTROL DE ENTREGAS ---
  const actualizarEstadoEntregaDueno = async (ped: any, nuevoEstado: string) => {
    if (ped.tipo_entrega === "presencial") {
      const pres = Array.isArray(ped.entrega_presencial)
        ? ped.entrega_presencial[0]
        : ped.entrega_presencial;
      if (!pres?.id_entrega) return alert("Sin registro presencial para este pedido.");

      await supabase
        .from("entrega_presencial")
        .update({
          estado_entrega: nuevoEstado,
          fecha_entrega: nuevoEstado === "entregado" ? new Date().toISOString() : null,
        })
        .eq("id_entrega", pres.id_entrega);
    } else {
      const env = Array.isArray(ped.envios) ? ped.envios[0] : ped.envios;
      if (!env?.id_envio) return alert("Sin registro de envío para este pedido.");

      await supabase
        .from("envios")
        .update({ estado_envio: nuevoEstado })
        .eq("id_envio", env.id_envio);
    }
    cargarTodo();
  };

  // --- MÉTRICAS EJECUTIVAS ---
  const pedidosHoy = pedidos.filter((p) => {
    const fechaRaw = p.fecha_pedido || p.pagos?.[0]?.fecha_pag;
    if (!fechaRaw) return false;
    return obtenerFechaLocal(new Date(fechaRaw)) === hoyISO;
  });
  const corteHoy = pedidosHoy.reduce((acc, p) => acc + Number(p.total || 0), 0);
  const ingresosTotales = pedidos.reduce((acc, p) => acc + Number(p.total || 0), 0);
  const ticketPromedio = pedidos.length > 0 ? Math.round(ingresosTotales / pedidos.length) : 0;

  const totalEnvios = pedidos
    .filter((p) => p.tipo_entrega === "envio")
    .reduce((acc, p) => acc + Number(p.total || 0), 0);
  const totalPresencial = pedidos
    .filter((p) => p.tipo_entrega === "presencial")
    .reduce((acc, p) => acc + Number(p.total || 0), 0);

  const exportarCorteCSV = () => {
    const encabezados = ["ID Pedido", "Cliente", "Modalidad Entrega", "Metodo Pago", "Estado", "Total MXN"];
    const filas = pedidos.map((p) => [
      p.id_pedido,
      `${p.user?.name || ""} ${p.user?.apellido || ""}`.trim(),
      p.tipo_entrega,
      p.pagos?.[0]?.metodo_pag || "tarjeta",
      p.estado_pedido,
      p.total,
    ]);
    const csv = [encabezados, ...filas].map((f) => f.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `corte_caja_flewstore_${hoyISO}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const prendasAgotadas = productos.filter((p) => p.produ_talla?.some((pt: any) => pt.stock === 0));
  const prendasBajoStock = productos.filter((p) => p.produ_talla?.some((pt: any) => pt.stock > 0 && pt.stock <= 2));

  if (verificando) {
    return (
      <div className="min-h-screen bg-white text-zinc-950 flex items-center justify-center">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-zinc-400">
          Verificando permisos de dirección...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-zinc-950 selection:bg-zinc-950 selection:text-white">
      {/* Barra superior estilo Gymshark / Dandy Hats */}
      <div className="bg-zinc-950 text-white text-[11px] font-semibold tracking-wider uppercase py-2 px-4 text-center">
        PANEL DE DIRECCIÓN GENERAL • ACCESO PROPIETARIO ({duenoActivo?.email})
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
            <span className="hidden sm:inline-block text-[10px] font-black uppercase tracking-widest bg-zinc-950 text-white px-2.5 py-1 rounded-full">
              ADMIN
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={exportarCorteCSV}
              className="border border-zinc-300 hover:border-zinc-950 text-zinc-950 px-3.5 py-2 rounded-full text-[11px] font-black uppercase tracking-wider transition"
            >
              Exportar CSV
            </button>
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
        {/* Métricas Ejecutivas */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-zinc-50 border border-zinc-200/90 p-6 rounded-3xl">
            <p className="text-[10px] font-black uppercase tracking-[0.15em] text-zinc-400">
              Corte de Caja (Hoy)
            </p>
            <p className="text-2xl sm:text-3xl font-black text-zinc-950 mt-2">
              ${corteHoy.toLocaleString("es-MX")} <span className="text-xs font-bold text-zinc-400">MXN</span>
            </p>
            <p className="text-xs text-emerald-700 font-semibold mt-1">
              {pedidosHoy.length} ventas cerradas hoy
            </p>
          </div>

          <div className="bg-zinc-50 border border-zinc-200/90 p-6 rounded-3xl">
            <p className="text-[10px] font-black uppercase tracking-[0.15em] text-zinc-400">
              Ingresos Históricos
            </p>
            <p className="text-2xl sm:text-3xl font-black text-zinc-950 mt-2">
              ${ingresosTotales.toLocaleString("es-MX")} <span className="text-xs font-bold text-zinc-400">MXN</span>
            </p>
            <p className="text-xs text-zinc-500 mt-1">{pedidos.length} pedidos totales</p>
          </div>

          <div className="bg-zinc-50 border border-zinc-200/90 p-6 rounded-3xl">
            <p className="text-[10px] font-black uppercase tracking-[0.15em] text-zinc-400">
              Desglose por Canal
            </p>
            <div className="mt-2 space-y-1 text-xs font-bold text-zinc-800">
              <p>Envíos Nacionales: ${totalEnvios.toLocaleString("es-MX")} MXN</p>
              <p>Pachuca Presencial: ${totalPresencial.toLocaleString("es-MX")} MXN</p>
            </div>
          </div>

          <div className="bg-zinc-50 border border-zinc-200/90 p-6 rounded-3xl">
            <p className="text-[10px] font-black uppercase tracking-[0.15em] text-zinc-400">
              Ticket Promedio
            </p>
            <p className="text-2xl sm:text-3xl font-black text-zinc-950 mt-2">
              ${ticketPromedio.toLocaleString("es-MX")} <span className="text-xs font-bold text-zinc-400">MXN</span>
            </p>
            <p className="text-xs text-zinc-500 mt-1">Promedio por orden</p>
          </div>
        </section>

        {/* Alertas de Inventario */}
        {(prendasAgotadas.length > 0 || prendasBajoStock.length > 0) && (
          <section className="bg-zinc-950 text-white p-5 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 text-xs">
              <p className="font-black uppercase tracking-wider text-white">
                Alertas de Inventario Activas
              </p>
              {prendasAgotadas.length > 0 && (
                <p className="text-zinc-300">
                  <span className="text-red-400 font-bold">Agotados (0 pzas):</span>{" "}
                  {prendasAgotadas.map((p) => p.nombre).join(", ")}
                </p>
              )}
              {prendasBajoStock.length > 0 && (
                <p className="text-zinc-300">
                  <span className="text-zinc-200 font-bold">Stock bajo (1-2 pzas):</span>{" "}
                  {prendasBajoStock.map((p) => p.nombre).join(", ")}
                </p>
              )}
            </div>
            <button
              onClick={() => setTabActiva("catalogo")}
              className="bg-white text-zinc-950 px-4 py-2 rounded-full text-[11px] font-black uppercase tracking-wider shrink-0 hover:bg-zinc-200 transition"
            >
              Surtir Ahora
            </button>
          </section>
        )}

        {/* Navegación por Pestañas Limpias */}
        <nav className="flex flex-wrap gap-2 border-b border-zinc-200 pb-4">
          {[
            { id: "catalogo", label: `Catálogo (${productos.length})` },
            { id: "categorias", label: `Categorías (${categorias.length})` },
            { id: "pedidos", label: `Pedidos y Entregas (${pedidos.length})` },
            { id: "equipo", label: `Personal y Roles (${usuarios.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setTabActiva(tab.id as any)}
              className={`px-5 py-2.5 rounded-full text-xs font-black uppercase tracking-wider transition ${
                tabActiva === tab.id
                  ? "bg-zinc-950 text-white"
                  : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-950"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {/* PESTAÑA 1: CATÁLOGO Y PUBLICACIÓN */}
        {tabActiva === "catalogo" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <form
              onSubmit={handleSubirPrenda}
              className="bg-zinc-50 border border-zinc-200/90 p-6 sm:p-7 rounded-3xl space-y-4 h-fit"
            >
              <div className="border-b border-zinc-200 pb-3">
                <h2 className="text-xs font-black uppercase tracking-[0.15em] text-zinc-950">
                  + Publicar Nueva Prenda
                </h2>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                  Nombre de la prenda
                </label>
                <input
                  required
                  placeholder="Ej. Hoodie Oversize Black"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-3.5 py-2.5 rounded-2xl text-sm outline-none transition"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                  Categoría
                </label>
                <select
                  value={idCate}
                  onChange={(e) => setIdCate(e.target.value)}
                  className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-3.5 py-2.5 rounded-2xl text-sm outline-none transition"
                >
                  {categorias.map((c) => (
                    <option key={c.id_categ} value={c.id_categ}>
                      {c.name_cate} {c.etiqueta ? `(${c.etiqueta})` : ""}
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
                    placeholder="899"
                    value={precio}
                    onChange={(e) => setPrecio(e.target.value)}
                    className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-3 py-2.5 rounded-2xl text-sm outline-none transition"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                    Talla
                  </label>
                  <select
                    value={idTalla}
                    onChange={(e) => setIdTalla(e.target.value)}
                    className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-3 py-2.5 rounded-2xl text-sm outline-none transition"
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
                    className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-3 py-2.5 rounded-2xl text-sm outline-none transition"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                  Descripción y detalles (Fit, tela, condición)
                </label>
                <textarea
                  rows={3}
                  placeholder="Ej. Algodón pesado 380gsm, corte boxy fit, bordado frontal en alto relieve."
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-3.5 py-2.5 rounded-2xl text-sm outline-none transition resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                  Fotografías (Puedes elegir varias)
                </label>
                <label className="flex flex-col items-center justify-center w-full p-4 border border-dashed border-zinc-300 hover:border-zinc-950 rounded-2xl cursor-pointer bg-white transition text-center">
                  <span className="bg-zinc-950 text-white text-[11px] font-black uppercase tracking-wider px-4 py-2 rounded-full mb-1.5">
                    Seleccionar Fotos
                  </span>
                  <span className="text-xs text-zinc-500">
                    {archivos.length > 0 ? (
                      <strong className="text-emerald-700">
                        {archivos.length} {archivos.length === 1 ? "foto lista" : "fotos listas"}
                      </strong>
                    ) : (
                      "JPG, PNG o WEBP (La primera será portada)"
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
                {subiendo ? "Subiendo a la tienda..." : "Publicar en Catálogo"}
              </button>
            </form>

            <div className="lg:col-span-2 space-y-3">
              {productos.map((p) => {
                const pt = p.produ_talla?.[0];
                const cant = pt?.stock ?? 0;
                const totalFotos = Array.isArray(p.imagenes) && p.imagenes.length > 0 ? p.imagenes.length : 1;

                return (
                  <div
                    key={p.id}
                    className="bg-zinc-50 border border-zinc-200/90 p-4 rounded-3xl flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4">
                      <img
                        src={p.imagen}
                        alt={p.nombre}
                        className="w-16 h-20 object-cover rounded-2xl bg-zinc-200 shrink-0"
                      />
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-black text-sm uppercase text-zinc-950">{p.nombre}</p>
                          <span className="text-[10px] font-bold uppercase tracking-wider bg-white border border-zinc-200 px-2.5 py-0.5 rounded-full text-zinc-600">
                            {p.categoria?.name_cate}
                          </span>
                          {cant === 0 ? (
                            <span className="text-[10px] bg-zinc-950 text-white font-black uppercase px-2.5 py-0.5 rounded-full">
                              Agotado
                            </span>
                          ) : cant <= 2 ? (
                            <span className="text-[10px] bg-zinc-200 text-zinc-900 font-black uppercase px-2.5 py-0.5 rounded-full">
                              Stock Bajo ({cant})
                            </span>
                          ) : (
                            <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold uppercase px-2.5 py-0.5 rounded-full">
                              Activo ({cant} pzas)
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-600 font-semibold">
                          ${Number(p.precio).toLocaleString("es-MX")} MXN • Talla {pt?.tallas?.etiqueta_talla || "L"} •{" "}
                          {totalFotos} {totalFotos === 1 ? "foto" : "fotos"}
                        </p>
                        {p.descripcion && (
                          <p className="text-xs text-zinc-400 line-clamp-1 max-w-md">{p.descripcion}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => abrirModalEdicion(p)}
                        className="border border-zinc-300 hover:border-zinc-950 text-zinc-950 text-[11px] font-black uppercase tracking-wider px-3.5 py-2 rounded-full transition"
                      >
                        Editar
                      </button>
                      {pt && (
                        <button
                          onClick={() => surtirStock(pt.id_prod_talla, cant)}
                          className="bg-zinc-950 text-white text-[11px] font-black uppercase tracking-wider px-3.5 py-2 rounded-full hover:bg-zinc-800 transition"
                        >
                          + Surtir
                        </button>
                      )}
                      <button
                        onClick={() => eliminarProducto(p.id)}
                        className="text-[11px] font-bold uppercase tracking-wider text-red-600 hover:bg-red-50 px-3 py-2 rounded-full transition"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* PESTAÑA 2: GESTIÓN DINÁMICA DE CATEGORÍAS */}
        {tabActiva === "categorias" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <form
              onSubmit={crearCategoria}
              className="bg-zinc-50 border border-zinc-200/90 p-6 sm:p-7 rounded-3xl space-y-4 h-fit"
            >
              <div className="border-b border-zinc-200 pb-3">
                <h2 className="text-xs font-black uppercase tracking-[0.15em] text-zinc-950">
                  + Nueva Categoría
                </h2>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                  Nombre de Categoría
                </label>
                <input
                  required
                  placeholder="Ej. Gorras / Caps"
                  value={nuevaCatNombre}
                  onChange={(e) => setNuevaCatNombre(e.target.value)}
                  className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-3.5 py-2.5 rounded-2xl text-sm outline-none transition"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                  Etiqueta Opcional (Badge)
                </label>
                <input
                  placeholder="Ej. NUEVO, HOT, DROP"
                  value={nuevaCatEtiqueta}
                  onChange={(e) => setNuevaCatEtiqueta(e.target.value)}
                  className="w-full bg-white border border-zinc-200 focus:border-zinc-950 px-3.5 py-2.5 rounded-2xl text-sm uppercase outline-none transition"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-zinc-950 text-white font-black text-xs uppercase tracking-[0.15em] py-3.5 rounded-full hover:bg-zinc-800 transition"
              >
                Guardar Categoría
              </button>
            </form>

            <div className="lg:col-span-2 space-y-3">
              {categorias.map((cat) => (
                <div
                  key={cat.id_categ}
                  className="bg-zinc-50 border border-zinc-200/90 p-5 rounded-3xl flex flex-wrap items-center justify-between gap-4"
                >
                  {catEditando?.id_categ === cat.id_categ ? (
                    <form onSubmit={guardarEdicionCategoria} className="flex flex-wrap items-center gap-2 w-full">
                      <input
                        required
                        value={catEditando.name_cate}
                        onChange={(e) => setCatEditando({ ...catEditando, name_cate: e.target.value })}
                        className="bg-white border border-zinc-300 px-3 py-2 rounded-xl text-sm flex-1"
                      />
                      <input
                        placeholder="Etiqueta (ej. NUEVO)"
                        value={catEditando.etiqueta || ""}
                        onChange={(e) => setCatEditando({ ...catEditando, etiqueta: e.target.value })}
                        className="bg-white border border-zinc-300 px-3 py-2 rounded-xl text-sm uppercase w-36"
                      />
                      <button
                        type="submit"
                        className="bg-zinc-950 text-white text-xs font-black uppercase px-4 py-2 rounded-full"
                      >
                        Guardar
                      </button>
                      <button
                        type="button"
                        onClick={() => setCatEditando(null)}
                        className="text-xs font-bold text-zinc-500 px-3 py-2"
                      >
                        Cancelar
                      </button>
                    </form>
                  ) : (
                    <>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-mono text-zinc-400">#{cat.id_categ}</span>
                        <p className="font-black text-sm uppercase text-zinc-950">{cat.name_cate}</p>
                        {cat.etiqueta && (
                          <span className="bg-zinc-950 text-white text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full">
                            {cat.etiqueta}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setCatEditando(cat)}
                          className="border border-zinc-300 hover:border-zinc-950 text-zinc-950 text-[11px] font-black uppercase tracking-wider px-3.5 py-1.5 rounded-full transition"
                        >
                          Editar
                        </button>
                        <button
                          onClick={() => eliminarCategoria(cat.id_categ, cat.name_cate)}
                          className="text-[11px] font-bold uppercase tracking-wider text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-full transition"
                        >
                          Eliminar
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PESTAÑA 3: PEDIDOS Y ENTREGAS */}
        {tabActiva === "pedidos" && (
          <div className="space-y-3">
            {pedidos.length === 0 ? (
              <p className="text-sm text-zinc-500">Sin ventas registradas aún.</p>
            ) : (
              pedidos.map((ped) => {
                const esEnvio = ped.tipo_entrega === "envio";
                const env = Array.isArray(ped.envios) ? ped.envios[0] : ped.envios;
                const pres = Array.isArray(ped.entrega_presencial)
                  ? ped.entrega_presencial[0]
                  : ped.entrega_presencial;
                const estadoActual = esEnvio
                  ? env?.estado_envio || "preparando"
                  : pres?.estado_entrega || "programada";

                return (
                  <div
                    key={ped.id_pedido}
                    className="bg-zinc-50 border border-zinc-200/90 p-5 rounded-3xl flex flex-wrap justify-between items-center gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5">
                        <p className="font-black text-sm uppercase">
                          Orden #{ped.id_pedido} — {ped.user?.name} {ped.user?.apellido}
                        </p>
                        <span
                          className={`text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase ${
                            estadoActual === "entregado"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-zinc-200 text-zinc-800"
                          }`}
                        >
                          {estadoActual}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500">
                        Modalidad: <strong className="uppercase text-zinc-800">{ped.tipo_entrega}</strong> • Pago:{" "}
                        {ped.pagos?.[0]?.metodo_pag || "tarjeta"} ({ped.pagos?.[0]?.estado_pag || "pagado"})
                        {!esEnvio && pres?.p_encuentro ? ` • Punto: ${pres.p_encuentro}` : ""}
                        {esEnvio && env?.numero_guia ? ` • Guía (${env.paqueteria}): ${env.numero_guia}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-black text-sm text-zinc-950">
                        ${Number(ped.total).toLocaleString("es-MX")} MXN
                      </span>
                      <select
                        value={estadoActual}
                        onChange={(e) => actualizarEstadoEntregaDueno(ped, e.target.value)}
                        className="bg-white border border-zinc-300 focus:border-zinc-950 rounded-full px-3.5 py-2 text-xs font-bold outline-none"
                      >
                        {esEnvio ? (
                          <>
                            <option value="preparando">Preparando</option>
                            <option value="enviado">Enviado</option>
                            <option value="entregado">Entregado</option>
                          </>
                        ) : (
                          <>
                            <option value="programada">Programada</option>
                            <option value="entregado">Entregado</option>
                            <option value="cancelada">Cancelada</option>
                          </>
                        )}
                      </select>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* PESTAÑA 4: PERSONAL Y ROLES */}
        {tabActiva === "equipo" && (
          <div className="space-y-6">
            <form
              onSubmit={crearEmpleado}
              className="bg-zinc-50 border border-zinc-200/90 p-5 rounded-3xl grid grid-cols-1 sm:grid-cols-5 gap-3"
            >
              <input
                required
                placeholder="Nombre"
                value={nuevoEmpNombre}
                onChange={(e) => setNuevoEmpNombre(e.target.value)}
                className="bg-white border border-zinc-200 px-3.5 py-2.5 rounded-2xl text-xs outline-none"
              />
              <input
                required
                placeholder="Apellido"
                value={nuevoEmpApellido}
                onChange={(e) => setNuevoEmpApellido(e.target.value)}
                className="bg-white border border-zinc-200 px-3.5 py-2.5 rounded-2xl text-xs outline-none"
              />
              <input
                required
                type="email"
                placeholder="correo@flewstore.com"
                value={nuevoEmpEmail}
                onChange={(e) => setNuevoEmpEmail(e.target.value)}
                className="bg-white border border-zinc-200 px-3.5 py-2.5 rounded-2xl text-xs outline-none"
              />
              <input
                placeholder="Teléfono"
                value={nuevoEmpTel}
                onChange={(e) => setNuevoEmpTel(e.target.value)}
                className="bg-white border border-zinc-200 px-3.5 py-2.5 rounded-2xl text-xs outline-none"
              />
              <button
                type="submit"
                className="bg-zinc-950 text-white font-black uppercase tracking-wider rounded-full text-xs py-2.5 px-4 hover:bg-zinc-800 transition"
              >
                + Alta Empleado
              </button>
            </form>

            <div className="space-y-2.5">
              {usuarios.map((u) => {
                const esTu = u.id_user === duenoActivo?.id_user;
                const esEmpleado = u.id_rol === 2;
                const esCliente = u.id_rol === 3;

                return (
                  <div
                    key={u.id_user}
                    className="bg-zinc-50 border border-zinc-200/90 p-4 rounded-3xl flex flex-wrap justify-between items-center gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-black text-sm text-zinc-950">
                          {u.name} {u.apellido}
                        </p>
                        {esTu && (
                          <span className="text-[10px] bg-zinc-950 text-white px-2.5 py-0.5 rounded-full font-black uppercase">
                            Propietario
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-500">
                        {u.email} {u.telefono ? `• ${u.telefono}` : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!esTu && esCliente && (
                        <button
                          onClick={() => cambiarRolUsuario(u.id_user, 2)}
                          className="bg-zinc-950 text-white text-[11px] font-black uppercase tracking-wider px-3.5 py-1.5 rounded-full hover:bg-zinc-800 transition"
                        >
                          Hacer Empleado
                        </button>
                      )}
                      {!esTu && esEmpleado && (
                        <button
                          onClick={() => cambiarRolUsuario(u.id_user, 3)}
                          className="border border-zinc-300 hover:border-zinc-950 text-zinc-950 text-[11px] font-black uppercase tracking-wider px-3.5 py-1.5 rounded-full transition"
                        >
                          Pasar a Cliente
                        </button>
                      )}
                      {!esTu && (
                        <button
                          onClick={() => eliminarUsuario(u.id_user, u.name)}
                          className="text-[11px] font-bold uppercase tracking-wider text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-full transition"
                        >
                          Eliminar
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Modal de Edición de Prenda */}
      {prodEditando && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={guardarEdicionProducto}
            className="bg-white border border-zinc-200 rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h3 className="text-xs font-black uppercase tracking-[0.15em]">Editar Prenda</h3>
              <button
                type="button"
                onClick={() => setProdEditando(null)}
                className="text-xs font-bold text-zinc-400 hover:text-zinc-950"
              >
                ✕
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                Nombre
              </label>
              <input
                required
                value={prodEditando.nombre}
                onChange={(e) => setProdEditando({ ...prodEditando, nombre: e.target.value })}
                className="w-full bg-zinc-50 border border-zinc-200 focus:border-zinc-950 px-3.5 py-2.5 rounded-2xl text-sm outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                Categoría
              </label>
              <select
                value={prodEditando.id_cate}
                onChange={(e) => setProdEditando({ ...prodEditando, id_cate: e.target.value })}
                className="w-full bg-zinc-50 border border-zinc-200 focus:border-zinc-950 px-3.5 py-2.5 rounded-2xl text-sm outline-none"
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
                  Precio
                </label>
                <input
                  required
                  type="number"
                  value={prodEditando.precio}
                  onChange={(e) => setProdEditando({ ...prodEditando, precio: e.target.value })}
                  className="w-full bg-zinc-50 border border-zinc-200 focus:border-zinc-950 px-3 py-2.5 rounded-2xl text-sm outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                  Talla
                </label>
                <select
                  value={prodEditando.id_talla}
                  onChange={(e) => setProdEditando({ ...prodEditando, id_talla: e.target.value })}
                  className="w-full bg-zinc-50 border border-zinc-200 focus:border-zinc-950 px-3 py-2.5 rounded-2xl text-sm outline-none"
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
                  min="0"
                  value={prodEditando.stock}
                  onChange={(e) => setProdEditando({ ...prodEditando, stock: e.target.value })}
                  className="w-full bg-zinc-50 border border-zinc-200 focus:border-zinc-950 px-3 py-2.5 rounded-2xl text-sm outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                Descripción
              </label>
              <textarea
                rows={3}
                value={prodEditando.descripcion}
                onChange={(e) => setProdEditando({ ...prodEditando, descripcion: e.target.value })}
                className="w-full bg-zinc-50 border border-zinc-200 focus:border-zinc-950 px-3.5 py-2.5 rounded-2xl text-sm outline-none resize-none"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setProdEditando(null)}
                className="flex-1 border border-zinc-300 text-zinc-950 font-black text-xs uppercase tracking-wider py-3 rounded-full"
              >
                Cancelar
              </button>
              <button
                disabled={guardandoEdicion}
                type="submit"
                className="flex-1 bg-zinc-950 text-white font-black text-xs uppercase tracking-wider py-3 rounded-full hover:bg-zinc-800"
              >
                {guardandoEdicion ? "Guardando..." : "Guardar Cambios"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}