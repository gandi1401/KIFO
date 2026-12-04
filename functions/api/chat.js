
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
          "High quality Chinese 3D Donghua animation style, elegant Chinese anime character design, beautiful 3D rendered characters, expressive faces, detailed flowing hair, intricate traditional Chinese clothing, cinematic lighting, sophisticated 3D animation aesthetics, rich colors",

        anime3d:
          "High quality 3D anime animation style, stylized 3D characters, expressive faces, detailed materials, beautiful cinematic lighting",

        xianxia:
          "Chinese Xianxia fantasy 3D Donghua style, immortal cultivators, ancient Chinese fantasy architecture, mystical mountains, flowing robes, magical atmosphere, cinematic fantasy lighting",

        wuxia:
          "Chinese Wuxia 3D animation style, martial arts heroes, traditional Chinese ancient world, elegant swordsmanship atmosphere, detailed traditional costumes, cinematic action composition",

        cute3d:
          "Adorable high quality 3D anime style, cute expressive characters, soft lighting, charming proportions, colorful detailed environments",

        "3d":
          "High quality professional 3D render, detailed 3D objects, realistic materials, global illumination",

        illustration:
          "Beautiful professional digital illustration, detailed artistic composition, rich colors, refined artwork"
      };


      // PILIHAN KOMPOSISI
      const ratios = {
        "1:1":
          "Square composition, centered subject, balanced framing",
        "16:9":
          "Wide landscape composition, horizontal framing, cinematic scenery",
        "9:16":
          "Vertical portrait composition, vertical framing, subject arranged vertically"
      };

      const selectedStyle =
        styles[body.style] || styles.realistic;

      const selectedRatio =
        ratios[body.ratio] || ratios["1:1"];

      
      // AI PROMPT ENHANCER
      const enhanced = await env.AI.run(
        "@cf/meta/llama-3.1-8b-instruct-fast",
        {
          prompt: `You are an expert professional AI image prompt engineer.

Your task is to transform the user's description into a highly detailed, professional English image-generation prompt.

STRICT RULES:
- For Chinese 3D Donghua, strictly use the visual style of high-budget Chinese 3D animated fantasy films.
- Create beautiful stylized 3D Chinese anime characters, not realistic human beings.
- Use refined anime facial features, smooth porcelain-like 3D skin, expressive eyes, elegant eyebrows and beautiful character designs.
- Create detailed flowing hair with individual strands and realistic 3D hair movement.
- Use elaborate traditional Chinese fantasy costumes, layered silk robes, embroidery and intricate ornaments.
- Use cinematic 3D animation rendering, sophisticated materials, dramatic lighting and beautiful fantasy environments.
- The final image must look like a frame from a professional Chinese 3D Donghua animation film.
- Avoid photorealism, live-action photography, western cartoon styles and ordinary generic 3D models.
- For Chinese 3D Donghua, strictly imitate the visual aesthetics of high-end Chinese 3D animated fantasy films.
- Use stylized Chinese anime character faces, elegant facial features, large expressive eyes, smooth polished 3D skin, and carefully designed hairstyles.
- Characters must look like professionally animated Chinese 3D Donghua characters, NOT real humans.
- Use elaborate traditional Chinese clothing, flowing silk fabrics, detailed embroidery, and fantasy accessories.
- Use cinematic 3D animation rendering, beautiful fantasy environments, dramatic lighting, and highly detailed 3D backgrounds.
- Avoid photorealistic photography, live-action appearance, and ordinary realistic human faces.
- Preserve the exact meaning and original intention.
- Keep every requested object, person, animal, activity and location.
- Never remove or replace important details.
- Never invent unrelated objects, people or scenery.
- Improve visual realism, composition, lighting, depth, textures and atmosphere.
- Describe subjects clearly and naturally.
- Use professional photography and visual-art terminology when appropriate.
- Respect the requested visual style.
- Respect the requested image composition and aspect ratio.
- Do not add text, logos or watermarks unless explicitly requested.
- Return ONLY the final English image prompt.
- Do not include explanations, headings or quotation marks.

USER DESCRIPTION:
${message}

VISUAL STYLE:
${selectedStyle}

IMAGE COMPOSITION:
${selectedRatio}

FINAL IMAGE PROMPT:`,
          max_tokens: 512
        }
      );

      const enhancedPrompt =
        typeof enhanced.response === "string" &&
        enhanced.response.trim()
          ? enhanced.response.trim()
          : message;

      const finalPrompt = (
        enhancedPrompt +
        ". Visual style: " + selectedStyle +
        ". Composition: " + selectedRatio
      ).slice(0, 2048);

      // GENERATE GAMBAR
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
        image: "data:image/jpeg;base64," + result.image
      });
    }

    // 6. AI ANALISIS FOTO
    if (mode === "photo-analyze") {
      // Persetujuan lisensi Meta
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

    return Response.json(
      {
        error:
          "Layanan AI mengalami kendala. Periksa model, format foto, dan kuota Cloudflare."
      },
      { status: 500 }
    );
  }
}
