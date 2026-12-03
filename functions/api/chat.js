
export async function onRequestPost({ request, env }) {
  try {
    if (!env.AI) {
      return Response.json(
        { error: "Layanan AI belum diaktifkan." },
        { status: 503 }
      );
    }

    const body = await request.json();
    const message = String(body.message || "").trim();

    if (!message) {
      return Response.json(
        { error: "Pesan tidak boleh kosong." },
        { status: 400 }
      );
    }

    if (message.length > 2000) {
      return Response.json(
        { error: "Pesan maksimal 2000 karakter." },
        { status: 400 }
      );
    }

    const result = await env.AI.run(
      "@cf/meta/llama-3.1-8b-instruct-fast",
      {
        messages: [
          {
            role: "system",
            content: "Kamu adalah KIFO AI, asisten yang ramah, cerdas, membantu, dan menjawab dalam bahasa Indonesia."
          },
          {
            role: "user",
            content: message
          }
        ]
      }
    );

    return Response.json({
      success: true,
      answer: result.response || "Maaf, AI belum memberikan jawaban."
    });

  } catch (error) {
    return Response.json(
      { error: "Terjadi kesalahan pada layanan AI. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
