"use client";
import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function AdminDuenoPage() {
  const [emailLogin, setEmailLogin] = useState("");
  const [duenoActivo, setDuenoActivo] = useState<any>(null);
  const [errorLogin, setErrorLogin] = useState("");

  const [categorias, setCategorias] = useState<any[]>([]);
  const [tallas, setTallas] = useState<any[]>([]);
  const [productos, setProductos] = useState<any[]>([]);
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [usuarios, setUsuarios] = useState<any[]>([]);

  // Formulario de nueva prenda
  const [nombre, setNombre] = useState("");
  const [precio, setPrecio] = useState("");
  const [idCate, setIdCate] = useState("1");
  const [idTalla, setIdTalla] = useState("3");
  const [stock, setStock] = useState("5");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [subiendo, setSubiendo] = useState(false);

  // Modal de edición de producto existente
  const [prodEditando, setProdEditando] = useState<any>(null);
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);

  // Formulario para alta de empleado
  const [nuevoEmpNombre, setNuevoEmpNombre] = useState("");
  const [nuevoEmpApellido, setNuevoEmpApellido] = useState("");
  const [nuevoEmpEmail, setNuevoEmpEmail] = useState("");
  const [nuevoEmpTel, setNuevoEmpTel] = useState("");

  const iniciarSesionDueno = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorLogin("");
    const { data, error } = await supabase
      .from("user")
      .select("*")
      .ilike("email", emailLogin.trim())
      .eq("id_rol", 1)
      .limit(1)
      .maybeSingle();

    if (error || !data) {
      setErrorLogin("Acceso denegado. Este portal es exclusivo para el Dueño.");
      return;
    }
    setDuenoActivo(data);
    cargarTodo();
  };

  const cargarTodo = async () => {
    const { data: cats } = await supabase.from("categoria").select("*");
    const { data: tals } = await supabase.from("tallas").select("*");
    const { data: prods } = await supabase
      .from("productos")
      .select("*, categoria(name_cate), produ_talla(id_prod_talla, id_talla, stock, tallas(etiqueta_talla))")
      .order("id", { ascending: false });
    const { data: peds, error: errPeds } = await supabase
      .from("pedido")
      .select("*, user(name, apellido), pagos(metodo_pag, estado_pag, fecha_pag)")
      .order("id_pedido", { ascending: false });
    if (errPeds) console.error("Error cargando pedidos:", errPeds.message);
    const { data: usrs } = await supabase
      .from("user")
      .select("*, rol(name_rol)")
      .order("id_user", { ascending: true });

    if (cats) setCategorias(cats);
    if (tals) setTallas(tals);
    if (prods) setProductos(prods);
    if (peds) setPedidos(peds);
    if (usrs) setUsuarios(usrs);
  };

  // --- CRUD DE PRODUCTOS (CREAR, EDITAR, SURTIR, ELIMINAR) ---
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
    cargarTodo();
    alert("✅ Prenda publicada en el catálogo.");
  };

  const abrirModalEdicion = (p: any) => {
    const pt = p.produ_talla?.[0];
    setProdEditando({
      id: p.id,
      nombre: p.nombre,
      precio: p.precio,
      id_cate: p.id_cate || 1,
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
    alert("✅ Prenda actualizada correctamente.");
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

  // --- GESTIÓN DE PERSONAL Y USUARIOS (CREAR, CAMBIAR ROL, ELIMINAR) ---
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
    alert("✅ Empleado registrado. Ya puede entrar desde Iniciar Sesión.");
  };

  const cambiarRolUsuario = async (id_user: number, nuevoRol: number) => {
    if (id_user === duenoActivo.id_user) {
      return alert("No puedes quitarte el rol de Dueño a tu propia cuenta activa.");
    }
    const { error } = await supabase
      .from("user")
      .update({ id_rol: nuevoRol })
      .eq("id_user", id_user);

    if (error) return alert("Error cambiando rol: " + error.message);
    cargarTodo();
  };

  const eliminarUsuario = async (id_user: number, nombreUser: string) => {
    if (id_user === duenoActivo.id_user) {
      return alert("No puedes eliminar tu propia cuenta de Dueño mientras estás conectado.");
    }
    if (!confirm(`¿Seguro que deseas eliminar la cuenta de ${nombreUser}?`)) return;
    const { error } = await supabase.from("user").delete().eq("id_user", id_user);
    if (error) return alert("No se pudo eliminar (puede tener pedidos asociados): " + error.message);
    cargarTodo();
  };

  // --- CÁLCULOS DE CORTE DE CAJA Y RESUMEN FINANCIERO ---
  const hoyISO = new Date().toISOString().slice(0, 10);
  const pedidosHoy = pedidos.filter((p) => (p.fecha_pedido || "").startsWith(hoyISO));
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

  // Alertas de inventario
  const prendasAgotadas = productos.filter((p) => p.produ_talla?.some((pt: any) => pt.stock === 0));
  const prendasBajoStock = productos.filter((p) => p.produ_talla?.some((pt: any) => pt.stock > 0 && pt.stock <= 2));

  if (!duenoActivo) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-6">
        <form onSubmit={iniciarSesionDueno} className="bg-zinc-900 border border-zinc-800 p-8 rounded-2xl max-w-md w-full space-y-4">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold uppercase tracking-widest text-amber-400">Administración General</span>
            <Link href="/" className="text-xs text-zinc-400 hover:text-white">← Tienda</Link>
          </div>
          <h1 className="text-2xl font-black">ACCESO DUEÑO</h1>
          <p className="text-xs text-zinc-400">Ingresa las credenciales del propietario para gestionar finanzas, personal y catálogo.</p>
          <input
            required
            type="email"
            placeholder="dueno@flewstore.com"
            value={emailLogin}
            onChange={(e) => setEmailLogin(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-700 p-3 rounded-xl text-sm text-white"
          />
          {errorLogin && <p className="text-xs text-red-400">{errorLogin}</p>}
          <button type="submit" className="w-full bg-amber-400 text-zinc-950 font-black py-3 rounded-xl hover:bg-amber-300">
            INGRESAR COMO PROPIETARIO
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Cabecera Ejecutiva */}
        <div className="bg-zinc-950 text-white p-6 rounded-2xl flex flex-wrap justify-between items-center gap-4">
          <div>
            <span className="text-xs font-bold text-amber-400 uppercase">👑 Control Total — Propietario</span>
            <h1 className="text-2xl font-black">FLEW STORE — DIRECCIÓN GENERAL</h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={exportarCorteCSV}
              className="bg-emerald-500 text-zinc-950 px-4 py-2 rounded-lg text-xs font-black hover:bg-emerald-400 transition"
            >
              📊 Descargar Corte (CSV)
            </button>
            <Link href="/" className="bg-zinc-800 px-4 py-2 rounded-lg text-xs font-bold hover:bg-zinc-700">
              Ver Tienda
            </Link>
            <button onClick={() => setDuenoActivo(null)} className="bg-red-950 text-red-300 px-4 py-2 rounded-lg text-xs font-bold">
              Cerrar Sesión
            </button>
          </div>
        </div>

        {/* Módulo de Corte de Caja y Resumen Ejecutivo */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-xs">
            <p className="text-xs font-bold uppercase text-zinc-400">Corte de Caja (Hoy)</p>
            <p className="text-2xl font-black text-emerald-600 mt-1">${corteHoy} MXN</p>
            <p className="text-xs text-zinc-500 mt-1">{pedidosHoy.length} ventas cerradas hoy</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-xs">
            <p className="text-xs font-bold uppercase text-zinc-400">Ingresos Históricos</p>
            <p className="text-2xl font-black text-cyan-600 mt-1">${ingresosTotales} MXN</p>
            <p className="text-xs text-zinc-500 mt-1">{pedidos.length} pedidos totales pagados</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-xs">
            <p className="text-xs font-bold uppercase text-zinc-400">Desglose por Canal</p>
            <p className="text-xs font-bold text-zinc-800 mt-2">🚚 Envíos Nacionales: ${totalEnvios} MXN</p>
            <p className="text-xs font-bold text-zinc-800 mt-1">🤝 Pachuca Personal: ${totalPresencial} MXN</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-xs">
            <p className="text-xs font-bold uppercase text-zinc-400">Ticket Promedio</p>
            <p className="text-2xl font-black text-zinc-900 mt-1">${ticketPromedio} MXN</p>
            <p className="text-xs text-zinc-500 mt-1">Promedio por compra</p>
          </div>
        </div>

        {/* Alertas Automáticas de Inventario */}
        {(prendasAgotadas.length > 0 || prendasBajoStock.length > 0) && (
          <div className="bg-red-50 border border-red-200 p-4 rounded-2xl">
            <div className="text-xs text-red-900 space-y-1">
              <p className="font-black text-sm">⚠️ ALERTAS DE INVENTARIO EN TIENDA</p>
              {prendasAgotadas.length > 0 && (
                <p>
                  🔴 <strong>Agotados (0 disponibles):</strong> {prendasAgotadas.map((p) => p.nombre).join(", ")}
                </p>
              )}
              {prendasBajoStock.length > 0 && (
                <p>
                  🟡 <strong>Por agotarse (1-2 piezas):</strong> {prendasBajoStock.map((p) => p.nombre).join(", ")}
                </p>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Formulario Alta de Prenda */}
          <form onSubmit={handleSubirPrenda} className="bg-white p-6 rounded-2xl border border-zinc-200 space-y-4 h-fit shadow-xs">
            <h2 className="font-black text-lg border-b pb-3">+ Publicar Nueva Prenda</h2>

            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Nombre de la prenda</label>
              <input
                required
                placeholder="Ej. Hoodie Oversize Black"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full border border-zinc-300 p-2.5 rounded-xl text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Categoría</label>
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
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Precio ($ MXN)</label>
                <input
                  required
                  type="number"
                  min="1"
                  placeholder="899"
                  value={precio}
                  onChange={(e) => setPrecio(e.target.value)}
                  className="w-full border border-zinc-300 p-2.5 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Talla</label>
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
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Stock (Pzas)</label>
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
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Fotografía del Producto</label>
              <label className="flex flex-col items-center justify-center w-full p-4 border-2 border-dashed border-zinc-300 rounded-xl cursor-pointer bg-zinc-50 hover:bg-zinc-100 hover:border-cyan-500 transition text-center">
                <span className="bg-zinc-950 text-white text-xs font-bold px-4 py-2 rounded-lg mb-1.5">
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
              className="w-full bg-zinc-950 text-amber-400 font-black py-3.5 rounded-xl hover:bg-zinc-800 transition"
            >
              {subiendo ? "Subiendo prenda..." : "PUBLICAR EN TIENDA"}
            </button>
          </form>

          <div className="lg:col-span-2 space-y-6">
            {/* Catálogo Completo con EDITAR, SURTIR Y ELIMINAR */}
            <div className="bg-white p-6 rounded-2xl border border-zinc-200">
              <h2 className="font-black text-lg mb-4">Catálogo Completo (Editar, Surtir y Eliminar)</h2>
              <div className="space-y-3">
                {productos.map((p) => {
                  const pt = p.produ_talla?.[0];
                  const cant = pt?.stock ?? 0;
                  return (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                      <div className="flex items-center gap-3">
                        <img src={p.imagen} alt={p.nombre} className="w-14 h-14 object-cover rounded-xl bg-zinc-100" />
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-sm">{p.nombre}</p>
                            <span className="text-[11px] bg-zinc-100 px-2 py-0.5 rounded font-semibold">
                              {p.categoria?.name_cate}
                            </span>
                            {cant === 0 ? (
                              <span className="text-[10px] bg-red-600 text-white font-black px-2 py-0.5 rounded-full">AGOTADO</span>
                            ) : cant <= 2 ? (
                              <span className="text-[10px] bg-amber-400 text-zinc-950 font-black px-2 py-0.5 rounded-full">STOCK BAJO</span>
                            ) : (
                              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">EN STOCK</span>
                            )}
                          </div>
                          <p className="text-xs text-zinc-500 mt-1">
                            <strong>${p.precio} MXN</strong> | Talla: <strong>{pt?.tallas?.etiqueta_talla || "L"}</strong> •{" "}
                            <span className={cant === 0 ? "text-red-600 font-bold" : "font-semibold"}>
                              {cant} piezas disponibles
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => abrirModalEdicion(p)}
                          className="text-xs bg-amber-100 text-amber-900 font-bold px-3 py-1.5 rounded-lg hover:bg-amber-200"
                        >
                          ✏️ Editar
                        </button>
                        {pt && (
                          <button
                            onClick={() => surtirStock(pt.id_prod_talla, cant)}
                            className="text-xs bg-cyan-100 text-cyan-900 font-bold px-3 py-1.5 rounded-lg hover:bg-cyan-200"
                          >
                            + Surtir
                          </button>
                        )}
                        <button
                          onClick={() => eliminarProducto(p.id)}
                          className="text-xs bg-red-100 text-red-700 font-bold px-3 py-1.5 rounded-lg hover:bg-red-200"
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Historial de Ventas */}
            <div className="bg-white p-6 rounded-2xl border border-zinc-200">
              <h2 className="font-black text-lg mb-4">Detalle de Ventas y Pagos</h2>
              {pedidos.length === 0 ? (
                <p className="text-sm text-zinc-500">Sin ventas registradas aún.</p>
              ) : (
                <div className="space-y-2">
                  {pedidos.map((ped) => (
                    <div key={ped.id_pedido} className="flex justify-between items-center p-3 bg-zinc-50 rounded-xl text-sm">
                      <div>
                        <p className="font-bold">
                          Pedido #{ped.id_pedido} — {ped.user?.name} {ped.user?.apellido}
                        </p>
                        <p className="text-xs text-zinc-500">
                          Entrega: <strong className="uppercase">{ped.tipo_entrega}</strong> | Pago:{" "}
                          {ped.pagos?.[0]?.metodo_pag} ({ped.pagos?.[0]?.estado_pag})
                        </p>
                      </div>
                      <span className="font-black text-cyan-600">${ped.total} MXN</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Gestión Activa de Personal y Usuarios (Alta, Cambio de Rol, Eliminación) */}
            <div className="bg-white p-6 rounded-2xl border border-zinc-200 space-y-4">
              <div>
                <h2 className="font-black text-lg">Gestión de Personal y Cuentas</h2>
                <p className="text-xs text-zinc-500">
                  Da de alta repartidores/empleados, cambia permisos entre roles o elimina cuentas.
                </p>
              </div>

              <form onSubmit={crearEmpleado} className="grid grid-cols-1 sm:grid-cols-5 gap-2 bg-zinc-50 p-3 rounded-xl border">
                <input
                  required
                  placeholder="Nombre"
                  value={nuevoEmpNombre}
                  onChange={(e) => setNuevoEmpNombre(e.target.value)}
                  className="border bg-white p-2 rounded-lg text-xs"
                />
                <input
                  required
                  placeholder="Apellido"
                  value={nuevoEmpApellido}
                  onChange={(e) => setNuevoEmpApellido(e.target.value)}
                  className="border bg-white p-2 rounded-lg text-xs"
                />
                <input
                  required
                  type="email"
                  placeholder="correo@flewstore.com"
                  value={nuevoEmpEmail}
                  onChange={(e) => setNuevoEmpEmail(e.target.value)}
                  className="border bg-white p-2 rounded-lg text-xs"
                />
                <input
                  placeholder="Teléfono"
                  value={nuevoEmpTel}
                  onChange={(e) => setNuevoEmpTel(e.target.value)}
                  className="border bg-white p-2 rounded-lg text-xs"
                />
                <button type="submit" className="bg-zinc-950 text-amber-400 font-bold rounded-lg text-xs py-2 px-3 hover:bg-zinc-800">
                  + Alta Empleado
                </button>
              </form>

              <div className="space-y-2 text-sm">
                {usuarios.map((u) => (
                  <div key={u.id_user} className="flex flex-wrap justify-between items-center gap-2 border-b pb-2.5">
                    <div>
                      <p className="font-bold text-sm">
                        {u.name} {u.apellido}{" "}
                        {u.id_user === duenoActivo.id_user && (
                          <span className="text-[10px] bg-amber-400 text-zinc-950 px-2 py-0.5 rounded-full font-black ml-1">
                            TÚ
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-zinc-500">{u.email} {u.telefono ? `• ${u.telefono}` : ""}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={u.id_rol}
                        disabled={u.id_user === duenoActivo.id_user}
                        onChange={(e) => cambiarRolUsuario(u.id_user, Number(e.target.value))}
                        className="border border-zinc-300 rounded-lg px-2.5 py-1 text-xs font-bold bg-white"
                      >
                        <option value={1}>👑 Dueño</option>
                        <option value={2}>📦 Empleado</option>
                        <option value={3}>🛍️ Cliente</option>
                      </select>

                      <button
                        disabled={u.id_user === duenoActivo.id_user}
                        onClick={() => eliminarUsuario(u.id_user, `${u.name} ${u.apellido}`)}
                        className="text-xs bg-red-100 text-red-700 font-bold px-2.5 py-1 rounded-lg hover:bg-red-200 disabled:opacity-30"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal para Editar Producto Existente */}
      {prodEditando && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <form onSubmit={guardarEdicionProducto} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-black text-lg">✏️ Editar Prenda #{prodEditando.id}</h3>
              <button type="button" onClick={() => setProdEditando(null)} className="text-xs font-bold text-zinc-500">
                ✕ Cerrar
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Nombre</label>
              <input
                required
                value={prodEditando.nombre}
                onChange={(e) => setProdEditando({ ...prodEditando, nombre: e.target.value })}
                className="w-full border p-2.5 rounded-xl text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Categoría</label>
              <select
                value={prodEditando.id_cate}
                onChange={(e) => setProdEditando({ ...prodEditando, id_cate: e.target.value })}
                className="w-full border p-2.5 rounded-xl text-sm bg-white"
              >
                {categorias.map((c) => (
                  <option key={c.id_categ} value={c.id_categ}>{c.name_cate}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Precio MXN</label>
                <input
                  required
                  type="number"
                  min="1"
                  value={prodEditando.precio}
                  onChange={(e) => setProdEditando({ ...prodEditando, precio: e.target.value })}
                  className="w-full border p-2.5 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Talla</label>
                <select
                  value={prodEditando.id_talla}
                  onChange={(e) => setProdEditando({ ...prodEditando, id_talla: e.target.value })}
                  className="w-full border p-2.5 rounded-xl text-sm bg-white"
                >
                  {tallas.map((t) => (
                    <option key={t.id_talla} value={t.id_talla}>{t.etiqueta_talla}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Stock</label>
                <input
                  required
                  type="number"
                  min="0"
                  value={prodEditando.stock}
                  onChange={(e) => setProdEditando({ ...prodEditando, stock: e.target.value })}
                  className="w-full border p-2.5 rounded-xl text-sm"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setProdEditando(null)}
                className="w-1/3 border py-2.5 rounded-xl text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                disabled={guardandoEdicion}
                type="submit"
                className="w-2/3 bg-zinc-950 text-amber-400 py-2.5 rounded-xl text-xs font-black hover:bg-zinc-800"
              >
                {guardandoEdicion ? "Guardando..." : "GUARDAR CAMBIOS"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}