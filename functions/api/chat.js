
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

    // VALIDASI GAMBAR
    function getImageBase64(value) {
      if (typeof value !== "string") return "";

      const cleaned = value.replace(
        /^data:image\/[a-zA-Z0-9.+-]+;base64,/,
        ""
      );

      if (!cleaned || cleaned.length > 7000000) return "";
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
      if (message.length > 3000) {
        return fail("Topik terlalu panjang.");
      }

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
                "Buatkan " + type +
                " berdasarkan topik berikut:\n\n" + message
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
      if (message.length > 3000) {
        return fail("Teks terlalu panjang.");
      }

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
      if (!message) {
        return fail("Deskripsi gambar belum diisi.");
      }

      if (message.length > 2000) {
        return fail("Deskripsi terlalu panjang.");
      }

      // PILIHAN GAYA
      const styles = {
        realistic:
          "Photorealistic professional photography, realistic textures, natural colors, accurate details",

        cinematic:
          "Cinematic visual style, dramatic lighting, atmospheric depth, professional film color grading",

        anime:
          "High quality Japanese 2D anime illustration, expressive anime characters, detailed anime backgrounds",

        donghua:
          "High-end Chinese 3D Donghua animated feature film style, beautiful stylized Chinese anime characters, elegant faces, detailed flowing hair, elaborate traditional Chinese fantasy clothing, polished cinematic 3D rendering",

        anime3d:
          "High quality 3D anime animation style, stylized 3D characters, expressive faces, detailed materials, beautiful cinematic lighting",

        xianxia:
          "Chinese Xianxia 3D Donghua fantasy film style, immortal cultivators, elegant Chinese anime faces, ancient Chinese fantasy architecture, mystical mountains, flowing robes, magical atmosphere",

        wuxia:
          "Chinese Wuxia 3D Donghua animation film style, martial arts heroes, elegant Chinese anime character design, traditional Chinese costumes, swordsmanship and cinematic action",

        cute3d:
          "Adorable high quality 3D anime style, cute expressive characters, soft lighting, charming proportions, colorful detailed environments",

        "3d":
          "High quality professional 3D render, detailed 3D objects, realistic materials, global illumination",

        illustration:
          "Beautiful professional digital illustration, detailed artistic composition, rich colors, refined artwork"
      };

      // PILIHAN KOMPOSISI
      const ratios = {
        "1:1": {
          description: "Square composition, centered subject, balanced framing",
          width: 1024,
          height: 1024
        },

        "16:9": {
          description: "Wide landscape composition, horizontal cinematic framing",
          width: 1280,
          height: 720
        },

        "9:16": {
          description: "Vertical portrait composition, vertical framing",
          width: 720,
          height: 1280
        }
      };

      const styleKey = String(body.style || "realistic");
      const selectedStyle = styles[styleKey] || styles.realistic;

      const ratioKey = String(body.ratio || "1:1");
      const selectedRatio = ratios[ratioKey] || ratios["1:1"];

      // DETEKSI GAYA DONGHUA
      const isDonghua = [
        "donghua",
        "xianxia",
        "wuxia"
      ].includes(styleKey);

      // ATURAN PROMPT
      const specialRules = isDonghua
        ? `
SPECIAL CHINESE 3D DONGHUA RULES:
- The result must look like a frame from a high-budget Chinese 3D Donghua animated film.
- Characters must look like stylized Chinese 3D anime characters, NOT real human actors.
- Beautiful refined Chinese anime facial features, elegant eyes, smooth polished 3D skin and harmonious facial proportions.
- Detailed long flowing hair with carefully rendered individual strands.
- Elaborate traditional Chinese fantasy clothing, layered silk robes, embroidery and intricate ornaments.
- Sophisticated high-quality 3D character modeling and polished animation-film rendering.
- Cinematic fantasy lighting, beautiful atmospheric depth and detailed Chinese fantasy environments.
- Preserve the requested character, objects, actions and setting.
- Avoid photorealistic photography, live-action actors, western cartoon designs and generic plastic-looking 3D models.
`
        : `
GENERAL VISUAL RULES:
- Preserve the user's original description and intention.
- Keep every requested object, person, animal, activity and location.
- Improve composition, lighting, depth, textures and atmosphere.
- Respect the selected visual style.
`;

      // AI PROMPT ENHANCER
      const enhanced = await env.AI.run(
        "@cf/meta/llama-3.1-8b-instruct-fast",
        {
          prompt: `You are a professional AI image prompt engineer.

Transform the user's description into a detailed professional English image-generation prompt.

STRICT RULES:
${specialRules}

- Never remove or replace important requested details.
- Never invent unrelated objects, people or scenery.
- Respect the requested image composition and aspect ratio.
- Do not add text, logos or watermarks unless explicitly requested.
- Return ONLY the final English image prompt.
- Do not include explanations, headings or quotation marks.

USER DESCRIPTION:
${message}

VISUAL STYLE:
${selectedStyle}

IMAGE COMPOSITION:
${selectedRatio.description}

FINAL IMAGE PROMPT:`,
          max_tokens: 512
        }
      );

      const enhancedPrompt =
        typeof enhanced.response === "string" &&
        enhanced.response.trim()
          ? enhanced.response.trim()
          : message;

      const donghuaPrefix = isDonghua
        ? "High-end Chinese 3D Donghua animated feature film, stylized Chinese anime character design, sophisticated polished 3D animation rendering, "
        : "";

      const finalPrompt = (
        donghuaPrefix +
        enhancedPrompt +
        ". Visual style: " + selectedStyle +
        ". Composition: " + selectedRatio.description
      ).slice(0, 3000);

      let result;

      // GENERATOR DONGHUA: FLUX.2 KLEIN 9B
      if (isDonghua) {
        const form = new FormData();

        form.append("prompt", finalPrompt);
        form.append("width", String(selectedRatio.width));
        form.append("height", String(selectedRatio.height));

        const serialized = new Response(form);

        result = await env.AI.run(
          "@cf/black-forest-labs/flux-2-klein-9b",
          {
            multipart: {
              body: serialized.body,
              contentType: serialized.headers.get("content-type")
            }
          }
        );

        if (!result.image) {
          throw new Error("Model FLUX.2 Klein 9B tidak mengembalikan gambar.");
        }

        return Response.json({
          success: true,
          image: "data:image/png;base64," + result.image
        });
      }

      // GAYA LAIN TETAP MENGGUNAKAN FLUX SCHNELL
      result = await env.AI.run(
        "@cf/black-forest-labs/flux-1-schnell",
        {
          prompt: finalPrompt,
          steps: 4
        }
      );

      if (!result.image) {
        throw new Error("Model FLUX Schnell tidak mengembalikan gambar.");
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

      if (!message) {
        return fail("Instruksi edit foto belum diisi.");
      }

      if (message.length > 1000) {
        return fail("Instruksi terlalu panjang.");
      }

      const mimeType = match[1];
      const base64 = match[2].replace(/\s/g, "");

      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
        return fail("Data foto tidak valid.");
      }

      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);

      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }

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
        image: "data:image/png;base64," + result.image
      });
    }

    // 6. AI ANALISIS FOTO
    if (mode === "photo-analyze") {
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

      const question =
        message || "Jelaskan isi foto ini secara detail.";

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

    const detail = error instanceof Error
      ? error.message
      : String(error);

    return Response.json(
      {
        error: "Gagal menjalankan AI: " + detail
      },
      { status: 500 }
    );
  }
}
