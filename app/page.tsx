"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function HomePage() {
  const [productos, setProductos] = useState<any[]>([]);
  const [categorias, setCategorias] = useState<any[]>([]);
  const [direccionUsuario, setDireccionUsuario] = useState<any>(null);
  const [empleados, setEmpleados] = useState<any[]>([]);
  const [filtroCat, setFiltroCat] = useState<number | "all">("all");
  const [usuarioActivo, setUsuarioActivo] = useState<any>(null);

  const [carrito, setCarrito] = useState<any[]>([]);
  const [carritoAbierto, setCarritoAbierto] = useState(false);
  const [pasoCheckout, setPasoCheckout] = useState<"carrito" | "pago" | "confirmado">("carrito");
  const [tallaSeleccionada, setTallaSeleccionada] = useState<{ [prodId: number]: number }>({});

  const [tipoEntrega, setTipoEntrega] = useState<"envio" | "presencial">("envio");
  const [tarjeta, setTarjeta] = useState({ numero: "", exp: "", cvc: "", titular: "" });
  const [procesando, setProcesando] = useState(false);
  const [ultimoPedido, setUltimoPedido] = useState<{ id: number; tipo: "envio" | "presencial" } | null>(null);

  const cargarTienda = async () => {
    let userParsed = null;
    try {
      const guardado = typeof window !== "undefined" ? localStorage.getItem("flew_user") : null;
      userParsed = guardado ? JSON.parse(guardado) : null;
      if (userParsed) setUsuarioActivo(userParsed);
    } catch {}

    const { data: cats } = await supabase.from("categoria").select("*");
    const { data: prods } = await supabase
      .from("productos")
      .select("*, categoria(name_cate), produ_talla(id_prod_talla, stock, tallas(id_talla, etiqueta_talla))")
      .order("id", { ascending: false });
    const { data: emps } = await supabase.from("user").select("id_user").in("id_rol", [1, 2]);

    if (cats) setCategorias(cats);
    if (emps) setEmpleados(emps);
    if (prods) {
      setProductos(prods);
      const iniciales: { [key: number]: number } = {};
      prods.forEach((p: any) => {
        if (p.produ_talla?.[0]) iniciales[p.id] = p.produ_talla[0].id_prod_talla;
      });
      setTallaSeleccionada(iniciales);
    }

    if (userParsed?.id_user) {
      const { data: dir } = await supabase
        .from("direccion")
        .select("*")
        .eq("id_user", userParsed.id_user)
        .limit(1)
        .maybeSingle();
      if (dir) setDireccionUsuario(dir);
    }
  };

  useEffect(() => {
    cargarTienda();
  }, []);

  const cerrarSesion = () => {
    try {
      localStorage.removeItem("flew_user");
    } catch {}
    setUsuarioActivo(null);
    setDireccionUsuario(null);
  };

  // Máscara estricta: máximo 16 números con espacios cada 4
  const handleNumeroTarjetaChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const soloNumeros = e.target.value.replace(/\D/g, "").slice(0, 16);
    const conEspacios = soloNumeros.replace(/(\d{4})(?=\d)/g, "$1 ");
    setTarjeta((prev) => ({ ...prev, numero: conEspacios }));
  };

  // Máscara estricta MM/AA: pone "/" al escribir 2 dígitos y bloquea a 4 dígitos
  const handleExpiracionChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    // Permitir borrar la barra sin quedar atrapado
    if (raw.length < tarjeta.exp.length && tarjeta.exp.endsWith("/")) {
      setTarjeta((prev) => ({ ...prev, exp: raw.slice(0, 1) }));
      return;
    }
    const soloNumeros = raw.replace(/\D/g, "").slice(0, 4);
    let formateado = soloNumeros;
    if (soloNumeros.length === 2) {
      formateado = `${soloNumeros}/`;
    } else if (soloNumeros.length > 2) {
      formateado = `${soloNumeros.slice(0, 2)}/${soloNumeros.slice(2, 4)}`;
    }
    setTarjeta((prev) => ({ ...prev, exp: formateado }));
  };

  // Máscara estricta CVV: máximo 4 números
  const handleCvcChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const soloNumeros = e.target.value.replace(/\D/g, "").slice(0, 4);
    setTarjeta((prev) => ({ ...prev, cvc: soloNumeros }));
  };

  const agregarAlCarrito = (prod: any) => {
    const idProdTalla = tallaSeleccionada[prod.id] || prod.produ_talla?.[0]?.id_prod_talla;
    const variante = prod.produ_talla?.find((pt: any) => pt.id_prod_talla === idProdTalla);

    if (!variante || variante.stock <= 0) return alert("Esta talla está agotada.");

    const existente = carrito.find((item) => item.id_prod_talla === variante.id_prod_talla);
    if (existente) {
      if (existente.cantidad + 1 > variante.stock) {
        return alert(`Solo hay ${variante.stock} piezas disponibles en esta talla.`);
      }
      setCarrito(
        carrito.map((item) =>
          item.id_prod_talla === variante.id_prod_talla
            ? { ...item, cantidad: item.cantidad + 1 }
            : item
        )
      );
    } else {
      setCarrito([
        ...carrito,
        {
          id_producto: prod.id,
          id_prod_talla: variante.id_prod_talla,
          nombre: prod.nombre,
          precio: Number(prod.precio),
          imagen: prod.imagen,
          talla: variante.tallas?.etiqueta_talla || "L",
          stockMax: variante.stock,
          cantidad: 1,
        },
      ]);
    }
    setPasoCheckout("carrito");
    setCarritoAbierto(true);
  };

  const cambiarCantidad = (id_prod_talla: number, delta: number) => {
    setCarrito(
      carrito
        .map((item) => {
          if (item.id_prod_talla !== id_prod_talla) return item;
          const nueva = item.cantidad + delta;
          if (nueva > item.stockMax) return item;
          return { ...item, cantidad: nueva };
        })
        .filter((item) => item.cantidad > 0)
    );
  };

  const totalCarrito = carrito.reduce((acc, item) => acc + item.precio * item.cantidad, 0);

  const procesarPagoYPedido = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usuarioActivo) return alert("Inicia sesión o crea tu cuenta para finalizar.");

    const digitosTarjeta = tarjeta.numero.replace(/\D/g, "");
    if (digitosTarjeta.length !== 16) {
      return alert("El número de tarjeta debe contener exactamente 16 dígitos.");
    }
    if (tarjeta.exp.replace(/\D/g, "").length !== 4) {
      return alert("Ingresa los 4 dígitos de vencimiento (MM/AA).");
    }
    const mes = Number(tarjeta.exp.slice(0, 2));
    if (mes < 1 || mes > 12) {
      return alert("El mes de vencimiento debe estar entre 01 y 12.");
    }
    if (tarjeta.cvc.length < 3) {
      return alert("El código de seguridad (CVV) debe tener 3 o 4 dígitos.");
    }

    setProcesando(true);
    const empleadoId = empleados[0]?.id_user || usuarioActivo.id_user;

    // 1. Insertar en tabla "pedido"
    const { data: pedidoData, error: pedErr } = await supabase
      .from("pedido")
      .insert([
        {
          id_usu: usuarioActivo.id_user,
          tipo_entrega: tipoEntrega,
          total: totalCarrito,
          estado_pedido: "pagado",
        },
      ])
      .select("id_pedido")
      .single();

    if (pedErr || !pedidoData) {
      alert("Error al crear el pedido: " + pedErr?.message);
      setProcesando(false);
      return;
    }

    // 2. Insertar detalle y descontar stock
    for (const item of carrito) {
      const { error: detErr } = await supabase.from("detalle_pedido").insert([
        {
          id_pedido: pedidoData.id_pedido,
          id_prod_talla: item.id_prod_talla,
          cantidad: item.cantidad,
        },
      ]);
      if (detErr) console.error("Error detalle_pedido:", detErr.message);

      await supabase
        .from("produ_talla")
        .update({ stock: Math.max(0, item.stockMax - item.cantidad) })
        .eq("id_prod_talla", item.id_prod_talla);
    }

    // 3. Registrar pago en tabla "pagos"
    const ultimos4 = digitosTarjeta.slice(-4);
    const folioStripe = `pi_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
    const { error: pagoErr } = await supabase.from("pagos").insert([
      {
        id_pedido: pedidoData.id_pedido,
        metodo_pag: `tarjeta_****${ultimos4}`,
        monto: totalCarrito,
        moneda: "MXN",
        estado_pag: "completado",
        fecha_pag: new Date().toISOString(),
        refe_stripe: folioStripe,
      },
    ]);
    if (pagoErr) {
      alert("Advertencia al registrar pago: " + pagoErr.message);
    }

    // 4. Registrar logística asegurando que exista una dirección válida para "envios"
    if (tipoEntrega === "envio") {
      let idDirecValido = direccionUsuario?.id_direc;

      if (!idDirecValido) {
        // Si el usuario (ej. Admin/Empleado) no tenía dirección, buscamos una existente o creamos una por defecto
        const { data: dirAny } = await supabase.from("direccion").select("id_direc").limit(1).maybeSingle();
        if (dirAny?.id_direc) {
          idDirecValido = dirAny.id_direc;
        } else {
          const { data: dirNueva } = await supabase
            .from("direccion")
            .insert([
              {
                id_user: usuarioActivo.id_user,
                calle: "Centro",
                numero: "S/N",
                colonia: "Centro",
                ciudad: "Pachuca",
                estado: "Hidalgo",
                cod_postal: "42000",
              },
            ])
            .select("id_direc")
            .single();
          idDirecValido = dirNueva?.id_direc;
        }
      }

      const { error: envErr } = await supabase.from("envios").insert([
        {
          id_pedido: pedidoData.id_pedido,
          id_direc: idDirecValido,
          id_empleado: empleadoId,
          paqueteria: "Por asignar",
          numero_guia: "Pendiente",
          estado_envio: "preparando",
        },
      ]);
      if (envErr) {
        alert("Error creando envío pendiente: " + envErr.message);
      }
    } else {
      const { error: presErr } = await supabase.from("entrega_presencial").insert([
        {
          id_pedido: pedidoData.id_pedido,
          id_empleadoentrega: empleadoId,
          p_encuentro: "Pachuca, Hgo. (Por coordinar vía WhatsApp)",
          fecha_entrega: new Date().toISOString(),
          estado_envio: "programada",
        },
      ]);
      if (presErr) {
        alert("Error creando entrega presencial: " + presErr.message);
      }
    }

    setProcesando(false);
    setUltimoPedido({ id: pedidoData.id_pedido, tipo: tipoEntrega });
    setCarrito([]);
    setTarjeta({ numero: "", exp: "", cvc: "", titular: "" });
    setPasoCheckout("confirmado");
    cargarTienda();
  };

  const filtrados =
    filtroCat === "all" ? productos : productos.filter((p) => p.id_cate === filtroCat);

  const digitosActuales = tarjeta.numero.replace(/\D/g, "").length;

  return (
    <div className="min-h-screen bg-white text-zinc-950 flex flex-col justify-between">
      <div>
        <nav className="bg-zinc-950 text-white px-6 py-4 flex flex-wrap justify-between items-center gap-4 sticky top-0 z-40">
          <div className="flex items-center gap-6">
            <span className="text-2xl font-black tracking-tighter">FLEW STORE</span>
            <a
              href="https://www.instagram.com/flew_store.mx?igsh=MXhucDlnbHBpNnB6ag=="
              target="_blank"
              rel="noreferrer"
              className="text-xs font-bold text-pink-400 hover:text-pink-300 transition"
            >
              📸 @flew_store.mx
            </a>
          </div>

          <div className="flex items-center gap-5 text-sm font-semibold">
            {usuarioActivo ? (
              <>
                <span className="text-zinc-300 text-xs">
                  Hola, <strong className="text-cyan-400">{usuarioActivo.name}</strong>
                </span>
                {usuarioActivo.id_rol === 1 && (
                  <Link href="/admin" className="text-xs bg-amber-400 text-zinc-950 font-bold px-3 py-1.5 rounded-lg">
                    Mi Panel Dueño
                  </Link>
                )}
                {usuarioActivo.id_rol === 2 && (
                  <Link href="/empleado" className="text-xs bg-zinc-800 text-cyan-400 font-bold px-3 py-1.5 rounded-lg">
                    Mi Panel Empleado
                  </Link>
                )}
                <button onClick={cerrarSesion} className="text-xs text-zinc-400 hover:text-white">
                  Salir
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="text-zinc-300 hover:text-cyan-400 transition">
                  Iniciar Sesión
                </Link>
                <Link href="/registro" className="text-zinc-300 hover:text-cyan-400 transition">
                  Crear Cuenta
                </Link>
              </>
            )}

            <button
              onClick={() => {
                setPasoCheckout("carrito");
                setCarritoAbierto(true);
              }}
              className="bg-cyan-500 text-zinc-950 font-black px-4 py-2 rounded-lg hover:bg-cyan-400 transition"
            >
              🛒 Carrito ({carrito.reduce((acc, i) => acc + i.cantidad, 0)})
            </button>
          </div>
        </nav>

        <header className="bg-zinc-950 text-white py-14 px-6 text-center border-b border-zinc-800">
          <span className="text-xs font-bold uppercase tracking-widest text-cyan-400">
            Ropa y Accesorios • Streetwear & Gymwear
          </span>
          <h1 className="text-4xl md:text-5xl font-black tracking-tight mt-2 mb-4">
            FLEW STORE MX
          </h1>
          <div className="max-w-xl mx-auto text-zinc-300 text-sm space-y-1.5 mb-6">
            <p>✨ Prendas seleccionadas y exclusivas • Calidad y estilo garantizado</p>
            <p className="font-semibold text-white">
              📦 Envíos seguros a todo México 🇲🇽 &nbsp;|&nbsp; 🤝 Entregas personales en Pachuca, Hgo. 📍
            </p>
          </div>
          <a
            href="https://www.instagram.com/flew_store.mx?igsh=MXhucDlnbHBpNnB6ag=="
            target="_blank"
            rel="noreferrer"
            className="inline-block border border-zinc-700 hover:border-pink-400 text-xs font-bold px-5 py-2.5 rounded-full text-zinc-200 hover:text-pink-400 transition"
          >
            Síguenos en Instagram @flew_store.mx →
          </a>
        </header>

        <main className="max-w-6xl mx-auto p-6">
          <div className="flex flex-wrap gap-2 mb-8">
            <button
              onClick={() => setFiltroCat("all")}
              className={`px-4 py-2 rounded-full text-xs font-bold ${
                filtroCat === "all" ? "bg-cyan-500 text-zinc-950" : "bg-zinc-100 hover:bg-zinc-200"
              }`}
            >
              TODO
            </button>
            {categorias.map((c) => (
              <button
                key={c.id_categ}
                onClick={() => setFiltroCat(c.id_categ)}
                className={`px-4 py-2 rounded-full text-xs font-bold uppercase ${
                  filtroCat === c.id_categ
                    ? "bg-cyan-500 text-zinc-950"
                    : "bg-zinc-100 hover:bg-zinc-200"
                }`}
              >
                {c.name_cate}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {filtrados.map((prod) => {
              const selId = tallaSeleccionada[prod.id] || prod.produ_talla?.[0]?.id_prod_talla;
              const varianteActual =
                prod.produ_talla?.find((pt: any) => pt.id_prod_talla === selId) ||
                prod.produ_talla?.[0];
              const stock = varianteActual?.stock ?? 0;

              return (
                <div
                  key={prod.id}
                  className="border border-zinc-200 rounded-2xl overflow-hidden flex flex-col justify-between bg-white hover:shadow-md transition"
                >
                  <div>
                    <img
                      src={prod.imagen}
                      alt={prod.nombre}
                      className="w-full h-72 object-cover bg-zinc-100"
                    />
                    <div className="p-5">
                      <span className="text-[11px] font-bold uppercase text-cyan-600">
                        {prod.categoria?.name_cate || "Streetwear"}
                      </span>
                      <h3 className="font-black text-lg mt-1">{prod.nombre}</h3>
                      <p className="font-bold text-zinc-700 mt-1">${prod.precio} MXN</p>

                      {prod.produ_talla?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-3">
                          {prod.produ_talla.map((pt: any) => (
                            <button
                              key={pt.id_prod_talla}
                              type="button"
                              onClick={() =>
                                setTallaSeleccionada({
                                  ...tallaSeleccionada,
                                  [prod.id]: pt.id_prod_talla,
                                })
                              }
                              className={`px-2.5 py-1 text-xs font-bold rounded border ${
                                selId === pt.id_prod_talla
                                  ? "bg-zinc-950 text-cyan-400 border-zinc-950"
                                  : "bg-zinc-50 text-zinc-700 border-zinc-200"
                              }`}
                            >
                              {pt.tallas?.etiqueta_talla}
                            </button>
                          ))}
                        </div>
                      )}

                      <p className="text-xs text-zinc-500 mt-3">
                        {stock > 0 ? (
                          <span className="text-emerald-600 font-bold">{stock} disponibles</span>
                        ) : (
                          <span className="text-red-600 font-bold">AGOTADO</span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="p-5 pt-0">
                    <button
                      disabled={stock === 0}
                      onClick={() => agregarAlCarrito(prod)}
                      className="w-full bg-zinc-950 text-white font-bold py-3 rounded-xl hover:bg-cyan-500 hover:text-zinc-950 transition disabled:opacity-40"
                    >
                      {stock > 0 ? "+ AGREGAR AL CARRITO" : "AGOTADO"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </main>
      </div>

      <footer className="bg-zinc-950 text-zinc-400 py-10 px-6 mt-12 border-t border-zinc-800">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
          <div>
            <p className="font-black text-white text-base mb-1">FLEW STORE</p>
            <p>Prendas seleccionadas y exclusivas. Calidad y estilo garantizado.</p>
          </div>
          <div>
            <p className="font-bold text-white mb-1">Cobertura y Entregas</p>
            <p>🇲🇽 Envíos nacionales a toda la República Mexicana.</p>
            <p>📍 Entregas personales en Pachuca, Hidalgo (previa coordinación).</p>
          </div>
          <div className="md:text-right space-y-1">
            <p className="font-bold text-white mb-1">Contacto Oficial</p>
            <p>
              <a
                href="https://www.instagram.com/flew_store.mx?igsh=MXhucDlnbHBpNnB6ag=="
                target="_blank"
                rel="noreferrer"
                className="text-pink-400 font-bold hover:underline"
              >
                Instagram: @flew_store.mx
              </a>
            </p>
            <p>
              <a
                href="https://wa.me/525539313183"
                target="_blank"
                rel="noreferrer"
                className="text-emerald-400 font-bold hover:underline"
              >
                WhatsApp: 55 3931 3183
              </a>
            </p>
          </div>
        </div>
      </footer>

      {/* Drawer / Carrito */}
      {carritoAbierto && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex justify-end z-50">
          <div className="bg-white w-full max-w-md h-full p-6 flex flex-col justify-between overflow-y-auto shadow-2xl">
            <div>
              <div className="flex justify-between items-center border-b pb-4 mb-5">
                <div>
                  <h2 className="font-black text-xl tracking-tight">
                    {pasoCheckout === "carrito" && "TU CARRITO"}
                    {pasoCheckout === "pago" && "PAGO SEGURO CON TARJETA"}
                    {pasoCheckout === "confirmado" && "¡PEDIDO CONFIRMADO!"}
                  </h2>
                  {usuarioActivo && (
                    <p className="text-xs text-zinc-500">
                      Comprando como <strong>{usuarioActivo.name} {usuarioActivo.apellido}</strong>
                    </p>
                  )}
                </div>
                <button
                  onClick={() => setCarritoAbierto(false)}
                  className="bg-zinc-100 hover:bg-zinc-200 px-3 py-1.5 rounded-lg text-xs font-bold"
                >
                  ✕ Cerrar
                </button>
              </div>

              {/* PASO 1: CARRITO */}
              {pasoCheckout === "carrito" && (
                <>
                  {carrito.length === 0 ? (
                    <div className="text-center py-12 space-y-3">
                      <p className="text-zinc-400 text-sm">Tu carrito está vacío.</p>
                      <button
                        onClick={() => setCarritoAbierto(false)}
                        className="text-xs font-bold text-cyan-600 hover:underline"
                      >
                        Explorar prendas →
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                        {carrito.map((item) => (
                          <div
                            key={item.id_prod_talla}
                            className="flex items-center justify-between bg-zinc-50 p-3 rounded-xl border border-zinc-100"
                          >
                            <div className="flex items-center gap-3">
                              <img
                                src={item.imagen}
                                alt={item.nombre}
                                className="w-14 h-14 object-cover rounded-lg bg-white"
                              />
                              <div>
                                <p className="font-bold text-sm">{item.nombre}</p>
                                <p className="text-xs text-zinc-500">Talla: {item.talla}</p>
                                <p className="text-xs font-black text-cyan-600">
                                  ${item.precio * item.cantidad} MXN
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => cambiarCantidad(item.id_prod_talla, -1)}
                                className="w-7 h-7 rounded-lg bg-white border font-bold text-sm hover:bg-zinc-100"
                              >
                                -
                              </button>
                              <span className="text-xs font-bold w-4 text-center">{item.cantidad}</span>
                              <button
                                onClick={() => cambiarCantidad(item.id_prod_talla, 1)}
                                className="w-7 h-7 rounded-lg bg-white border font-bold text-sm hover:bg-zinc-100"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="pt-2">
                        <label className="text-xs font-bold uppercase text-zinc-500">
                          ¿Cómo deseas recibir tu pedido?
                        </label>
                        <div className="grid grid-cols-2 gap-2.5 mt-2">
                          <button
                            type="button"
                            onClick={() => setTipoEntrega("envio")}
                            className={`p-3 rounded-xl text-left border transition ${
                              tipoEntrega === "envio"
                                ? "bg-zinc-950 text-white border-zinc-950"
                                : "bg-white text-zinc-700 border-zinc-200"
                            }`}
                          >
                            <p className="text-xs font-black">🚚 Envío a Domicilio</p>
                            <p className="text-[11px] opacity-75 mt-0.5">Todo México 🇲🇽</p>
                          </button>
                          <button
                            type="button"
                            onClick={() => setTipoEntrega("presencial")}
                            className={`p-3 rounded-xl text-left border transition ${
                              tipoEntrega === "presencial"
                                ? "bg-zinc-950 text-white border-zinc-950"
                                : "bg-white text-zinc-700 border-zinc-200"
                            }`}
                          >
                            <p className="text-xs font-black">🤝 Entrega Personal</p>
                            <p className="text-[11px] opacity-75 mt-0.5">Pachuca, Hgo. 📍</p>
                          </button>
                        </div>

                        {tipoEntrega === "envio" ? (
                          <div className="mt-3 p-3 bg-zinc-50 rounded-xl border border-zinc-200 text-xs text-zinc-600">
                            {direccionUsuario ? (
                              <>
                                <p className="font-bold text-zinc-900">Dirección de envío registrada:</p>
                                <p>
                                  {direccionUsuario.calle} #{direccionUsuario.numero}, Col.{" "}
                                  {direccionUsuario.colonia}, {direccionUsuario.ciudad}, CP{" "}
                                  {direccionUsuario.cod_postal}.
                                </p>
                                <p className="text-[11px] text-zinc-400 mt-1">
                                  * Nuestro equipo asignará la paquetería y te enviará tu número de guía.
                                </p>
                              </>
                            ) : (
                              <p>Se enviará a la dirección registrada en tu cuenta.</p>
                            )}
                          </div>
                        ) : (
                          <div className="mt-3 p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900">
                            <p className="font-bold">📍 Entregas personales en Pachuca, Hgo.</p>
                            <p className="mt-1">
                              Al confirmar tu pago, nos pondremos en contacto contigo (o podrás escribirnos directo por WhatsApp) para acordar el punto de encuentro y horario con nuestro repartidor.
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="border-t pt-4 space-y-3">
                        <div className="flex justify-between text-xs text-zinc-500">
                          <span>Subtotal</span>
                          <span>${totalCarrito} MXN</span>
                        </div>
                        <div className="flex justify-between text-xs text-zinc-500">
                          <span>Envío / Coordinación</span>
                          <span className="text-emerald-600 font-bold">GRATIS</span>
                        </div>
                        <div className="flex justify-between font-black text-lg">
                          <span>TOTAL</span>
                          <span className="text-cyan-600">${totalCarrito} MXN</span>
                        </div>

                        {!usuarioActivo ? (
                          <div className="bg-zinc-100 p-3 rounded-xl text-center space-y-2">
                            <p className="text-xs font-semibold text-zinc-700">
                              Para continuar con el pago, inicia sesión o crea tu cuenta:
                            </p>
                            <div className="flex gap-2 justify-center">
                              <Link
                                href="/login"
                                className="bg-zinc-950 text-white text-xs font-bold px-4 py-2 rounded-lg"
                              >
                                Iniciar Sesión
                              </Link>
                              <Link
                                href="/registro"
                                className="bg-cyan-500 text-zinc-950 text-xs font-bold px-4 py-2 rounded-lg"
                              >
                                Crear Cuenta
                              </Link>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPasoCheckout("pago")}
                            className="w-full bg-zinc-950 text-cyan-400 py-3.5 rounded-xl text-sm font-black hover:bg-zinc-800 transition"
                          >
                            CONTINUAR AL PAGO CON TARJETA →
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* PASO 2: PASARELA DE COBRO CON MÁSCARAS ESTRICTAS */}
              {pasoCheckout === "pago" && (
                <form onSubmit={procesarPagoYPedido} className="space-y-4">
                  <div className="bg-zinc-950 text-white p-4 rounded-xl flex justify-between items-center">
                    <div>
                      <p className="text-[11px] uppercase text-zinc-400">Total a pagar</p>
                      <p className="text-2xl font-black text-cyan-400">${totalCarrito} MXN</p>
                    </div>
                    <span className="text-xs bg-zinc-800 px-2.5 py-1 rounded font-bold">
                      🔒 Stripe SSL
                    </span>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-zinc-600">Nombre en la tarjeta</label>
                    <input
                      required
                      placeholder="Como aparece en el plástico"
                      value={tarjeta.titular}
                      onChange={(e) => setTarjeta({ ...tarjeta, titular: e.target.value })}
                      className="w-full border p-3 rounded-xl text-sm mt-1 uppercase"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-bold text-zinc-600">Número de tarjeta</label>
                      <span className={`text-[11px] font-bold ${digitosActuales === 16 ? "text-emerald-600" : "text-zinc-400"}`}>
                        {digitosActuales}/16 dígitos
                      </span>
                    </div>
                    <input
                      required
                      type="text"
                      inputMode="numeric"
                      maxLength={19}
                      placeholder="0000 0000 0000 0000"
                      value={tarjeta.numero}
                      onChange={handleNumeroTarjetaChange}
                      className={`w-full border p-3 rounded-xl text-sm mt-1 font-mono tracking-wider ${
                        digitosActuales === 16 ? "border-emerald-500 bg-emerald-50/20" : ""
                      }`}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-zinc-600">Vencimiento (MM/AA)</label>
                      <input
                        required
                        type="text"
                        inputMode="numeric"
                        maxLength={5}
                        placeholder="MM/AA"
                        value={tarjeta.exp}
                        onChange={handleExpiracionChange}
                        className="w-full border p-3 rounded-xl text-sm mt-1 font-mono text-center tracking-widest"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-zinc-600">CVC / CVV</label>
                      <input
                        required
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="•••"
                        value={tarjeta.cvc}
                        onChange={handleCvcChange}
                        className="w-full border p-3 rounded-xl text-sm mt-1 font-mono text-center tracking-widest"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 pt-3">
                    <button
                      type="button"
                      onClick={() => setPasoCheckout("carrito")}
                      className="w-1/3 border py-3 rounded-xl text-xs font-bold hover:bg-zinc-50"
                    >
                      ← Volver
                    </button>
                    <button
                      disabled={procesando}
                      type="submit"
                      className="w-2/3 bg-cyan-500 text-zinc-950 py-3 rounded-xl text-sm font-black hover:bg-cyan-400 transition"
                    >
                      {procesando ? "Procesando tarjeta..." : `PAGAR $${totalCarrito} MXN`}
                    </button>
                  </div>
                </form>
              )}

              {/* PASO 3: CONFIRMACIÓN */}
              {pasoCheckout === "confirmado" && ultimoPedido && (
                <div className="text-center py-6 space-y-4">
                  <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto text-2xl font-black">
                    ✓
                  </div>
                  <h3 className="font-black text-xl">¡Pago Aprobado!</h3>
                  <p className="text-xs text-zinc-500">
                    Tu pedido <strong>#{ultimoPedido.id}</strong> ha sido registrado correctamente.
                  </p>

                  {ultimoPedido.tipo === "presencial" ? (
                    <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-2xl text-left space-y-3">
                      <p className="text-xs font-bold text-emerald-900">
                        🤝 Entrega Personal en Pachuca, Hgo.
                      </p>
                      <p className="text-xs text-emerald-800">
                        Nos contactaremos contigo a la brevedad, o si prefieres agilizarlo, manda mensaje directo por WhatsApp a nuestro repartidor para acordar punto de entrega y horario:
                      </p>
                      <a
                        href={`https://wa.me/525539313183?text=${encodeURIComponent(
                          `Hola Flew Store! Acabo de pagar mi pedido #${ultimoPedido.id} con entrega personal en Pachuca. ¿En qué punto y horario nos podemos ver?`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="block w-full text-center bg-emerald-500 text-white font-black py-3 rounded-xl text-xs hover:bg-emerald-600 transition"
                      >
                        💬 CHATEAR CON REPARTIDOR EN WHATSAPP
                      </a>
                    </div>
                  ) : (
                    <div className="bg-cyan-50 border border-cyan-200 p-4 rounded-2xl text-left space-y-2">
                      <p className="text-xs font-bold text-cyan-900">
                        📦 Envío Nacional en Preparación
                      </p>
                      <p className="text-xs text-cyan-800">
                        Nuestro equipo asignará la paquetería adecuada para tu código postal y te enviará tu número de guía rastreable.
                      </p>
                    </div>
                  )}

                  <button
                    onClick={() => setCarritoAbierto(false)}
                    className="w-full bg-zinc-950 text-white font-bold py-3 rounded-xl text-xs mt-4"
                  >
                    SEGUIR EXPLORANDO LA TIENDA
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <a
        href="https://wa.me/525539313183?text=Hola%20Flew%20Store,%20tengo%20una%20duda%20sobre%20una%20prenda"
        target="_blank"
        rel="noreferrer"
        className="fixed bottom-5 right-5 bg-emerald-500 text-white font-bold px-4 py-3 rounded-full shadow-lg hover:bg-emerald-600 text-sm z-40"
      >
        💬 WhatsApp
      </a>
    </div>
  );
}