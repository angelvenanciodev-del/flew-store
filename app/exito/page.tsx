import Link from 'next/link';

export default function ExitoPage() {
  return (
    <main className="flex flex-col items-center justify-center min-h-screen bg-gray-100 p-10">
      <div className="bg-white p-8 rounded-2xl shadow-xl flex flex-col items-center text-center max-w-md border-t-8 border-green-500">
        <div className="text-green-500 text-6xl mb-4">✅</div>
        <h1 className="text-3xl font-bold text-gray-800 mb-2">¡Pago Exitoso!</h1>
        <p className="text-gray-600 mb-8">
          Tu transacción fue aprobada. Gracias por comprar tu Sudadera Gris Oversize en Flew Store.
        </p>
        
        <Link 
          href="/"
          className="w-full bg-blue-600 text-white px-6 py-3 rounded-lg font-bold hover:bg-blue-700 transition-colors"
        >
          Volver a la tienda
        </Link>
      </div>
    </main>
  );
}