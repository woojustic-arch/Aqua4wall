interface Env {
  GEMINI_API_KEY?: string;
  GEMINI_IMAGE_MODEL?: string;
}

interface RemoveBgRequest {
  image?: string;
}

const DEFAULT_MODEL = 'gemini-2.0-flash-exp-image-generation';

export const onRequestPost = async (context: { request: Request; env: Env }) => {
  const { request, env } = context;

  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  if (!env.GEMINI_API_KEY) {
    return new Response(
      JSON.stringify({
        error: 'GEMINI_API_KEY is not configured. Using client-side chroma key fallback.',
      }),
      {
        status: 503,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    const body = (await request.json()) as RemoveBgRequest;
    if (!body.image || !body.image.startsWith('data:image/')) {
      return new Response(JSON.stringify({ error: 'Invalid image payload' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const match = body.image.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) {
      return new Response(JSON.stringify({ error: 'Malformed base64 image' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const [, mimeType, base64Data] = match;
    const model = env.GEMINI_IMAGE_MODEL || DEFAULT_MODEL;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.GEMINI_API_KEY}`;

    const prompt =
      'Extract and lovingly illustrate the hand-drawn sea creature or animal from this photo so it looks adorable, clear, and vibrant inside a pixel-style aquarium. ' +
      'Keep the original silhouette, personality, eyes, and cute features recognizable. ' +
      'IMPORTANT: If the drawing is mostly black/pencil outlines, uncolored, or has empty white space inside the body, tastefully FILL the interior with harmonious, cheerful, child-friendly colors (soft ocean/tropical gradients, cute rosy cheeks, gentle belly shading, and bright highlights) and clean up wobbly smudges so it looks charming and never turns hollow or invisible. ' +
      'Keep dark outer outlines crisp and clear. ' +
      'Remove all paper texture, shadows, table surface, hands, and background clutter completely. ' +
      'Place the isolated creature centered on a completely flat, solid pure neon green background (#00FF00) with no shadows or gradients.';

    const geminiRes = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType,
                  data: base64Data,
                },
              },
            ],
          },
        ],
        generationConfig: {
          responseModalities: ['IMAGE', 'TEXT'],
        },
      }),
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      return new Response(
        JSON.stringify({ error: 'Gemini API failed', detail: errText }),
        {
          status: 502,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const data = (await geminiRes.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            inlineData?: { mimeType: string; data: string };
          }>;
        };
      }>;
    };

    const parts = data.candidates?.[0]?.content?.parts ?? [];
    const imagePart = parts.find((p) => p.inlineData?.data);

    if (!imagePart?.inlineData) {
      return new Response(
        JSON.stringify({ error: 'Gemini did not return an image part' }),
        {
          status: 502,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const outMime = imagePart.inlineData.mimeType || 'image/png';
    return new Response(
      JSON.stringify({
        image: `data:${outMime};base64,${imagePart.inlineData.data}`,
        background: 'green',
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: 'Internal error processing image',
        detail: err instanceof Error ? err.message : String(err),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
};

export const onRequestOptions = async () => {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
};
