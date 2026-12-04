const FALLBACK_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
];

export const generateAIResponse = async ({ model, messages }) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing in backend .env file");
  }

  const contents = messages.map((msg) => ({
    role: msg.role === "assistant" ? "model" : "user",
    parts: [{ text: msg.content }],
  }));

  // Requested model ko sabse pehle try karega, phir backup models
  const modelsToTry = [
    model,
    ...FALLBACK_MODELS.filter((m) => m !== model),
  ];

  let lastError = null;

  for (const currentModel of modelsToTry) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${currentModel}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents }),
      }
    );

    const data = await response.json();

    if (response.ok) {
      const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!reply) throw new Error("Empty response received from Gemini");

      const tokensUsed = data?.usageMetadata?.totalTokenCount ?? 0;
      return { reply, tokensUsed };
    }

    lastError = new Error(
      data?.error?.message || `Gemini Error (${response.status})`
    );

    // Sirf temporary overload (503) ya rate-limit (429) par next model try karein
    if (response.status !== 503 && response.status !== 429) {
      throw lastError;
    }

    console.warn(`Model ${currentModel} busy (${response.status}), trying fallback...`);
  }

  throw lastError;
};