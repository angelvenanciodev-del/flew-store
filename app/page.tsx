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
  const [busqueda, setBusqueda] = useState("");
  const [usuarioActivo, setUsuarioActivo] = useState<any>(null);

  // Drawers y Modales de Navegación
  const [menuLateralAbierto, setMenuLateralAbierto] = useState(false);
  const [carritoAbierto, setCarritoAbierto] = useState(false);
  const [tabDrawerDerecho, setTabDrawerDerecho] = useState<"cesta" | "favoritos">("cesta");
  const [fotoModal, setFotoModal] = useState<any>(null);

  // Carrito, Favoritos y Checkout
  const [carrito, setCarrito] = useState<any[]>([]);
  const [favoritos, setFavoritos] = useState<number[]>([]);
  const [pasoCheckout, setPasoCheckout] = useState<"carrito" | "pago" | "confirmado">("carrito");
  const [tallaSeleccionada, setTallaSeleccionada] = useState<{ [prodId: number]: number }>({});

  const [tipoEntrega, setTipoEntrega] = useState<"envio" | "presencial">("envio");
  const [notasPedido, setNotasPedido] = useState("");
  const [tarjeta, setTarjeta] = useState({ numero: "", exp: "", cvc: "", titular: "" });
  const [procesando, setProcesando] = useState(false);
  const [ultimoPedido, setUltimoPedido] = useState<{ id: number; tipo: "envio" | "presencial" } | null>(null);

  // Mis Pedidos (Rastreo del Cliente)
  const [misPedidosAbierto, setMisPedidosAbierto] = useState(false);
  const [misPedidos, setMisPedidos] = useState<any[]>([]);
  const [cargandoPedidos, setCargandoPedidos] = useState(false);

  const cargarTienda = async () => {
    let userParsed = null;
    try {
      const guardado = typeof window !== "undefined" ? localStorage.getItem("flew_user") : null;
      userParsed = guardado ? JSON.parse(guardado) : null;
      if (userParsed) setUsuarioActivo(userParsed);

      const favsGuardados = typeof window !== "undefined" ? localStorage.getItem("flew_favs") : null;
      if (favsGuardados) setFavoritos(JSON.parse(favsGuardados));
      const carritoGuardado =
        typeof window !== "undefined" ? localStorage.getItem("flew_carrito") : null;
      if (carritoGuardado) {
        const parsedCart = JSON.parse(carritoGuardado);
        if (Array.isArray(parsedCart)) {
          setCarrito(
            parsedCart.map((item: any) => ({
              ...item,
              id_producto: item.id_producto || item.id,
            }))
          );
        }
      }

      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        if (params.get("checkout") === "1") {
          setTabDrawerDerecho("cesta");
          setPasoCheckout("pago");
          setCarritoAbierto(true);
        } else if (params.get("bolsa") === "1") {
          setTabDrawerDerecho("cesta");
          setPasoCheckout("carrito");
          setCarritoAbierto(true);
        }
      }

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
        .select("*, codigo_postal(ciudad, estado)")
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
    setMenuLateralAbierto(false);
  };

  const toggleFavorito = (prodId: number) => {
    setFavoritos((prev) => {
      const actualizados = prev.includes(prodId)
        ? prev.filter((id) => id !== prodId)
        : [...prev, prodId];
      try {
        localStorage.setItem("flew_favs", JSON.stringify(actualizados));
      } catch {}
      return actualizados;
    });
  };

  const abrirMisPedidos = async () => {
    if (!usuarioActivo?.id_user) return;
    setMenuLateralAbierto(false);
    setMisPedidosAbierto(true);
    setCargandoPedidos(true);

    const { data, error } = await supabase
      .from("pedido")
      .select(`
        *,
        envios (paqueteria, numero_guia, estado_envio),
        entrega_presencial (p_encuentro, fecha_entrega, estado_entrega, notas)
      `)
      .eq("id_usu", usuarioActivo.id_user)
      .order("id_pedido", { ascending: false });

    if (!error && data) {
      setMisPedidos(data);
    }
    setCargandoPedidos(false);
  };

  // Máscaras estrictas de tarjeta
  const handleNumeroTarjetaChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const soloNumeros = e.target.value.replace(/\D/g, "").slice(0, 16);
    const conEspacios = soloNumeros.replace(/(\d{4})(?=\d)/g, "$1 ");
    setTarjeta((prev) => ({ ...prev, numero: conEspacios }));
  };

  const handleExpiracionChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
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
    setTabDrawerDerecho("cesta");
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

  const eliminarDelCarrito = (id_prod_talla: number) => {
    setCarrito(carrito.filter((item) => item.id_prod_talla !== id_prod_talla));
  };

  const totalCarrito = carrito.reduce((acc, item) => acc + item.precio * item.cantidad, 0);
  const totalPiezas = carrito.reduce((acc, i) => acc + i.cantidad, 0);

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
    const folioMP = `mp_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
    const { error: pagoErr } = await supabase.from("pagos").insert([
      {
        id_pedido: pedidoData.id_pedido,
        metodo_pag: `tarjeta_****${ultimos4}`,
        monto: totalCarrito,
        moneda: "MXN",
        estado_pag: "completado",
        fecha_pag: new Date().toISOString(),
        refe_stripe: folioMP,
      },
    ]);
    if (pagoErr) {
      alert("Advertencia al registrar pago: " + pagoErr.message);
    }

    // 4. Registrar logística en 3FN
    if (tipoEntrega === "envio") {
      const idDirecValido = direccionUsuario?.id_direc;
      if (!idDirecValido) {
        alert("No tienes una dirección registrada. Por favor regístrate con tu domicilio real.");
        setProcesando(false);
        window.location.href = "/registro";
        return;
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
      if (envErr) alert("Error creando envío pendiente: " + envErr.message);
    } else {
      const notaFinal = notasPedido.trim()
        ? `Cliente: ${notasPedido.trim()}`
        : "Pendiente de acordar hora y punto exacto con el cliente";

      const { error: presErr } = await supabase.from("entrega_presencial").insert([
        {
          id_pedido: pedidoData.id_pedido,
          id_empleadoentrega: empleadoId,
          p_encuentro: "Pachuca, Hgo. (Por coordinar vía WhatsApp)",
          fecha_entrega: new Date().toISOString(),
          estado_entrega: "programada",
          notas: notaFinal,
        },
      ]);
      if (presErr) alert("Error creando entrega presencial: " + presErr.message);
    }

    setProcesando(false);
    setUltimoPedido({ id: pedidoData.id_pedido, tipo: tipoEntrega });
    setCarrito([]);
    setNotasPedido("");
    setTarjeta({ numero: "", exp: "", cvc: "", titular: "" });
    setPasoCheckout("confirmado");
    cargarTienda();
  };

  const pagarConMercadoPago = async () => {
    if (!usuarioActivo) return alert("Inicia sesión para continuar.");
    if (carrito.length === 0) return;
    setProcesando(true);

    const empleadoId = empleados[0]?.id_user || usuarioActivo.id_user;

    const { data: pedidoData, error: pedErr } = await supabase
      .from("pedido")
      .insert([
        {
          id_usu: usuarioActivo.id_user,
          tipo_entrega: tipoEntrega,
          total: totalCarrito,
          estado_pedido: "pendiente_pago",
        },
      ])
      .select("id_pedido")
      .single();

    if (pedErr || !pedidoData) {
      setProcesando(false);
      return alert("Error al crear pedido: " + pedErr?.message);
    }

    for (const item of carrito) {
      await supabase.from("detalle_pedido").insert([
        {
          id_pedido: pedidoData.id_pedido,
          id_prod_talla: item.id_prod_talla,
          cantidad: item.cantidad,
        },
      ]);
      await supabase
        .from("produ_talla")
        .update({ stock: Math.max(0, item.stockMax - item.cantidad) })
        .eq("id_prod_talla", item.id_prod_talla);
    }

    await supabase.from("pagos").insert([
      {
        id_pedido: pedidoData.id_pedido,
        metodo_pag: "mercado_pago",
        monto: totalCarrito,
        moneda: "MXN",
        estado_pag: "pendiente",
        fecha_pag: new Date().toISOString(),
      },
    ]);

    if (tipoEntrega === "envio" && direccionUsuario?.id_direc) {
      await supabase.from("envios").insert([
        {
          id_pedido: pedidoData.id_pedido,
          id_direc: direccionUsuario.id_direc,
          id_empleado: empleadoId,
          paqueteria: "Por asignar",
          numero_guia: "Pendiente",
          estado_envio: "preparando",
        },
      ]);
    } else if (tipoEntrega === "presencial") {
      await supabase.from("entrega_presencial").insert([
        {
          id_pedido: pedidoData.id_pedido,
          id_empleadoentrega: empleadoId,
          p_encuentro: "Pachuca, Hgo. (Por coordinar vía WhatsApp)",
          fecha_entrega: new Date().toISOString(),
          estado_entrega: "programada",
          notas: notasPedido.trim()
            ? `Cliente: ${notasPedido.trim()}`
            : "Pendiente de acordar hora y punto exacto con el cliente",
        },
      ]);
    }

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: carrito,
          emailCliente: usuarioActivo.email,
          idPedido: pedidoData.id_pedido,
        }),
      });
      const data = await res.json();
      setProcesando(false);

      if (data.url) {
        window.location.href = data.url;
      } else {
        alert(data.error || "No se pudo conectar con Mercado Pago. Intenta de nuevo más tarde.");
      }
    } catch {
      setProcesando(false);
      alert("Error de red al conectar con Mercado Pago.");
    }
  };
  const filtrados = productos.filter((p) => {
    const coincideCat = filtroCat === "all" || p.id_cate === filtroCat;
    const coincideTexto =
      !busqueda.trim() ||
      p.nombre?.toLowerCase().includes(busqueda.toLowerCase()) ||
      p.categoria?.name_cate?.toLowerCase().includes(busqueda.toLowerCase());
    return coincideCat && coincideTexto;
  });

  const productosFavoritos = productos.filter((p) => favoritos.includes(p.id));
  const digitosActuales = tarjeta.numero.replace(/\D/g, "").length;

  return (
    <div className="min-h-screen bg-white text-zinc-950 flex flex-col justify-between pb-16 md:pb-0 selection:bg-zinc-950 selection:text-white">
      <div>
        {/* BARRA SUPERIOR DE ANUNCIOS (Estilo Gymshark / Dandy Hats) */}
        <div className="bg-zinc-950 text-white text-[11px] font-semibold tracking-wider uppercase py-2 px-4 text-center">
          ENVÍOS A TODO MÉXICO 🇲🇽 &nbsp;•&nbsp; ENTREGAS PERSONALES EN PACHUCA, HGO. 📍
        </div>

        {/* ENCABEZADO LIMPIO DE 3 COLUMNAS + BUSCADOR */}
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-zinc-200/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 grid grid-cols-3 items-center">
            {/* Izquierda: Menú Hamburguesa */}
            <div className="flex items-center gap-4">
              <button
                onClick={() => setMenuLateralAbierto(true)}
                aria-label="Abrir menú"
                className="p-2 -ml-2 rounded-full hover:bg-zinc-100 transition flex items-center gap-2 text-zinc-900"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25H12" />
                </svg>
                <span className="hidden sm:inline text-xs font-bold uppercase tracking-wider">Menú</span>
              </button>
            </div>

            {/* Centro: Marca Minimalista */}
            <div className="text-center">
              <button
                onClick={() => {
                  setFiltroCat("all");
                  setBusqueda("");
                }}
                className="text-xl sm:text-2xl font-black tracking-[0.18em] uppercase text-zinc-950 hover:opacity-80 transition"
              >
                FLEW STORE
              </button>
            </div>

            {/* Derecha: Cuenta, Mis Pedidos, Favoritos y Bolsa */}
            <div className="flex items-center justify-end gap-2 sm:gap-4">
              {usuarioActivo ? (
                <button
                  onClick={abrirMisPedidos}
                  className="hidden md:inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-700 hover:text-zinc-950 px-2.5 py-1.5 rounded-full hover:bg-zinc-100 transition"
                >
                  Mis Pedidos
                </button>
              ) : (
                <Link
                  href="/login"
                  className="hidden md:inline-flex text-xs font-bold uppercase tracking-wider text-zinc-700 hover:text-zinc-950 px-2.5 py-1.5 rounded-full hover:bg-zinc-100 transition"
                >
                  Entrar
                </Link>
              )}

              {/* Botón Favoritos */}
              <button
                onClick={() => {
                  setTabDrawerDerecho("favoritos");
                  setCarritoAbierto(true);
                }}
                aria-label="Lista de deseos"
                className="relative p-2 rounded-full hover:bg-zinc-100 transition text-zinc-900"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z"
                  />
                </svg>
                {favoritos.length > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-zinc-950" />
                )}
              </button>

              {/* Botón Carrito */}
              <button
                onClick={() => {
                  setTabDrawerDerecho("cesta");
                  setPasoCheckout("carrito");
                  setCarritoAbierto(true);
                }}
                aria-label="Abrir cesta"
                className="relative p-2 rounded-full hover:bg-zinc-100 transition text-zinc-900 flex items-center gap-1.5"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15.75 10.5V6a3.75 3.75 0 1 0-7.5 0v4.5m11.356-1.993 1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 0 1-1.12-1.243l1.264-12A1.125 1.125 0 0 1 5.513 7.5h12.974c.576 0 1.059.435 1.119 1.007ZM8.625 10.5a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm7.5 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z"
                  />
                </svg>
                <span className="text-xs font-black bg-zinc-950 text-white w-5 h-5 rounded-full flex items-center justify-center">
                  {totalPiezas}
                </span>
              </button>
            </div>
          </div>

          {/* Barra de búsqueda rápida con bordes redondeados */}
          <div className="max-w-7xl mx-auto px-4 sm:px-8 pb-3">
            <div className="relative max-w-xl mx-auto">
              <svg
                className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
              </svg>
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar gorras, hoodies, playeras, accesorios..."
                className="w-full bg-zinc-100/90 hover:bg-zinc-100 focus:bg-white border border-transparent focus:border-zinc-300 rounded-full pl-10 pr-9 py-2 text-xs sm:text-sm outline-none transition"
              />
              {busqueda && (
                <button
                  onClick={() => setBusqueda("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-400 hover:text-zinc-900 font-bold"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        </header>

        {/* HERO EDITORIAL MINIMALISTA */}
        <section className="bg-zinc-950 text-white">
          <div className="max-w-7xl mx-auto px-6 sm:px-10 py-12 sm:py-16 flex flex-col md:flex-row items-start md:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 bg-white/10 px-3 py-1 rounded-full text-[11px] font-bold tracking-widest uppercase">
                <span>NEW DROP 2026</span>
                <span className="text-zinc-400">•</span>
                <span className="text-zinc-300">STREETWEAR & GYMWEAR</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-black tracking-tight uppercase leading-none">
                DISEÑADO PARA DESTACAR.
              </h1>
              <p className="text-zinc-400 text-xs sm:text-sm max-w-lg leading-relaxed">
                Piezas seleccionadas de edición limitada. Compra en línea con envío nacional asegurado o coordina tu entrega personal en Pachuca.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {usuarioActivo?.id_rol === 1 && (
                <Link
                  href="/admin"
                  className="bg-amber-400 text-zinc-950 text-xs font-black uppercase tracking-wider px-5 py-3 rounded-full hover:bg-amber-300 transition"
                >
                  Panel Dueño
                </Link>
              )}
              {usuarioActivo?.id_rol === 2 && (
                <Link
                  href="/empleado"
                  className="bg-white text-zinc-950 text-xs font-black uppercase tracking-wider px-5 py-3 rounded-full hover:bg-zinc-200 transition"
                >
                  Panel Empleado
                </Link>
              )}
              <a
                href="https://www.instagram.com/flew_store_/"
                target="_blank"
                rel="noreferrer"
                className="border border-zinc-700 hover:border-white text-white text-xs font-bold uppercase tracking-wider px-5 py-3 rounded-full transition"
              >
                @flew_store_
              </a>
            </div>
          </div>
        </section>

        {/* CONTENEDOR PRINCIPAL DEL CATÁLOGO CON MÁRGENES AMPLIOS */}
        <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-12">
          {/* Píldoras de Categorías Minimalistas */}
          <div className="flex items-center justify-between gap-4 mb-8 overflow-x-auto pb-2 no-scrollbar">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setFiltroCat("all")}
                className={`px-5 py-2 rounded-full text-xs font-bold uppercase tracking-wider whitespace-nowrap transition ${
                  filtroCat === "all"
                    ? "bg-zinc-950 text-white"
                    : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-950"
                }`}
              >
                Todo ({productos.length})
              </button>
              {categorias.map((c, idx) => (
                <button
                  key={c.id_categ}
                  onClick={() => setFiltroCat(c.id_categ)}
                  className={`px-5 py-2 rounded-full text-xs font-bold uppercase tracking-wider whitespace-nowrap transition flex items-center gap-1.5 ${
                    filtroCat === c.id_categ
                      ? "bg-zinc-950 text-white"
                      : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-950"
                  }`}
                >
                  <span>{c.name_cate}</span>
                  {idx === 0 && (
                    <span className="text-[9px] bg-emerald-500 text-white px-1.5 py-0.5 rounded-full font-black">
                      NUEVO
                    </span>
                  )}
                </button>
              ))}
            </div>
            <span className="hidden sm:inline text-xs text-zinc-400 font-medium whitespace-nowrap">
              {filtrados.length} artículos
            </span>
          </div>

          {/* GRID DE PRODUCTOS: 2 columnas en móvil, 4 en escritorio */}
          {filtrados.length === 0 ? (
            <div className="text-center py-20 space-y-3">
              <p className="text-sm font-semibold text-zinc-500">No encontramos prendas con ese filtro.</p>
              <button
                onClick={() => {
                  setFiltroCat("all");
                  setBusqueda("");
                }}
                className="text-xs font-bold underline text-zinc-950"
              >
                Ver toda la colección
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-10">
              {filtrados.map((prod, index) => {
                const selId = tallaSeleccionada[prod.id] || prod.produ_talla?.[0]?.id_prod_talla;
                const varianteActual =
                  prod.produ_talla?.find((pt: any) => pt.id_prod_talla === selId) ||
                  prod.produ_talla?.[0];
                const stock = varianteActual?.stock ?? 0;
                const esFavorito = favoritos.includes(prod.id);

                return (
                  <article key={prod.id} className="group flex flex-col">
                    {/* Contenedor de Imagen 4:5 estilo Gymshark / Dandy Hats */}
                    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl bg-zinc-100">
                      <Link href={`/producto/${prod.id}`} className="block w-full h-full">
                        <img
                          src={prod.imagen}
                          alt={prod.nombre}
                          className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
                        />
                      </Link>

                      {/* Etiqueta superior izquierda (NUEVO / AGOTADO) */}
                      <div className="absolute top-3 left-3 flex flex-col gap-1 pointer-events-none">
                        {stock === 0 ? (
                          <span className="bg-zinc-950/90 text-white text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full">
                            Agotado
                          </span>
                        ) : index < 2 ? (
                          <span className="bg-white/95 text-zinc-950 text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full shadow-xs">
                            Nuevo
                          </span>
                        ) : null}
                      </div>

                      {/* Botón Favorito superior derecha */}
                      <button
                        type="button"
                        onClick={() => toggleFavorito(prod.id)}
                        aria-label="Guardar en favoritos"
                        className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 hover:bg-white flex items-center justify-center shadow-xs transition"
                      >
                        <svg
                          className={`w-4 h-4 transition ${
                            esFavorito ? "fill-red-500 text-red-500" : "text-zinc-800"
                          }`}
                          fill={esFavorito ? "currentColor" : "none"}
                          stroke="currentColor"
                          strokeWidth={2}
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z"
                          />
                        </svg>
                      </button>

                      {/* Botón flotante de bolsa rápida en esquina inferior derecha */}
                      <button
                        type="button"
                        disabled={stock === 0}
                        onClick={() => agregarAlCarrito(prod)}
                        aria-label="Agregar rápido a la cesta"
                        title={stock > 0 ? "Agregar rápido" : "Agotado"}
                        className="absolute bottom-3 right-3 w-10 h-10 rounded-full bg-zinc-950 text-white hover:bg-zinc-800 disabled:opacity-30 flex items-center justify-center shadow-md transition transform active:scale-95"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M15.75 10.5V6a3.75 3.75 0 1 0-7.5 0v4.5m11.356-1.993 1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 0 1-1.12-1.243l1.264-12A1.125 1.125 0 0 1 5.513 7.5h12.974c.576 0 1.059.435 1.119 1.007Z"
                          />
                        </svg>
                      </button>
                    </div>

                    {/* Información minimalista debajo de la foto */}
                    <div className="pt-3 flex flex-col justify-between flex-1 space-y-1.5">
                      <div>
                        <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                          {prod.categoria?.name_cate || "Flew Edition"}
                        </p>
                        <Link
                          href={`/producto/${prod.id}`}
                          className="block font-bold text-sm text-zinc-950 leading-snug hover:underline"
                        >
                          {prod.nombre}
                        </Link>
                        <p className="font-black text-sm text-zinc-900 mt-0.5">
                          ${Number(prod.precio).toLocaleString("es-MX")} MXN
                        </p>
                      </div>

                      {/* Selector compacto de tallas */}
                      {prod.produ_talla?.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1 pt-1">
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
                              className={`px-2 py-0.5 text-[11px] font-bold rounded-md transition ${
                                selId === pt.id_prod_talla
                                  ? "bg-zinc-950 text-white"
                                  : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                              }`}
                            >
                              {pt.tallas?.etiqueta_talla}
                            </button>
                          ))}
                          <span className="text-[10px] text-zinc-400 ml-1">
                            {stock > 0 ? `${stock} disp.` : "Sin stock"}
                          </span>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {/* FOOTER MINIMALISTA */}
      <footer className="bg-zinc-950 text-zinc-400 py-14 px-6 sm:px-10 mt-12">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 text-xs">
          <div className="space-y-2">
            <p className="font-black text-white text-base tracking-[0.18em] uppercase">FLEW STORE</p>
            <p className="text-zinc-400 leading-relaxed max-w-xs">
              Ropa urbana, gorras y accesorios seleccionados. Calidad garantizada en cada entrega.
            </p>
          </div>
          <div className="space-y-2">
            <p className="font-bold text-white uppercase tracking-wider">Entregas y Cobertura</p>
            <p>🇲🇽 Envíos nacionales con número de guía rastreable.</p>
            <p>📍 Entregas personales en Pachuca de Soto, Hidalgo.</p>
          </div>
          <div className="md:text-right space-y-2">
            <p className="font-bold text-white uppercase tracking-wider">Atención Directa</p>
            <p>
              <a
                href="https://www.instagram.com/flew_store.mx?igsh=MXhucDlnbHBpNnB6ag=="
                target="_blank"
                rel="noreferrer"
                className="text-white font-semibold hover:underline"
              >
                Instagram: @flew_store.mx
              </a>
            </p>
            <p>
              <a
                href="https://wa.me/525539313183"
                target="_blank"
                rel="noreferrer"
                className="text-emerald-400 font-semibold hover:underline"
              >
                WhatsApp: 55 3931 3183
              </a>
            </p>
          </div>
        </div>
      </footer>

      {/* BARRA DE NAVEGACIÓN INFERIOR FIJA (SOLO EN MÓVIL) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-zinc-200 px-4 py-2 flex justify-around items-center text-[10px] font-bold uppercase tracking-wider">
        <button
          onClick={() => {
            setFiltroCat("all");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="flex flex-col items-center gap-1 text-zinc-950"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="m2.25 12 8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75" />
          </svg>
          <span>Tienda</span>
        </button>

        <button
          onClick={() => {
            setTabDrawerDerecho("favoritos");
            setCarritoAbierto(true);
          }}
          className="relative flex flex-col items-center gap-1 text-zinc-600 hover:text-zinc-950"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z" />
          </svg>
          <span>Deseos</span>
          {favoritos.length > 0 && (
            <span className="absolute -top-0.5 right-1 w-4 h-4 rounded-full bg-zinc-950 text-white text-[9px] flex items-center justify-center">
              {favoritos.length}
            </span>
          )}
        </button>

        <button
          onClick={() => {
            setTabDrawerDerecho("cesta");
            setPasoCheckout("carrito");
            setCarritoAbierto(true);
          }}
          className="relative flex flex-col items-center gap-1 text-zinc-600 hover:text-zinc-950"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 1 0-7.5 0v4.5m11.356-1.993 1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 0 1-1.12-1.243l1.264-12A1.125 1.125 0 0 1 5.513 7.5h12.974c.576 0 1.059.435 1.119 1.007Z" />
          </svg>
          <span>Cesta</span>
          {totalPiezas > 0 && (
            <span className="absolute -top-0.5 right-0.5 w-4 h-4 rounded-full bg-zinc-950 text-white text-[9px] flex items-center justify-center">
              {totalPiezas}
            </span>
          )}
        </button>

        <button
          onClick={() => {
            if (usuarioActivo) {
              abrirMisPedidos();
            } else {
              setMenuLateralAbierto(true);
            }
          }}
          className="flex flex-col items-center gap-1 text-zinc-600 hover:text-zinc-950"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
          </svg>
          <span>{usuarioActivo ? "Pedidos" : "Cuenta"}</span>
        </button>
      </nav>

      {/* BOTÓN FLOTANTE CIRCULAR DE WHATSAPP */}
      <a
        href="https://wa.me/525539313183?text=Hola%20Flew%20Store,%20tengo%20una%20duda%20sobre%20una%20prenda"
        target="_blank"
        rel="noreferrer"
        aria-label="Contactar por WhatsApp"
        className="fixed bottom-20 md:bottom-6 right-5 z-40 w-12 h-12 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white shadow-lg flex items-center justify-center transition transform hover:scale-105"
      >
        <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24">
          <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.298.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.201.662.591 1.221.774 1.394.86s.274.072.376-.043c.101-.116.433-.506.549-.68.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.045.072.045.419-.1.824z" />
        </svg>
      </a>

      {/* DRAWER IZQUIERDO: MENÚ DE CATEGORÍAS Y CUENTA */}
      {menuLateralAbierto && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex justify-start">
          <div className="bg-white w-full max-w-xs h-full p-6 flex flex-col justify-between overflow-y-auto shadow-2xl">
            <div className="space-y-6">
              <div className="flex justify-between items-center border-b border-zinc-100 pb-4">
                <span className="font-black text-base tracking-[0.18em] uppercase">FLEW STORE</span>
                <button
                  onClick={() => setMenuLateralAbierto(false)}
                  className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center text-xs font-bold"
                >
                  ✕
                </button>
              </div>

              {/* Categorías con badges destacados */}
              <div className="space-y-1.5">
                <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-2">
                  Colecciones
                </p>
                <button
                  onClick={() => {
                    setFiltroCat("all");
                    setMenuLateralAbierto(false);
                  }}
                  className="w-full flex items-center justify-between py-2.5 px-3 rounded-xl hover:bg-zinc-100 text-left text-sm font-bold"
                >
                  <span>Todo el Catálogo</span>
                  <span className="text-[10px] bg-zinc-950 text-white px-2 py-0.5 rounded-full font-black">
                    HOT
                  </span>
                </button>
                {categorias.map((c, idx) => (
                  <button
                    key={c.id_categ}
                    onClick={() => {
                      setFiltroCat(c.id_categ);
                      setMenuLateralAbierto(false);
                    }}
                    className="w-full flex items-center justify-between py-2.5 px-3 rounded-xl hover:bg-zinc-100 text-left text-sm font-semibold capitalize"
                  >
                    <span>{c.name_cate}</span>
                    {idx === 0 && (
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-black">
                        NUEVO
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {/* Sección de Cuenta y Paneles */}
              <div className="border-t border-zinc-100 pt-5 space-y-2">
                <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-2">
                  Mi Cuenta
                </p>
                {usuarioActivo ? (
                  <>
                    <div className="bg-zinc-50 p-3.5 rounded-2xl mb-2">
                      <p className="text-xs text-zinc-500">Conectado como</p>
                      <p className="font-black text-sm text-zinc-950">
                        {usuarioActivo.name} {usuarioActivo.apellido}
                      </p>
                    </div>
                    <button
                      onClick={abrirMisPedidos}
                      className="w-full text-left py-2.5 px-3 rounded-xl hover:bg-zinc-100 text-sm font-bold flex items-center justify-between"
                    >
                      <span>📦 Mis Pedidos y Rastreo</span>
                      <span>→</span>
                    </button>
                    {usuarioActivo.id_rol === 1 && (
                      <Link
                        href="/admin"
                        onClick={() => setMenuLateralAbierto(false)}
                        className="block w-full py-2.5 px-3 rounded-xl bg-amber-100 text-amber-950 text-sm font-bold"
                      >
                        👑 Panel Dueño
                      </Link>
                    )}
                    {usuarioActivo.id_rol === 2 && (
                      <Link
                        href="/empleado"
                        onClick={() => setMenuLateralAbierto(false)}
                        className="block w-full py-2.5 px-3 rounded-xl bg-zinc-950 text-white text-sm font-bold"
                      >
                        🚚 Panel Empleado
                      </Link>
                    )}
                    <button
                      onClick={cerrarSesion}
                      className="w-full text-left py-2.5 px-3 rounded-xl text-red-600 hover:bg-red-50 text-xs font-bold mt-2"
                    >
                      Cerrar Sesión
                    </button>
                  </>
                ) : (
                  <div className="space-y-2 pt-1">
                    <Link
                      href="/login"
                      onClick={() => setMenuLateralAbierto(false)}
                      className="block w-full text-center bg-zinc-950 text-white py-3 rounded-full text-xs font-black uppercase tracking-wider"
                    >
                      Iniciar Sesión
                    </Link>
                    <Link
                      href="/registro"
                      onClick={() => setMenuLateralAbierto(false)}
                      className="block w-full text-center border border-zinc-300 text-zinc-900 py-3 rounded-full text-xs font-bold uppercase tracking-wider"
                    >
                      Crear Cuenta
                    </Link>
                  </div>
                )}
              </div>
            </div>

            <div className="border-t border-zinc-100 pt-4 text-[11px] text-zinc-400">
              Flew Store MX • Pachuca & Todo México
            </div>
          </div>
        </div>
      )}

      {/* MODAL VISOR AMPLIADO DE PRENDA */}
      {fotoModal && (
        <div
          onClick={() => setFotoModal(null)}
          className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden grid grid-cols-1 sm:grid-cols-2 shadow-2xl"
          >
            <div className="bg-zinc-100 aspect-[4/5] sm:aspect-auto">
              <img
                src={fotoModal.imagen}
                alt={fotoModal.nombre}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div>
                <div className="flex justify-between items-start">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    {fotoModal.categoria?.name_cate || "Flew Store"}
                  </span>
                  <button
                    onClick={() => setFotoModal(null)}
                    className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 text-xs font-bold"
                  >
                    ✕
                  </button>
                </div>
                <h3 className="text-xl font-black text-zinc-950 mt-2">{fotoModal.nombre}</h3>
                <p className="text-lg font-black text-zinc-900 mt-1">
                  ${Number(fotoModal.precio).toLocaleString("es-MX")} MXN
                </p>

                {fotoModal.produ_talla?.length > 0 && (
                  <div className="mt-5">
                    <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-2">
                      Selecciona Talla
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {fotoModal.produ_talla.map((pt: any) => {
                        const selId =
                          tallaSeleccionada[fotoModal.id] ||
                          fotoModal.produ_talla?.[0]?.id_prod_talla;
                        return (
                          <button
                            key={pt.id_prod_talla}
                            type="button"
                            onClick={() =>
                              setTallaSeleccionada({
                                ...tallaSeleccionada,
                                [fotoModal.id]: pt.id_prod_talla,
                              })
                            }
                            className={`px-3.5 py-2 text-xs font-bold rounded-xl border transition ${
                              selId === pt.id_prod_talla
                                ? "bg-zinc-950 text-white border-zinc-950"
                                : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-400"
                            }`}
                          >
                            {pt.tallas?.etiqueta_talla} ({pt.stock})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    agregarAlCarrito(fotoModal);
                    setFotoModal(null);
                  }}
                  className="w-full bg-zinc-950 text-white py-3.5 rounded-full text-xs font-black uppercase tracking-wider hover:bg-zinc-800 transition"
                >
                  Agregar a la Cesta
                </button>
                <button
                  type="button"
                  onClick={() => toggleFavorito(fotoModal.id)}
                  className="w-full border border-zinc-200 py-3 rounded-full text-xs font-bold uppercase tracking-wider hover:bg-zinc-50 transition"
                >
                  {favoritos.includes(fotoModal.id)
                    ? "♥ Guardado en Lista de Deseos"
                    : "♡ Guardar en Lista de Deseos"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DRAWER DERECHO: TU CESTA, LISTA DE DESEOS Y CHECKOUT LIMPIO */}
      {carritoAbierto && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex justify-end z-50">
          <div className="bg-white w-full max-w-md h-full p-6 flex flex-col justify-between overflow-y-auto shadow-2xl">
            <div>
              {/* Pestañas Superiores del Drawer */}
              <div className="flex items-center justify-between border-b border-zinc-200 pb-4 mb-5">
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => {
                      setTabDrawerDerecho("cesta");
                      setPasoCheckout("carrito");
                    }}
                    className={`text-xs font-black uppercase tracking-wider pb-1 border-b-2 transition ${
                      tabDrawerDerecho === "cesta"
                        ? "border-zinc-950 text-zinc-950"
                        : "border-transparent text-zinc-400 hover:text-zinc-700"
                    }`}
                  >
                    Tu Cesta ({totalPiezas})
                  </button>
                  <button
                    onClick={() => setTabDrawerDerecho("favoritos")}
                    className={`text-xs font-black uppercase tracking-wider pb-1 border-b-2 transition ${
                      tabDrawerDerecho === "favoritos"
                        ? "border-zinc-950 text-zinc-950"
                        : "border-transparent text-zinc-400 hover:text-zinc-700"
                    }`}
                  >
                    Lista de Deseos ({favoritos.length})
                  </button>
                </div>
                <button
                  onClick={() => setCarritoAbierto(false)}
                  className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center text-xs font-bold"
                >
                  ✕
                </button>
              </div>

              {/* PESTAÑA: LISTA DE DESEOS */}
              {tabDrawerDerecho === "favoritos" && (
                <>
                  {productosFavoritos.length === 0 ? (
                    <div className="text-center py-16 space-y-4">
                      <div className="w-12 h-12 rounded-full bg-zinc-100 mx-auto flex items-center justify-center text-lg">
                        ♡
                      </div>
                      <p className="text-sm font-bold text-zinc-900">Tu lista de deseos está vacía</p>
                      <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                        Guarda tus prendas favoritas tocando el ícono de corazón en el catálogo.
                      </p>
                      <button
                        onClick={() => setCarritoAbierto(false)}
                        className="bg-zinc-950 text-white text-xs font-bold uppercase tracking-wider px-6 py-3 rounded-full"
                      >
                        Explorar Colección
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {productosFavoritos.map((fav) => (
                        <div
                          key={fav.id}
                          className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-zinc-100 bg-zinc-50"
                        >
                          <div className="flex items-center gap-3">
                            <img
                              src={fav.imagen}
                              alt={fav.nombre}
                              className="w-14 h-16 object-cover rounded-xl bg-white"
                            />
                            <div>
                              <p className="font-bold text-xs text-zinc-950">{fav.nombre}</p>
                              <p className="text-xs font-black text-zinc-700 mt-0.5">
                                ${Number(fav.precio).toLocaleString("es-MX")} MXN
                              </p>
                              <button
                                onClick={() => agregarAlCarrito(fav)}
                                className="mt-1.5 text-[11px] font-black underline text-zinc-950"
                              >
                                + Mover a la cesta
                              </button>
                            </div>
                          </div>
                          <button
                            onClick={() => toggleFavorito(fav.id)}
                            className="text-zinc-400 hover:text-zinc-950 text-sm font-bold px-2"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* PESTAÑA: TU CESTA (PASO 1) */}
              {tabDrawerDerecho === "cesta" && pasoCheckout === "carrito" && (
                <>
                  {carrito.length === 0 ? (
                    <div className="text-center py-16 space-y-4">
                      <div className="w-12 h-12 rounded-full bg-zinc-100 mx-auto flex items-center justify-center text-lg">
                        🛍️
                      </div>
                      <p className="text-sm font-bold text-zinc-900">Tu cesta está vacía</p>
                      <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                        Agrega prendas urbanas o accesorios para comenzar tu pedido.
                      </p>
                      <div className="flex flex-col gap-2 max-w-xs mx-auto pt-2">
                        <button
                          onClick={() => setCarritoAbierto(false)}
                          className="w-full bg-zinc-950 text-white text-xs font-black uppercase tracking-wider py-3 rounded-full"
                        >
                          Volver a la Tienda
                        </button>
                        {!usuarioActivo && (
                          <Link
                            href="/login"
                            className="w-full border border-zinc-300 text-zinc-900 text-xs font-bold uppercase tracking-wider py-3 rounded-full"
                          >
                            Iniciar Sesión
                          </Link>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                        {carrito.map((item) => (
                          <div
                            key={item.id_prod_talla}
                            className="flex items-center justify-between bg-zinc-50 p-3 rounded-2xl border border-zinc-100"
                          >
                            <div className="flex items-center gap-3">
                              <img
                                src={item.imagen}
                                alt={item.nombre}
                                className="w-14 h-16 object-cover rounded-xl bg-white"
                              />
                              <div>
                                <p className="font-bold text-xs text-zinc-950">{item.nombre}</p>
                                <p className="text-[11px] text-zinc-500">Talla: {item.talla}</p>
                                <p className="text-xs font-black text-zinc-900 mt-0.5">
                                  ${(item.precio * item.cantidad).toLocaleString("es-MX")} MXN
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => cambiarCantidad(item.id_prod_talla, -1)}
                                className="w-7 h-7 rounded-full bg-white border border-zinc-200 font-bold text-xs hover:bg-zinc-100"
                              >
                                -
                              </button>
                              <span className="text-xs font-bold w-4 text-center">{item.cantidad}</span>
                              <button
                                onClick={() => cambiarCantidad(item.id_prod_talla, 1)}
                                className="w-7 h-7 rounded-full bg-white border border-zinc-200 font-bold text-xs hover:bg-zinc-100"
                              >
                                +
                              </button>
                              <button
                                onClick={() => eliminarDelCarrito(item.id_prod_talla)}
                                aria-label="Eliminar"
                                className="ml-1 text-zinc-400 hover:text-red-600 font-bold text-sm px-1"
                              >
                                ×
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Modalidad de entrega */}
                      <div className="space-y-2">
                        <label className="text-[11px] font-black uppercase tracking-wider text-zinc-500">
                          Modalidad de Entrega
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setTipoEntrega("envio")}
                            className={`p-3 rounded-2xl text-left border transition ${
                              tipoEntrega === "envio"
                                ? "bg-zinc-950 text-white border-zinc-950"
                                : "bg-white text-zinc-700 border-zinc-200"
                            }`}
                          >
                            <p className="text-xs font-black">🚚 Envío Nacional</p>
                            <p className="text-[10px] opacity-75 mt-0.5">Todo México 🇲🇽</p>
                          </button>
                          <button
                            type="button"
                            onClick={() => setTipoEntrega("presencial")}
                            className={`p-3 rounded-2xl text-left border transition ${
                              tipoEntrega === "presencial"
                                ? "bg-zinc-950 text-white border-zinc-950"
                                : "bg-white text-zinc-700 border-zinc-200"
                            }`}
                          >
                            <p className="text-xs font-black">🤝 Personal</p>
                            <p className="text-[10px] opacity-75 mt-0.5">Pachuca, Hgo. 📍</p>
                          </button>
                        </div>
                      </div>

                      {/* Resumen y Botón Finalizar Compra */}
                      <div className="border-t border-zinc-200 pt-4 space-y-3">
                        <div className="flex justify-between text-xs text-zinc-500">
                          <span>Subtotal</span>
                          <span>${totalCarrito.toLocaleString("es-MX")} MXN</span>
                        </div>
                        <div className="flex justify-between text-xs text-zinc-500">
                          <span>Envío</span>
                          <span className="text-emerald-600 font-bold">GRATIS</span>
                        </div>
                        <div className="flex justify-between font-black text-base text-zinc-950">
                          <span>TOTAL</span>
                          <span>${totalCarrito.toLocaleString("es-MX")} MXN</span>
                        </div>

                        {!usuarioActivo ? (
                          <div className="bg-zinc-50 p-4 rounded-2xl border border-zinc-200 text-center space-y-2.5">
                            <p className="text-xs font-semibold text-zinc-700">
                              Inicia sesión para cargar tu dirección y completar tu compra:
                            </p>
                            <div className="flex gap-2 justify-center">
                              <Link
                                href="/login"
                                className="bg-zinc-950 text-white text-xs font-bold px-5 py-2.5 rounded-full"
                              >
                                Iniciar Sesión
                              </Link>
                              <Link
                                href="/registro"
                                className="border border-zinc-300 text-zinc-900 text-xs font-bold px-5 py-2.5 rounded-full"
                              >
                                Crear Cuenta
                              </Link>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPasoCheckout("pago")}
                            className="w-full bg-zinc-950 text-white py-3.5 rounded-full text-xs font-black uppercase tracking-wider hover:bg-zinc-800 transition"
                          >
                            Finalizar compra →
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* BLOQUES LIMPIOS DE CHECKOUT (PASO 2) */}
              {tabDrawerDerecho === "cesta" && pasoCheckout === "pago" && (
                <form onSubmit={procesarPagoYPedido} className="space-y-4">
                  {/* Bloque 1: Detalles de envío / contacto */}
                  <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-4 space-y-2 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="font-black uppercase tracking-wider text-zinc-900">
                        1. Detalles de Entrega
                      </span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-zinc-200 text-zinc-800">
                        {tipoEntrega === "envio" ? "Envío Nacional" : "Pachuca Personal"}
                      </span>
                    </div>
                    <p className="font-bold text-zinc-800">
                      {usuarioActivo?.name} {usuarioActivo?.apellido} • {usuarioActivo?.telefono || usuarioActivo?.email}
                    </p>
                    {tipoEntrega === "envio" ? (
                      direccionUsuario ? (
                        <p className="text-zinc-600 leading-relaxed">
                          {direccionUsuario.calle} #{direccionUsuario.numero}, Col. {direccionUsuario.colonia},{" "}
                          {direccionUsuario.codigo_postal?.ciudad}, {direccionUsuario.codigo_postal?.estado}, CP{" "}
                          {direccionUsuario.cod_postal}.
                        </p>
                      ) : (
                        <p className="text-red-600 font-semibold">
                          Sin dirección registrada. Regístrate con tu domicilio para envío nacional.
                        </p>
                      )
                    ) : (
                      <p className="text-zinc-600">
                        Punto de encuentro en Pachuca, Hgo. a coordinar tras confirmar tu orden.
                      </p>
                    )}

                    <div className="pt-1">
                      <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                        Notas del pedido (opcional)
                      </label>
                      <input
                        type="text"
                        value={notasPedido}
                        onChange={(e) => setNotasPedido(e.target.value)}
                        placeholder="Ej. Horario preferido, referencias de fachada..."
                        className="w-full bg-white border border-zinc-200 rounded-xl px-3 py-2 text-xs outline-none focus:border-zinc-950"
                      />
                    </div>
                  </div>

                  {/* Bloque 2: Resumen del Pedido */}
                  <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-4 space-y-2 text-xs">
                    <p className="font-black uppercase tracking-wider text-zinc-900">
                      2. Resumen ({totalPiezas} {totalPiezas === 1 ? "prenda" : "prendas"})
                    </p>
                    {carrito.map((item) => (
                      <div key={item.id_prod_talla} className="flex justify-between text-zinc-600">
                        <span>
                          {item.cantidad}x {item.nombre} ({item.talla})
                        </span>
                        <span className="font-bold text-zinc-900">
                          ${(item.precio * item.cantidad).toLocaleString("es-MX")}
                        </span>
                      </div>
                    ))}
                    <div className="border-t border-zinc-200 pt-2 flex justify-between font-black text-sm text-zinc-950">
                      <span>Total a pagar</span>
                      <span>${totalCarrito.toLocaleString("es-MX")} MXN</span>
                    </div>
                  </div>

                  {/* Bloque 3: Pago Seguro */}
                  <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-black uppercase tracking-wider text-zinc-900">
                        3. Pago con Tarjeta
                      </span>
                      <span className="text-[10px] font-bold text-zinc-500">🔒 SSL</span>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-zinc-600">Titular</label>
                      <input
                        required
                        placeholder="Nombre como aparece en la tarjeta"
                        value={tarjeta.titular}
                        onChange={(e) => setTarjeta({ ...tarjeta, titular: e.target.value })}
                        className="w-full border border-zinc-200 p-2.5 rounded-xl text-xs mt-1 uppercase outline-none focus:border-zinc-950"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between items-center">
                        <label className="text-[11px] font-bold text-zinc-600">Número de tarjeta</label>
                        <span
                          className={`text-[10px] font-bold ${
                            digitosActuales === 16 ? "text-emerald-600" : "text-zinc-400"
                          }`}
                        >
                          {digitosActuales}/16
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
                        className="w-full border border-zinc-200 p-2.5 rounded-xl text-xs mt-1 font-mono tracking-wider outline-none focus:border-zinc-950"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[11px] font-bold text-zinc-600">Vencimiento</label>
                        <input
                          required
                          type="text"
                          inputMode="numeric"
                          maxLength={5}
                          placeholder="MM/AA"
                          value={tarjeta.exp}
                          onChange={handleExpiracionChange}
                          className="w-full border border-zinc-200 p-2.5 rounded-xl text-xs mt-1 font-mono text-center outline-none focus:border-zinc-950"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-zinc-600">CVV</label>
                        <input
                          required
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          placeholder="123"
                          value={tarjeta.cvc}
                          onChange={handleCvcChange}
                          className="w-full border border-zinc-200 p-2.5 rounded-xl text-xs mt-1 font-mono text-center outline-none focus:border-zinc-950"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setPasoCheckout("carrito")}
                      className="w-1/3 border border-zinc-300 py-3 rounded-full text-xs font-bold"
                    >
                      ← Volver
                    </button>
                    <button
                      disabled={procesando}
                      type="submit"
                      className="w-2/3 bg-zinc-950 text-white py-3 rounded-full text-xs font-black uppercase tracking-wider hover:bg-zinc-800 transition disabled:opacity-50"
                    >
                      {procesando ? "Procesando..." : `Pagar $${totalCarrito.toLocaleString("es-MX")}`}
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={procesando}
                    onClick={pagarConMercadoPago}
                    className="w-full mt-2 border border-zinc-950 text-zinc-950 py-3 rounded-full text-xs font-black uppercase tracking-wider hover:bg-zinc-950 hover:text-white transition disabled:opacity-50"
                  >
                    {procesando ? "Conectando con Mercado Pago..." : "PAGAR CON MERCADO PAGO →"}
                  </button>
                </form>
              )}

              {/* CONFIRMACIÓN DE COMPRA (PASO 3) */}
              {tabDrawerDerecho === "cesta" && pasoCheckout === "confirmado" && ultimoPedido && (
                <div className="text-center py-8 space-y-4">
                  <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center text-2xl font-black">
                    ✓
                  </div>
                  <h3 className="text-xl font-black text-zinc-950">
                    ¡Pedido #{ultimoPedido.id} Confirmado!
                  </h3>
                  <p className="text-xs text-zinc-500 max-w-xs mx-auto leading-relaxed">
                    Tu pago fue registrado correctamente. Puedes consultar el estatus de tu{" "}
                    {ultimoPedido.tipo === "envio" ? "guía de envío" : "entrega en Pachuca"} en{" "}
                    <strong>Mis Pedidos</strong>.
                  </p>
                  <div className="space-y-2 pt-2">
                    <button
                      onClick={() => {
                        setCarritoAbierto(false);
                        abrirMisPedidos();
                      }}
                      className="w-full bg-zinc-950 text-white py-3.5 rounded-full text-xs font-black uppercase tracking-wider"
                    >
                      Ver en Mis Pedidos
                    </button>
                    <button
                      onClick={() => setCarritoAbierto(false)}
                      className="w-full border border-zinc-300 py-3 rounded-full text-xs font-bold uppercase tracking-wider"
                    >
                      Seguir Comprando
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* DRAWER / MIS PEDIDOS Y RASTREO DEL CLIENTE */}
      {misPedidosAbierto && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex justify-end z-50">
          <div className="bg-white w-full max-w-md h-full p-6 flex flex-col justify-between overflow-y-auto shadow-2xl">
            <div>
              <div className="flex justify-between items-center border-b border-zinc-200 pb-4 mb-5">
                <div>
                  <h2 className="font-black text-base uppercase tracking-wider">Mis Pedidos</h2>
                  <p className="text-xs text-zinc-500">
                    Seguimiento de envíos y entregas personales
                  </p>
                </div>
                <button
                  onClick={() => setMisPedidosAbierto(false)}
                  className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center text-xs font-bold"
                >
                  ✕
                </button>
              </div>

              {cargandoPedidos ? (
                <p className="text-center text-xs text-zinc-500 py-10">Cargando tus pedidos...</p>
              ) : misPedidos.length === 0 ? (
                <div className="text-center py-12 space-y-2">
                  <p className="text-zinc-400 text-xs">Aún no tienes pedidos registrados.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {misPedidos.map((ped) => {
                    const envio = Array.isArray(ped.envios) ? ped.envios[0] : ped.envios;
                    const presencial = Array.isArray(ped.entrega_presencial)
                      ? ped.entrega_presencial[0]
                      : ped.entrega_presencial;

                    return (
                      <div
                        key={ped.id_pedido}
                        className="border border-zinc-200 rounded-2xl p-4 bg-zinc-50 space-y-2.5 text-xs"
                      >
                        <div className="flex justify-between items-center border-b border-zinc-200 pb-2">
                          <span className="font-black text-sm text-zinc-950">
                            Pedido #{ped.id_pedido}
                          </span>
                          <span className="font-black text-zinc-900 text-sm">
                            ${Number(ped.total).toLocaleString("es-MX")} MXN
                          </span>
                        </div>

                        {ped.tipo_entrega === "envio" ? (
                          <div className="space-y-1.5">
                            <div className="flex justify-between items-center">
                              <span className="font-bold text-zinc-700">🚚 Envío Nacional</span>
                              <span className="px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] bg-zinc-950 text-white">
                                {envio?.estado_envio || "preparando"}
                              </span>
                            </div>
                            <p className="text-zinc-600">
                              <strong>Paquetería:</strong> {envio?.paqueteria || "Por asignar"}
                            </p>
                            <p className="text-zinc-600">
                              <strong>Número de guía:</strong>{" "}
                              <span className="font-mono font-bold text-zinc-950">
                                {envio?.numero_guia || "Pendiente"}
                              </span>
                            </p>
                            {envio?.numero_guia && envio.numero_guia !== "Pendiente" && (
                              <p className="text-[11px] text-emerald-700 font-semibold pt-1">
                                ✓ Guía activa para rastreo en {envio.paqueteria}.
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            <div className="flex justify-between items-center">
                              <span className="font-bold text-zinc-700">🤝 Entrega Personal (Pachuca)</span>
                              <span
                                className={`px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                                  presencial?.estado_entrega === "entregado"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-amber-100 text-amber-800"
                                }`}
                              >
                                {presencial?.estado_entrega || "programada"}
                              </span>
                            </div>
                            <p className="text-zinc-700">
                              <strong>📍 Punto de encuentro:</strong>{" "}
                              {presencial?.p_encuentro || "Por coordinar vía WhatsApp"}
                            </p>
                            <div className="bg-white p-2.5 rounded-xl border border-zinc-200 text-zinc-600">
                              <strong>📝 Notas del equipo:</strong>{" "}
                              {presencial?.notas || "Sin notas adicionales por el momento."}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="border-t border-zinc-200 pt-4 mt-4 text-center">
              <a
                href="https://wa.me/525539313183"
                target="_blank"
                rel="noreferrer"
                className="inline-block w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 rounded-full text-xs uppercase tracking-wider transition"
              >
                💬 Dudas por WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}