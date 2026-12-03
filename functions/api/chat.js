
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

    const fail = (error, status = 400) =>
      Response.json({ error }, { status });

    // Validasi gambar yang diunggah
    function getImageBase64(value) {
      if (typeof value !== "string") return "";

      const cleaned = value.replace(
        /^data:image\/[a-zA-Z0-9.+-]+;base64,/,
        ""
      );

      if (!cleaned || cleaned.length > 7_000_000) return "";
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned)) return "";

      return cleaned;
    }

    // 1. AI CHAT
    if (mode === "chat") {
      if (!message) return fail("Pesan tidak boleh kosong.");
      if (message.length > 3000) {
        return fail("Pesan maksimal 3000 karakter.");
      }

      const result = await env.AI.run(
        "@cf/meta/llama-3.1-8b-instruct-fast",
        {
          messages: [
            {
              role: "system",
              content:
                "Kamu adalah KIFO AI, asisten pintar yang ramah, informatif, dan menjawab dalam bahasa Indonesia. Berikan jawaban jelas dan mudah dipahami. Jika tidak tahu, katakan dengan jujur."
            },
            { role: "user", content: message }
          ]
        }
      );

      return Response.json({
        success: true,
        answer: result.response || "Maaf, AI belum memberikan jawaban."
      });
    }

    // 2. AI PENULIS
    if (mode === "writer") {
      if (!message) return fail("Topik tulisan belum diisi.");
      if (message.length > 3000) return fail("Topik terlalu panjang.");

      const type = String(body.type || "Artikel").slice(0, 80);

      const result = await env.AI.run(
        "@cf/meta/llama-3.1-8b-instruct-fast",
        {
          messages: [
            {
              role: "system",
              content:
                "Kamu adalah penulis profesional KIFO AI. Buat tulisan berkualitas dalam bahasa Indonesia. Gunakan judul menarik, susunan rapi, dan bahasa alami. Jangan mengarang fakta."
            },
            {
              role: "user",
              content:
                "Buatkan " + type + " berdasarkan topik berikut:\n\n" + message
            }
          ]
        }
      );

      return Response.json({
        success: true,
        answer: result.response || "Tulisan belum berhasil dibuat."
      });
    }

    // 3. AI PENERJEMAH
    if (mode === "translate") {
      if (!message) return fail("Teks belum diisi.");
      if (message.length > 3000) return fail("Teks terlalu panjang.");

      const from = String(body.from || "").slice(0, 50);
      const to = String(body.to || "").slice(0, 50);

      if (!from || !to || from === to) {
        return fail("Bahasa asal dan tujuan tidak valid.");
      }

      const result = await env.AI.run(
        "@cf/meta/llama-3.1-8b-instruct-fast",
        {
          messages: [
            {
              role: "system",
              content:
                "Kamu adalah penerjemah profesional. Terjemahkan dari bahasa " +
                from +
                " ke bahasa " +
                to +
                ". Pertahankan makna asli dan berikan hasil terjemahan saja."
            },
            { role: "user", content: message }
          ]
        }
      );

      return Response.json({
        success: true,
        answer: result.response || "Terjemahan belum berhasil."
      });
    }

    
// 4. AI GENERATOR FOTO
if (mode === "photo-generate") {
  if (!message) return fail("Deskripsi gambar belum diisi.");
  if (message.length > 2000) {
    return fail("Deskripsi terlalu panjang.");
  }

  // LANGKAH 1: AI MENYEMPURNAKAN PROMPT
  const enhanced = await env.AI.run(
    "@cf/meta/llama-3.1-8b-instruct-fast",
    {
      prompt: `You are a professional AI image prompt engineer.

Convert the user's image description into a detailed,
clear English prompt for an AI image generator.

Instructions:
- Preserve the user's original intention.
- Keep all requested objects, people, activities and locations.
- Improve visual details, composition, lighting and background.
- Describe realistic textures and natural colors when appropriate.
- Respect the artistic style requested by the user.
- Do not add unrelated objects or change the scene.
- Do not include explanations or introductions.
- Return only the final image prompt.

User description:
${message}

Enhanced image prompt:`,
      max_tokens: 400
    }
  );

  const finalPrompt =
    typeof enhanced.response === "string" &&
    enhanced.response.trim()
      ? enhanced.response.trim()
      : message;

  // LANGKAH 2: GENERATE GAMBAR
  const result = await env.AI.run(
    "@cf/black-forest-labs/flux-1-schnell",
    {
      prompt: finalPrompt,
      steps: 4
    }
  );

  if (!result.image) {
    throw new Error("Model tidak mengembalikan gambar.");
  }

  return Response.json({
    success: true,
    image: "data:image/jpeg;base64," + result.image
  });
}

 
    // 5. AI EDIT FOTO
    if (mode === "photo-edit") {
      const value = body.image;

      if (typeof value !== "string") {
        return fail("Foto tidak valid.");
      }

      const match = value.match(
        /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.*)$/s
      );

      if (!match || match[2].length > 7000000) {
        return fail("Format foto tidak valid atau terlalu besar.");
      }

      if (!message) return fail("Instruksi edit foto belum diisi.");
      if (message.length > 1000) {
        return fail("Instruksi terlalu panjang.");
      }

      const mimeType = match[1];
      const base64 = match[2].replace(/\s/g, "");

      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
        return fail("Data foto tidak valid.");
      }

      // Ubah base64 menjadi gambar biner
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);

      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }

      // Siapkan format multipart Cloudflare
      const form = new FormData();

      form.append("prompt", message);
      form.append(
        "input_image_0",
        new Blob([bytes], { type: mimeType }),
        "foto-upload"
      );

      const serialized = new Response(form);

      const result = await env.AI.run(
        "@cf/black-forest-labs/flux-2-klein-4b",
        {
          multipart: {
            body: serialized.body,
            contentType: serialized.headers.get("content-type")
          }
        }
      );

      if (!result.image) {
        throw new Error("Gambar hasil edit tidak tersedia.");
      }

      return Response.json({
        success: true,
        image: "data:image/jpeg;base64," + result.image
      });
    }


    // 6. AI ANALISIS FOTO
    if (mode === "photo-analyze") {     
      // Persetujuan lisensi Meta untuk model Vision
      await env.AI.run(
        "@cf/meta/llama-3.2-11b-vision-instruct",
        {
          prompt: "agree"
        }
      );
      const image = getImageBase64(body.image);

      if (!image) {
        return fail("Foto tidak valid atau ukurannya terlalu besar.");
      }

      const question = message || "Jelaskan isi foto ini secara detail.";

      const result = await env.AI.run(
        "@cf/meta/llama-3.2-11b-vision-instruct",
        {
          prompt: question,
          image,
          max_tokens: 700
        }
      );

      return Response.json({
        success: true,
        answer:
          result.response ||
          result.description ||
          "Foto belum berhasil dianalisis."
      });
    }

    return fail("Jenis layanan KIFO tidak dikenal.");
  } catch (error) {
    console.error("KIFO API Error:", error);

    return Response.json(
      {
        error:
          "Layanan AI mengalami kendala. Periksa model, format foto, dan kuota Cloudflare."
      },
      { status: 500 }
    );
  }
}
