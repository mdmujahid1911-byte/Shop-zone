import "dotenv/config";
import express from "express";
import rateLimit from "express-rate-limit";
import OpenAI from "openai";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.use("/api/", rateLimit({
  windowMs: 60_000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "बहुत requests आ रही हैं। एक मिनट बाद फिर कोशिश करें।" }
}));

app.get("/api/status", (_req, res) => {
  res.json({
    server: "online",
    hostedAI: Boolean(process.env.OPENAI_API_KEY),
    imageGeneration: Boolean(process.env.OPENAI_API_KEY),
    freeMode: true
  });
});

const imageLimiter = rateLimit({
  windowMs: 10 * 60_000,
  limit: 3,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Image requests की सीमा पूरी हो गई है। कुछ देर बाद फिर कोशिश करें।" }
});

app.post("/api/generate-image", imageLimiter, async (req, res) => {
  try {
    const prompt = String(req.body?.prompt ?? "").trim();
    if (prompt.length < 4 || prompt.length > 1000) {
      return res.status(400).json({ error: "Prompt 4 से 1000 characters के बीच होना चाहिए।" });
    }
    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({ error: "Image generation चालू करने के लिए server पर OPENAI_API_KEY सेट करना होगा। API usage मुफ्त होना जरूरी नहीं है।" });
    }
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const result = await client.images.generate({
      model: process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.5-flare",
      prompt,
      size: "1024x1024",
      quality: "medium",
      n: 1
    });
    const image = result.data?.[0]?.b64_json;
    if (!image) throw new Error("Image response did not contain image data");
    res.json({ image: `data:image/png;base64,${image}` });
  } catch (err) {
    console.error("Image generation error:", err?.message || err);
    res.status(500).json({ error: "Image नहीं बन पाई। API access, model availability और server logs जाँचें।" });
  }
});

app.post("/api/chat", async (req, res) => {
  try {
    const { messages, language = "Hindi + English" } = req.body ?? {};
    if (!Array.isArray(messages) || messages.length < 1 || messages.length > 24) {
      return res.status(400).json({ error: "कृपया सही chat messages भेजें।" });
    }
    const cleaned = messages.slice(-16).map(m => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content ?? "").slice(0, 5000)
    })).filter(m => m.content.trim());

    if (!cleaned.length) return res.status(400).json({ error: "Message खाली है।" });

    // A hosted model is optional. Keep the app usable in no-key demo mode.
    if (!process.env.OPENAI_API_KEY) {
      const last = cleaned.filter(m => m.role === "user").at(-1)?.content || "";
      return res.json({
        mode: "demo",
        reply: `यह Mujahid AI का Free Demo Mode है। आपने पूछा: "${last}"\n\nइस समय hosted AI provider connect नहीं है। सामान्य commands, MCQ quiz, notes और browser में chat history इस्तेमाल कर सकते हैं। वास्तविक generative AI जवाब चालू करने के लिए किसी AI provider की API key और model को server के environment variables में सुरक्षित रूप से configure करना होगा। Provider usage मुफ्त होना जरूरी नहीं है।`
      });
    }

    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-6.3-astra",
      instructions: `You are Mujahid AI, a helpful and safe assistant. Reply in ${language}. Be clear, accurate, and age-appropriate. If unsure, say so. Never claim you performed actions you cannot perform.`,
      input: cleaned
    });
    res.json({ mode: "hosted", reply: response.output_text || "जवाब नहीं मिल पाया।" });
  } catch (err) {
    console.error("Chat error:", err?.message || err);
    res.status(500).json({ error: "AI service में समस्या आई। Server settings और logs जाँचें।" });
  }
});

app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
const port = Number(process.env.PORT || 3000);
app.listen(port, "0.0.0.0", () => console.log(`Mujahid AI listening on ${port}`));
