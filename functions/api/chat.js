
export async function onRequestPost({ request, env }) {
  try {
    if (!env.AI) {
      return Response.json(
        { error: "Workers AI belum terhubung." },
        { status: 503 }
      );
    }

    const body = await request.json();

    const mode = String(body.mode || "chat").trim();
    const message = String(body.message || "").trim();

    if (!message) {
      return Response.json(
        { error: "Pesan tidak boleh kosong." },
        { status: 400 }
      );
    }

    if (message.length > 3000) {
      return Response.json(
        { error: "Pesan maksimal 3000 karakter." },
        { status: 400 }
      );
    }

    let systemPrompt = "";
    let userPrompt = message;

    if (mode === "chat") {
      systemPrompt =
        "Kamu adalah KIFO AI, asisten pintar yang ramah, " +
        "membantu, informatif, dan menjawab dalam bahasa Indonesia. " +
        "Berikan jawaban jelas, akurat, dan mudah dipahami. " +
        "Jika tidak mengetahui sesuatu, katakan dengan jujur.";
    }

    else if (mode === "writer") {
      const type = String(body.type || "Artikel").slice(0, 80);

      systemPrompt =
        "Kamu adalah KIFO AI Penulis profesional. " +
        "Buat tulisan berkualitas dalam bahasa Indonesia berdasarkan " +
        "topik yang diberikan. Jenis tulisan: " + type + ". " +
        "Gunakan judul yang menarik, susunan rapi, dan bahasa alami. " +
        "Sesuaikan panjang tulisan dengan kebutuhan. " +
        "Jangan mengarang data atau fakta yang tidak diketahui.";

      userPrompt =
        "Buatkan " + type + " berdasarkan topik berikut:\n\n" + message;
    }

    else if (mode === "translate") {
      const from = String(body.from || "").slice(0, 50);
      const to = String(body.to || "").slice(0, 50);

      if (!from || !to || from === to) {
        return Response.json(
          { error: "Bahasa asal dan tujuan tidak valid." },
          { status: 400 }
        );
      }

      systemPrompt =
        "Kamu adalah penerjemah profesional KIFO AI. " +
        "Terjemahkan teks dari bahasa " + from +
        " ke bahasa " + to + ". " +
        "Pertahankan makna, konteks, dan gaya bahasa asli. " +
        "Jangan menambahkan penjelasan yang tidak diminta. " +
        "Berikan hasil terjemahan saja.";

      userPrompt = message;
    }

    else {
      return Response.json(
        { error: "Jenis layanan tidak dikenal." },
        { status: 400 }
      );
    }

    const result = await env.AI.run(
      "@cf/meta/llama-3.1-8b-instruct-fast",
      {
        messages: [
          {
            role: "system",
            content: systemPrompt
          },
          {
            role: "user",
            content: userPrompt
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
      {
        error: "Terjadi kesalahan pada layanan AI. Silakan coba lagi."
      },
      { status: 500 }
    );
  }
}
