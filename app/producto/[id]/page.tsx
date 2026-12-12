"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
export const instant = false;
export default function DetalleProductoPage() {
  const params = useParams();
  const router = useRouter();
  const idProducto = params?.id;

  const [producto, setProducto] = useState<any>(null);
  const [cargando, setCargando] = useState(true);
  const [fotoActiva, setFotoActiva] = useState<string>("");
  const [tallaSeleccionada, setTallaSeleccionada] = useState<any>(null);
  const [esFavorito, setEsFavorito] = useState(false);
  const [mensajeBolsa, setMensajeBolsa] = useState("");
  const [relacionados, setRelacionados] = useState<any[]>([]);

  useEffect(() => {
  if (!idProducto) return;
  try {
    const guardados: number[] = JSON.parse(localStorage.getItem("flew_favs") || "[]");
    setEsFavorito(guardados.includes(Number(idProducto)));
  } catch {}
}, [idProducto]);

  useEffect(() => {
    if (!idProducto) return;

    const cargarProducto = async () => {
      setCargando(true);
      const { data: prod } = await supabase
        .from("productos")
        .select(`
          *,
          categoria(id_categ, name_cate, etiqueta),
          produ_talla(id_prod_talla, id_talla, stock, tallas(id_talla, etiqueta_talla))
        `)
        .eq("id", Number(idProducto))
        .maybeSingle();

      if (prod) {
        setProducto(prod);
        const listaFotos =
          Array.isArray(prod.imagenes) && prod.imagenes.length > 0
            ? prod.imagenes
            : prod.imagen
            ? [prod.imagen]
            : [];
        setFotoActiva(listaFotos[0] || "");

        const disponibles = prod.produ_talla?.filter((pt: any) => pt.stock > 0) || [];
        setTallaSeleccionada(disponibles[0] || prod.produ_talla?.[0] || null);

        try {
          const favsRaw = localStorage.getItem("flew_favs");
          if (favsRaw) {
            const favs = JSON.parse(favsRaw);
            setEsFavorito(Array.isArray(favs) && favs.includes(prod.id));
          }
        } catch {}

        if (prod.id_cate) {
          const { data: rel } = await supabase
            .from("productos")
            .select("id, nombre, precio, imagen, categoria(name_cate)")
            .eq("id_cate", prod.id_cate)
            .neq("id", prod.id)
            .limit(4);
          if (rel) setRelacionados(rel);
        }
      }
      setCargando(false);
    };

    cargarProducto();
  }, [idProducto]);

  const toggleFavorito = () => {
    if (!producto) return;
    const prodId = Number(producto.id);
    try {
      const raw = localStorage.getItem("flew_favs");
      const lista: number[] = raw ? JSON.parse(raw) : [];
      const nuevaLista = lista.includes(producto.id)
        ? lista.filter((id) => id !== producto.id)
        : [...lista, producto.id];
      localStorage.setItem("flew_favs", JSON.stringify(nuevaLista));
      setEsFavorito(!esFavorito);
    } catch {}
  };

  const agregarABolsa = (irAlCheckout = false) => {
    if (!producto || !tallaSeleccionada) return;
    if (tallaSeleccionada.stock <= 0) {
      return alert("Esta talla se encuentra agotada.");
    }

    try {
      const posiblesLlaves = ["flew_carrito", "carrito", "cart"];
      let llaveUsada = "flew_carrito";
      let carritoActual: any[] = [];

      for (const k of posiblesLlaves) {
        const raw = localStorage.getItem(k);
        if (raw) {
          llaveUsada = k;
          carritoActual = JSON.parse(raw);
          break;
        }
      }

      const idx = carritoActual.findIndex(
        (item: any) =>
          item.id === producto.id &&
          (item.id_prod_talla === tallaSeleccionada.id_prod_talla ||
            item.talla === tallaSeleccionada.tallas?.etiqueta_talla)
      );

      if (idx >= 0) {
        if (carritoActual[idx].cantidad + 1 > tallaSeleccionada.stock) {
          return alert(`Solo hay ${tallaSeleccionada.stock} piezas disponibles en esta talla.`);
        }
        carritoActual[idx].cantidad += 1;
      } else {
        carritoActual.push({
          id: producto.id,
          nombre: producto.nombre,
          precio: Number(producto.precio),
          imagen: producto.imagen,
          id_prod_talla: tallaSeleccionada.id_prod_talla,
          id_talla: tallaSeleccionada.id_talla,
          talla: tallaSeleccionada.tallas?.etiqueta_talla || "L",
          stockMax: tallaSeleccionada.stock,
          cantidad: 1,
        });
      }

      localStorage.setItem(llaveUsada, JSON.stringify(carritoActual));
      localStorage.setItem("flew_carrito", JSON.stringify(carritoActual));
      window.dispatchEvent(new Event("storage"));

      if (irAlCheckout) {
        router.push("/?checkout=1");
        return;
      }

      setMensajeBolsa("Agregado a tu bolsa");
      setTimeout(() => setMensajeBolsa(""), 2500);
    } catch {
      alert("No se pudo agregar a la bolsa.");
    }
  };

  if (cargando) {
    return (
      <div className="min-h-screen bg-white text-zinc-950 flex items-center justify-center">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-zinc-400">
          Cargando prenda...
        </p>
      </div>
    );
  }

  if (!producto) {
    return (
      <div className="min-h-screen bg-white text-zinc-950 flex flex-col items-center justify-center gap-4 p-6">
        <p className="text-sm font-black uppercase tracking-widest">Prenda no encontrada</p>
        <Link
          href="/"
          className="bg-zinc-950 text-white px-6 py-3 rounded-full text-xs font-black uppercase tracking-wider"
        >
          Volver al Catálogo
        </Link>
      </div>
    );
  }

  const galeria: string[] =
    Array.isArray(producto.imagenes) && producto.imagenes.length > 0
      ? producto.imagenes
      : producto.imagen
      ? [producto.imagen]
      : [];

  const stockActual = tallaSeleccionada?.stock ?? 0;

  return (
    <div className="min-h-screen bg-white text-zinc-950 selection:bg-zinc-950 selection:text-white">
      <div className="bg-zinc-950 text-white text-[11px] font-semibold tracking-wider uppercase py-2 px-4 text-center">
        ENVÍOS A TODO MÉXICO • ENTREGAS PERSONALES EN PACHUCA
      </div>

      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-zinc-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="text-xl sm:text-2xl font-black tracking-[0.18em] uppercase text-zinc-950 hover:opacity-80 transition"
          >
            FLEW STORE
          </Link>

          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="text-xs font-black uppercase tracking-wider text-zinc-600 hover:text-zinc-950 transition"
            >
              ← Catálogo
            </Link>
            <Link
              href="/?bolsa=1"
              className="bg-zinc-950 text-white px-4 py-2 rounded-full text-[11px] font-black uppercase tracking-wider hover:bg-zinc-800 transition"
            >
              Ver Bolsa
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          <div className="lg:col-span-7 flex flex-col-reverse sm:flex-row gap-4">
            {galeria.length > 1 && (
              <div className="flex sm:flex-col gap-2.5 overflow-x-auto sm:overflow-y-auto sm:max-h-[620px] shrink-0">
                {galeria.map((url, idx) => (
                  <button
                    key={idx}
                    onClick={() => setFotoActiva(url)}
                    className={`w-16 h-20 sm:w-20 sm:h-24 rounded-2xl overflow-hidden border-2 transition shrink-0 ${
                      fotoActiva === url
                        ? "border-zinc-950 opacity-100"
                        : "border-transparent opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={url}
                      alt={`${producto.nombre} vista ${idx + 1}`}
                      className="w-full h-full object-cover bg-zinc-100"
                    />
                  </button>
                ))}
              </div>
            )}

            <div className="flex-1 bg-zinc-100 rounded-3xl overflow-hidden aspect-[4/5] relative">
              {fotoActiva ? (
                <img
                  src={fotoActiva}
                  alt={producto.nombre}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs uppercase text-zinc-400">
                  Sin imagen
                </div>
              )}

              {producto.categoria?.etiqueta && (
                <span className="absolute top-4 left-4 bg-zinc-950 text-white text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full">
                  {producto.categoria.etiqueta}
                </span>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between space-y-8">
            <div className="space-y-6">
              <div className="space-y-2 border-b border-zinc-200 pb-6">
                <p className="text-[11px] font-black uppercase tracking-[0.18em] text-zinc-400">
                  {producto.categoria?.name_cate || "COLECCIÓN FLEW"}
                </p>
                <h1 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-zinc-950">
                  {producto.nombre}
                </h1>
                <p className="text-xl sm:text-2xl font-black text-zinc-950 pt-1">
                  ${Number(producto.precio).toLocaleString("es-MX")}{" "}
                  <span className="text-xs font-bold text-zinc-400">MXN</span>
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-zinc-950">
                    Seleccionar Talla
                  </span>
                  <span className="text-xs font-semibold text-zinc-500">
                    {stockActual > 0 ? `${stockActual} disponibles` : "Agotado"}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {producto.produ_talla?.map((pt: any) => {
                    const seleccionada = tallaSeleccionada?.id_prod_talla === pt.id_prod_talla;
                    const sinStock = pt.stock <= 0;

                    return (
                      <button
                        key={pt.id_prod_talla}
                        onClick={() => setTallaSeleccionada(pt)}
                        className={`min-w-[3.5rem] px-4 py-3 rounded-2xl text-xs font-black uppercase tracking-wider border transition ${
                          seleccionada
                            ? "bg-zinc-950 text-white border-zinc-950"
                            : sinStock
                            ? "bg-zinc-50 text-zinc-300 border-zinc-200 line-through"
                            : "bg-white text-zinc-950 border-zinc-300 hover:border-zinc-950"
                        }`}
                      >
                        {pt.tallas?.etiqueta_talla || "U"}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <div className="flex gap-3">
                  <button
                    disabled={stockActual <= 0}
                    onClick={() => agregarABolsa(false)}
                    className="flex-1 bg-zinc-950 text-white font-black text-xs uppercase tracking-[0.15em] py-4 rounded-full hover:bg-zinc-800 transition disabled:bg-zinc-200 disabled:text-zinc-400"
                  >
                    {stockActual > 0 ? "Agregar a la Bolsa" : "Agotado"}
                  </button>

                  <button
                    onClick={toggleFavorito}
                    aria-label="Guardar en favoritos"
                    className={`w-14 rounded-full border flex items-center justify-center transition ${
                      esFavorito
                        ? "bg-zinc-950 text-white border-zinc-950"
                        : "bg-white text-zinc-950 border-zinc-300 hover:border-zinc-950"
                    }`}
                  >
                    <span className="text-base">{esFavorito ? "♥" : "♡"}</span>
                  </button>
                </div>

                {stockActual > 0 && (
                  <button
                    onClick={() => agregarABolsa(true)}
                    className="w-full border border-zinc-950 text-zinc-950 font-black text-xs uppercase tracking-[0.15em] py-3.5 rounded-full hover:bg-zinc-950 hover:text-white transition"
                  >
                    Comprar Ahora
                  </button>
                )}

                {mensajeBolsa && (
                  <p className="text-center text-xs font-black uppercase tracking-wider text-emerald-700 pt-1">
                    ✓ {mensajeBolsa}
                  </p>
                )}
              </div>

              <div className="bg-zinc-50 border border-zinc-200/90 p-5 rounded-3xl space-y-3">
                <h2 className="text-[11px] font-black uppercase tracking-[0.15em] text-zinc-950">
                  Detalles de la Prenda
                </h2>
                <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                  {producto.descripcion ||
                    "Prenda seleccionada de colección Flew Store. Calidad verificada, corte urbano contemporáneo y disponibilidad inmediata."}
                </p>
                <ul className="text-xs text-zinc-500 space-y-1 pt-2 border-t border-zinc-200/80">
                  <li>• Envío nacional asegurado con número de rastreo</li>
                  <li>• Entrega personal disponible en puntos acordados de Pachuca</li>
                  <li>• Pago seguro con tarjeta o transferencia</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {relacionados.length > 0 && (
          <section className="mt-16 pt-12 border-t border-zinc-200 space-y-6">
            <h2 className="text-xs font-black uppercase tracking-[0.18em] text-zinc-950">
              También te puede interesar
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
              {relacionados.map((item) => (
                <Link
                  key={item.id}
                  href={`/producto/${item.id}`}
                  className="group space-y-2.5"
                >
                  <div className="aspect-[4/5] bg-zinc-100 rounded-3xl overflow-hidden">
                    <img
                      src={item.imagen}
                      alt={item.nombre}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                  </div>
                  <div>
                    <p className="text-xs font-black uppercase text-zinc-950 truncate">
                      {item.nombre}
                    </p>
                    <p className="text-xs font-semibold text-zinc-500">
                      ${Number(item.precio).toLocaleString("es-MX")} MXN
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}