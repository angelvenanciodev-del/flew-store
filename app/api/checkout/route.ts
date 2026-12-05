import { NextResponse } from 'next/server';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { nombre, precio, imagen } = body;

    const session = await stripe.checkout.sessions.create({
      
      line_items: [
        {
          price_data: {
            currency: 'mxn',
            product_data: {
              name: nombre || 'Producto Flew Store',
              images: imagen ? [imagen] : [],
            },
            unit_amount: Math.round(Number(precio) * 100), // Stripe cobra en centavos
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: 'http://localhost:3000/exito',
      cancel_url: 'http://localhost:3000/',
    });

    return NextResponse.json({ url: session.url });
  } catch (error: any) {
    console.error('Error en Stripe:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}