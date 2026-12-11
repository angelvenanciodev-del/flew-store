import { NextResponse } from "next/server";
import { MercadoPagoConfig, Preference } from "mercadopago";

const client = new MercadoPagoConfig({
  accessToken: process.env.MP_ACCESS_TOKEN!,
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { items, idPedido, pedidoId, emailCliente } = body;
    const referenciaPedido = idPedido || pedidoId;

    const preference = new Preference(client);
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    const esHttps = siteUrl.startsWith("https://");
    // 👇 1. AGREGAMOS ESTA LÍNEA PARA DETECTAR EL TOKEN DE PRUEBA
    const esPrueba = process.env.MP_ACCESS_TOKEN?.startsWith("TEST-");

    const response = await preference.create({
      body: {
        items: items.map((item: any) => {
          const tallaTexto = item.talla || item.nombre_talla || "";
          return {
            id: String(item.id || item.id_prod_talla || item.id_prod || "item"),
            title: `${item.nombre}${tallaTexto ? ` - Talla ${tallaTexto}` : ""}`,
            quantity: Number(item.cantidad),
            unit_price: Number(item.precio),
            currency_id: "MXN",
          };
        }),
        payer: !esPrueba && emailCliente ? { email: emailCliente } : undefined,
        external_reference: referenciaPedido ? String(referenciaPedido) : undefined,
        back_urls: {
          success: `${siteUrl}/exito${referenciaPedido ? `?pedido=${referenciaPedido}` : ""}`,
          failure: `${siteUrl}/?pago=fallido`,
          pending: `${siteUrl}/exito?estado=pendiente${referenciaPedido ? `&pedido=${referenciaPedido}` : ""}`,
        },
        ...(esHttps ? { auto_return: "approved" } : {}),
      },
    });

    return NextResponse.json({
      url: response.init_point,
      id: response.id,
    });
  } catch (error: any) {
    console.error("Error Mercado Pago:", error);
    return NextResponse.json(
      { error: error?.message || "No se pudo iniciar el pago con Mercado Pago" },
      { status: 500 }
    );
  }
}