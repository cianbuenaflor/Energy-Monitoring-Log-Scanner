import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import dotenv from "dotenv";
import {
  seedFirestoreIfEmpty,
  fsGetProfiles,
  fsSaveProfile,
  fsDeleteProfile,
  fsGetPasswords,
  fsSavePassword,
  fsGetReadings,
  fsSaveReading,
  fsDeleteReading,
  fsGetActivityLogs,
  fsSaveActivityLog,
  fsDeleteActivityLog,
  fsGetSettings,
  fsSaveSettings,
  fsGetFullStore
} from "./src/services/firestoreDb.js";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "25mb" }));

  // Initialize Firestore seeding if empty
  await seedFirestoreIfEmpty().catch(err => {
    console.error("Failed to seed Firestore on server startup:", err);
  });

  // Health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // --- CENTRAL SYNCHRONIZED FIRESTORE DATABASE API ---
  app.get("/api/db/sync", async (req, res) => {
    try {
      const store = await fsGetFullStore();
      res.json(store);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || "Failed to sync store" });
    }
  });

  app.post("/api/db/sync", async (req, res) => {
    try {
      const { profiles, readings, activityLogs, passwords, settings } = req.body;
      if (profiles && Array.isArray(profiles)) {
        for (const p of profiles) await fsSaveProfile(p);
      }
      if (readings && Array.isArray(readings)) {
        for (const r of readings) await fsSaveReading(r);
      }
      if (activityLogs && Array.isArray(activityLogs)) {
        for (const l of activityLogs) await fsSaveActivityLog(l);
      }
      if (passwords && typeof passwords === "object") {
        for (const [u, pwd] of Object.entries(passwords)) await fsSavePassword(u, pwd as string);
      }
      if (settings) {
        await fsSaveSettings(settings);
      }
      const updatedStore = await fsGetFullStore();
      res.json({ success: true, store: updatedStore });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || "Failed to save sync store" });
    }
  });

  // Profiles endpoints
  app.get("/api/db/profiles", async (req, res) => {
    try {
      const profiles = await fsGetProfiles();
      res.json(profiles);
    } catch (e: any) {
      res.status(500).json({ error: e?.message });
    }
  });

  app.post("/api/db/profiles", async (req, res) => {
    try {
      const profile = req.body;
      if (!profile || !profile.id) return res.status(400).json({ error: "Invalid profile" });
      await fsSaveProfile(profile);
      const profiles = await fsGetProfiles();
      res.json({ success: true, profiles });
    } catch (e: any) {
      res.status(500).json({ error: e?.message });
    }
  });

  app.delete("/api/db/profiles/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await fsDeleteProfile(id);
      const profiles = await fsGetProfiles();
      res.json({ success: true, profiles });
    } catch (e: any) {
      res.status(500).json({ error: e?.message });
    }
  });

  // Passwords endpoints
  app.get("/api/db/passwords", async (req, res) => {
    try {
      const passwords = await fsGetPasswords();
      res.json(passwords);
    } catch (e: any) {
      res.status(500).json({ error: e?.message });
    }
  });

  app.post("/api/db/passwords", async (req, res) => {
    try {
      const { username, password } = req.body;
      if (username && password) {
        await fsSavePassword(username, password);
      }
      const passwords = await fsGetPasswords();
      res.json({ success: true, passwords });
    } catch (e: any) {
      res.status(500).json({ error: e?.message });
    }
  });

  // Readings endpoints
  app.get("/api/db/readings", async (req, res) => {
    try {
      const readings = await fsGetReadings();
      res.json(readings);
    } catch (e: any) {
      res.status(500).json({ error: e?.message });
    }
  });

  app.post("/api/db/readings", async (req, res) => {
    try {
      const record = req.body;
      if (!record || !record.id) return res.status(400).json({ error: "Invalid reading record" });
      await fsSaveReading(record);
      const readings = await fsGetReadings();
      res.json({ success: true, readings });
    } catch (e: any) {
      res.status(500).json({ error: e?.message });
    }
  });

  app.delete("/api/db/readings/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await fsDeleteReading(id);
      const readings = await fsGetReadings();
      res.json({ success: true, readings });
    } catch (e: any) {
      res.status(500).json({ error: e?.message });
    }
  });

  // Activity Logs endpoints
  app.get("/api/db/activity-logs", async (req, res) => {
    try {
      const activityLogs = await fsGetActivityLogs();
      res.json(activityLogs);
    } catch (e: any) {
      res.status(500).json({ error: e?.message });
    }
  });

  app.post("/api/db/activity-logs", async (req, res) => {
    try {
      const log = req.body;
      if (log && log.id) {
        await fsSaveActivityLog(log);
      }
      const activityLogs = await fsGetActivityLogs();
      res.json({ success: true, activityLogs });
    } catch (e: any) {
      res.status(500).json({ error: e?.message });
    }
  });

  app.delete("/api/db/activity-logs/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await fsDeleteActivityLog(id);
      const activityLogs = await fsGetActivityLogs();
      res.json({ success: true, activityLogs });
    } catch (e: any) {
      res.status(500).json({ error: e?.message });
    }
  });

  // Settings endpoints
  app.get("/api/db/settings", async (req, res) => {
    try {
      const settings = await fsGetSettings();
      res.json(settings);
    } catch (e: any) {
      res.status(500).json({ error: e?.message });
    }
  });

  app.post("/api/db/settings", async (req, res) => {
    try {
      await fsSaveSettings(req.body);
      const settings = await fsGetSettings();
      res.json({ success: true, settings });
    } catch (e: any) {
      res.status(500).json({ error: e?.message });
    }
  });

  // Helper to call Gemini with retry and model fallbacks for high-demand 503/429 errors
  async function generateGeminiWithRetry(ai: GoogleGenAI, requestOptions: any) {
    const modelsToTry = [
      "gemini-3.6-flash",
      "gemini-flash-latest",
      "gemini-3.1-flash-lite"
    ];
    let lastError: any = null;

    for (const model of modelsToTry) {
      const modelConfig = { ...(requestOptions.config || {}) };
      if (model.includes("3.6") || model.includes("3.1")) {
        modelConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      } else {
        delete modelConfig.thinkingConfig;
      }
      modelConfig.temperature = 0.1;

      const mergedOptions = {
        ...requestOptions,
        config: modelConfig
      };

      const maxAttempts = 2;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          const response = await ai.models.generateContent({
            ...mergedOptions,
            model,
          });
          return { response, modelUsed: model };
        } catch (err: any) {
          lastError = err;
          const errStr = String(err?.message || err || "") + JSON.stringify(err || {});
          
          const isQuotaExhausted =
            errStr.includes("429") ||
            errStr.includes("RESOURCE_EXHAUSTED") ||
            errStr.includes("Quota exceeded");

          if (isQuotaExhausted) {
            console.log(`Gemini model ${model} rate-limited/quota exhausted. Trying next fallback model...`);
            break; // Immediately move to next fallback model
          }

          const isTransient =
            errStr.includes("503") ||
            errStr.includes("UNAVAILABLE") ||
            errStr.includes("high demand");

          if (isTransient && attempt < maxAttempts) {
            const backoffMs = attempt * 500;
            console.log(`Gemini ${model} busy (attempt ${attempt}/${maxAttempts}). Retrying in ${backoffMs}ms...`);
            await new Promise(res => setTimeout(res, backoffMs));
          } else {
            break;
          }
        }
      }
    }
    throw lastError;
  }

  // Common handler for Gemini 3.6 Flash Vision Multimodal OCR
  const handleGeminiMultimodalOcr = async (req: express.Request, res: express.Response) => {
    try {
      const { imageBase64, missingFieldKeys, allFieldKeys } = req.body;

      if (!imageBase64) {
        return res.status(400).json({ error: "Missing imageBase64 payload" });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        console.warn("[OCR API] GEMINI_API_KEY is not set on server.");
        return res.json({
          success: false,
          message: "GEMINI_API_KEY not configured",
          aiFields: {}
        });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build"
          }
        }
      });

      const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");

      const imagePart = {
        inlineData: {
          mimeType: "image/jpeg",
          data: cleanBase64
        }
      };

      const promptText = `SYSTEM DIRECTIVE

You are Gemini 3.6 Flash Vision operating in High-Precision Industrial Power Meter OCR Mode.

Use the full visual capabilities of Gemini 3.6 Flash Vision to analyze the uploaded energy monitoring SCADA image at high resolution.

Extract the exact numeric values for the energy parameters:
- Main Panel: Voltage (Vab), Current (A1), Active Power (kW), Frequency (Hz)
- Feeder Panels F1 through F12: Voltage (Vab), Current (A1), Active Power (kW), Energy (kWh)

Rules:
- Read every digit directly from the meter display images.
- If a value is unreadable or not present, return null for that field.
- Do not invent, guess, or hallucinate values.
- Return ONLY a raw structured JSON object mapping field key strings to extracted numbers.

Target Fields Requested:
${missingFieldKeys && missingFieldKeys.length > 0 ? `Specific missing fields needed: ${missingFieldKeys.join(', ')}` : 'Extract all 52 energy fields visible on the monitoring screen'}.

Example JSON output structure:
{"main_voltage_vab": 230.1, "main_current_a1": 135.2, "main_active_power_kw": 102.5, "main_frequency_hz": 60.0, "feeder_1_voltage_vab": 230.4, "feeder_1_current_a1": 45.2, "feeder_1_active_power_kw": 10.5, "feeder_1_energy_kwh": 12540.2}

Return purely valid JSON with no markdown formatting.`;

      const { response, modelUsed } = await generateGeminiWithRetry(ai, {
        contents: {
          parts: [
            imagePart,
            { text: promptText }
          ]
        },
        config: {
          responseMimeType: "application/json"
        }
      });

      const responseText = response.text || "{}";
      let parsedData: Record<string, number> = {};
      try {
        parsedData = JSON.parse(responseText);
      } catch (err) {
        console.error("[OCR API] Failed to parse JSON response from Gemini OCR", err, responseText);
      }

      console.log(`[OCR API Confirmation] Gemini 3.6 Flash Vision multimodal extraction complete. Model used: ${modelUsed}. Extracted ${Object.keys(parsedData).length} fields successfully.`);

      return res.json({
        success: true,
        aiFields: parsedData,
        engine: modelUsed
      });

    } catch (error: any) {
      console.error("[OCR API] Gemini Vision Extraction Error:", error?.message || error);
      return res.json({
        success: false,
        aiFields: {},
        error: error?.message || "AI OCR service error"
      });
    }
  };

  // Primary Server Endpoints for base64 Multimodal OCR
  app.post("/api/ocr", handleGeminiMultimodalOcr);
  app.post("/api/ocr/ai-fallback", handleGeminiMultimodalOcr);

  // ROI Level Gemini Fallback Endpoint (Supports single full aligned image OR crop array for speed)
  app.post("/api/ocr/roi-fallback", async (req, res) => {
    try {
      const { fullImageBase64, crops, fieldKeys } = req.body;

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        console.warn("GEMINI_API_KEY missing for ROI fallback");
        return res.json({ results: {} });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build"
          }
        }
      });

      // Fast Path 1: Single full aligned monitor image extraction
      if (fullImageBase64) {
        const cleanBase64 = fullImageBase64.replace(/^data:image\/\w+;base64,/, "");
        const imagePart = {
          inlineData: {
            mimeType: "image/jpeg",
            data: cleanBase64
          }
        };

        const targetKeys = fieldKeys || (crops ? crops.map((c: any) => c.fieldKey) : []);
        const promptText = `You are a high-precision digital power meter OCR reader for DOLE Philippines Energy Logging.
Analyze this industrial power meter display screen.
Extract the numerical reading values for the following fields:
${targetKeys.length > 0 ? targetKeys.join(', ') : 'Extract all Main Power and Feeder 1 through 12 fields (voltage, current, active power kw, frequency hz, energy kwh)'}.

Return a valid JSON object mapping each fieldKey (e.g. "main.voltage", "main.current", "main.kw", "main.hz", "feeder.01.voltage", "feeder.01.current", "feeder.01.kw", "feeder.01.kwh", "feeder.02.voltage", etc.) to its exact numeric string value (e.g. "230.4", "135.2", "60.0", "12540.2") or null if unreadable.
Rules:
- Read numbers directly from the display screen.
- Retain exact decimal precision and negative signs if present.
- Output purely the JSON object with key "results".
Format: {"results": {"main.voltage": "230.4", "main.current": "135.2", "feeder.01.voltage": "230.1", "feeder.01.current": "12.5"}}`;

        const { response } = await generateGeminiWithRetry(ai, {
          contents: {
            parts: [imagePart, { text: promptText }]
          },
          config: {
            responseMimeType: "application/json"
          }
        });

        const responseText = response.text || "{}";
        let parsedJson: any = {};
        try {
          parsedJson = JSON.parse(responseText);
        } catch (e) {
          console.error("Failed to parse Gemini full image JSON response", e);
        }

        const extractedDict = parsedJson.results || parsedJson || {};
        
        // Normalize keys (e.g., support both 'feeder.01.voltage' and 'feeder_1_voltage_vab')
        const normalizedResults: Record<string, string | null> = {};
        Object.keys(extractedDict).forEach(k => {
          const val = extractedDict[k];
          const valStr = (val !== null && val !== undefined) ? String(val) : null;
          normalizedResults[k] = valStr;

          // Convert 'feeder.01.voltage' <-> 'feeder_1_voltage_vab'
          if (k === 'main.voltage') normalizedResults['main_voltage_vab'] = valStr;
          if (k === 'main_voltage_vab') normalizedResults['main.voltage'] = valStr;
          if (k === 'main.current') normalizedResults['main_current_a1'] = valStr;
          if (k === 'main_current_a1') normalizedResults['main.current'] = valStr;
          if (k === 'main.kw') normalizedResults['main_active_power_kw'] = valStr;
          if (k === 'main_active_power_kw') normalizedResults['main.kw'] = valStr;
          if (k === 'main.hz') normalizedResults['main_frequency_hz'] = valStr;
          if (k === 'main_frequency_hz') normalizedResults['main.hz'] = valStr;

          const matchRoi = k.match(/^feeder\.(\d{2})\.(voltage|current|kw|kwh)$/);
          if (matchRoi) {
            const num = parseInt(matchRoi[1], 10);
            const m = matchRoi[2] === 'voltage' ? 'voltage_vab' : matchRoi[2] === 'current' ? 'current_a1' : matchRoi[2] === 'kw' ? 'active_power_kw' : 'energy_kwh';
            normalizedResults[`feeder_${num}_${m}`] = valStr;
          }

          const matchLegacy = k.match(/^feeder_(\d+)_(voltage_vab|current_a1|active_power_kw|energy_kwh)$/);
          if (matchLegacy) {
            const numStr = parseInt(matchLegacy[1], 10).toString().padStart(2, '0');
            const mRaw = matchLegacy[2];
            const m = mRaw === 'voltage_vab' ? 'voltage' : mRaw === 'current_a1' ? 'current' : mRaw === 'active_power_kw' ? 'kw' : 'kwh';
            normalizedResults[`feeder.${numStr}.${m}`] = valStr;
          }
        });

        return res.json({
          success: true,
          results: normalizedResults
        });
      }

      // Fast Path 2: Batch crop fallback for specific missing fields
      if (!crops || !Array.isArray(crops) || crops.length === 0) {
        return res.json({ results: {} });
      }

      const parts: any[] = [];
      crops.forEach((c: any) => {
        if (c.cropDataUrl) {
          const cleanBase64 = c.cropDataUrl.replace(/^data:image\/\w+;base64,/, "");
          parts.push({
            inlineData: {
              mimeType: "image/jpeg",
              data: cleanBase64
            }
          });
          parts.push({
            text: `Field Key: ${c.fieldKey}, Label: ${c.label}, Metric: ${c.metricType}, Expected Unit: ${c.unit}`
          });
        }
      });

      const promptText = `You are a high-precision digital power meter OCR reader.
Above are small cropped images of numerical meter displays with their corresponding field keys.
Extract ONLY the numerical value visible in each crop image.
Return a valid JSON object mapping each fieldKey to its exact extracted numeric string value (e.g. "230.4", "12.5", "0.0") or null if unreadable.
Rules:
- Do NOT invent or estimate missing values. If unreadable or blank, return null for that fieldKey.
- Retain decimals, negative signs, and leading zeroes if present.
Format: {"results": {"main.voltage": "230.4", "feeder.01.current": "12.5"}}`;

      parts.push({ text: promptText });

      const { response } = await generateGeminiWithRetry(ai, {
        contents: {
          parts
        },
        config: {
          responseMimeType: "application/json"
        }
      });

      const responseText = response.text || "{}";
      let parsedJson: any = {};
      try {
        parsedJson = JSON.parse(responseText);
      } catch (e) {
        console.error("Failed to parse Gemini ROI fallback JSON response", e);
      }

      return res.json({
        success: true,
        results: parsedJson.results || parsedJson || {}
      });

    } catch (err: any) {
      console.log("ROI crop Gemini fallback unavailable (Gemini quota limit reached or busy). Utilizing local OCR engine.");
      return res.json({ success: false, results: {}, error: "AI service temporarily at quota capacity" });
    }
  });

  // Vite middleware for development vs static build in production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
