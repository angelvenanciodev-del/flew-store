"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

function ContenidoExito() {
  const searchParams = useSearchParams();
  // Mercado Pago envía external_reference, además del ?pedido= que agregamos en back_urls
  const idPedido =
    searchParams.get("pedido") || searchParams.get("external_reference");
  // Mercado Pago devuelve payment_id o collection_id como folio de operación
  const paymentId =
    searchParams.get("payment_id") || searchParams.get("collection_id");
  const status = searchParams.get("status") || searchParams.get("estado");

  const [confirmado, setConfirmado] = useState(false);

  const esPendiente = status === "pending" || status === "pendiente" || status === "in_process";

  useEffect(() => {
    // Limpiar bolsa de compra local al volver del checkout
    try {
      localStorage.removeItem("flew_carrito");
      localStorage.removeItem("carrito");
      localStorage.removeItem("cart");
      window.dispatchEvent(new Event("storage"));
    } catch {}

    const registrarConfirmacion = async () => {
      if (!idPedido) return;

      const nuevoEstadoPedido = esPendiente ? "pendiente_pago" : "pagado";
      const nuevoEstadoPago = esPendiente ? "pendiente" : "completado";

      // 1. Actualizar tabla "pedido" con sus nombres reales de columna
      await supabase
        .from("pedido")
        .update({ estado_pedido: nuevoEstadoPedido })
        .eq("id_pedido", Number(idPedido));

      // 2. Actualizar tabla "pagos" con el folio real de Mercado Pago
      await supabase
        .from("pagos")
        .update({
          estado_pag: nuevoEstadoPago,
          ...(paymentId && paymentId !== "null"
            ? { refe_stripe: `mp_${paymentId}` }
            : {}),
        })
        .eq("id_pedido", Number(idPedido));

      setConfirmado(true);
    };

    registrarConfirmacion();
  }, [idPedido, paymentId, esPendiente]);

  return (
    <div className="min-h-screen bg-white text-zinc-950 flex flex-col justify-between selection:bg-zinc-950 selection:text-white">
      <div className="bg-zinc-950 text-white text-[11px] font-semibold tracking-wider uppercase py-2 px-4 text-center">
        {esPendiente
          ? "PAGO EN PROCESO • FLEW STORE MÉXICO"
          : "ORDEN CONFIRMADA • FLEW STORE MÉXICO"}
      </div>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-zinc-50 border border-zinc-200/90 p-8 sm:p-10 rounded-3xl text-center space-y-6">
          <div className="w-16 h-16 mx-auto rounded-full bg-zinc-950 text-white flex items-center justify-center text-2xl font-black">
            {esPendiente ? "⏳" : "✓"}
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-zinc-400">
              {idPedido ? `Orden #${idPedido}` : "Transacción Registrada"}
            </p>
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-zinc-950">
              {esPendiente ? "Pago Pendiente" : "Pago Confirmado"}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed pt-1">
              {esPendiente ? (
                <>
                  Tu orden en <strong>Flew Store</strong> quedó reservada. En cuanto se acredite tu pago (OXXO o transferencia), comenzaremos a prepararla.
                </>
              ) : (
                <>
                  Tu compra en <strong>Flew Store</strong> se procesó correctamente con Mercado Pago. Ya estamos preparando tu pedido para despacho o entrega personal.
                </>
              )}
            </p>
          </div>

          {((paymentId && paymentId !== "null") || confirmado) && (
            <div className="bg-white border border-zinc-200 p-3.5 rounded-2xl text-[11px] text-zinc-500 space-y-1">
              <p className="font-bold uppercase tracking-wider text-zinc-950">
                Comprobante Digital Mercado Pago
              </p>
              {paymentId && paymentId !== "null" && (
                <p className="font-mono truncate">Operación: #{paymentId}</p>
              )}
            </div>
          )}

          <div className="space-y-2.5 pt-2">
            <Link
              href="/perfil"
              className="block w-full bg-zinc-950 text-white font-black text-xs uppercase tracking-[0.15em] py-4 rounded-full hover:bg-zinc-800 transition"
            >
              Ver Mis Pedidos y Rastreo
            </Link>
            <Link
              href="/"
              className="block w-full border border-zinc-300 hover:border-zinc-950 text-zinc-950 font-black text-xs uppercase tracking-[0.15em] py-3.5 rounded-full transition"
            >
              Seguir Explorando Catálogo
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function ExitoPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white text-zinc-950 flex items-center justify-center">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-zinc-400">
            Confirmando transacción...
          </p>
        </div>
      }
    >
      <ContenidoExito />
    </Suspense>
  );
}