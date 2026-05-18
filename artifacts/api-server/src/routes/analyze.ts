import { Router } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import { AnalyzePhotoBody } from "@workspace/api-zod";
import https from "https";

const router = Router();

function buildProfileContext(profile?: {
  conditions?: string[];
  avoid?: string[];
  allergies?: string[];
  diet?: string;
  symptoms?: string[];
  lifestyle?: Record<string, string>;
}): string {
  if (!profile) return "";
  const parts: string[] = [];
  const conditions = [...(profile.conditions ?? []), ...(profile.symptoms ?? [])];
  if (conditions.length) parts.push(`Health conditions/symptoms: ${conditions.join(", ")}`);
  if (profile.avoid?.length) parts.push(`Must avoid: ${profile.avoid.join(", ")}`);
  if (profile.allergies?.length) parts.push(`Allergies: ${profile.allergies.join(", ")}`);
  if (profile.diet) parts.push(`Diet: ${profile.diet}`);
  if (profile.lifestyle) {
    const ls = Object.entries(profile.lifestyle)
      .map(([k, v]) => `${k}: ${v}`)
      .join(", ");
    if (ls) parts.push(`Lifestyle: ${ls}`);
  }
  return parts.length ? `\n\nUser health profile:\n${parts.join("\n")}` : "";
}

const SHARED_JSON_SCHEMA = `{
  "score": <integer 0-100>,
  "rating": <"Excellent"|"Good"|"Poor"|"Bad">,
  "productName": <string>,
  "brand": <string, brand name or "">,
  "aiSays": <string, 2-3 specific sentences mentioning exact ingredient names, explain why this scores the way it does>,
  "ingredients": [{"name": <string>, "risk": <"low"|"moderate"|"high">, "reason": <string or null>}],
  "flagged": [<same structure, only high-risk or notably concerning ingredients>],
  "summary": <string, 1-2 sentences about overall health impact>,
  "personalizedNotes": <string or null, specific concerns for this user based on their profile>,
  "seedOils": {"present": <boolean>, "items": <string[], e.g. ["Canola Oil","Soybean Oil"]>},
  "processingProfile": {"level": <"Low"|"Moderate"|"High">, "score": <integer 0-100, 0=unprocessed 100=ultra-processed>},
  "additives": {"present": <boolean>, "items": <string[], list of artificial additives/preservatives found, empty if none>},
  "rawIngredients": <string, full ingredient list as plain text>,
  "alternative": {
    "productName": <string, a real specific healthier alternative product name>,
    "brand": <string>,
    "score": <integer 0-100, estimated score for the alternative>,
    "rating": <"Excellent"|"Good"|"Poor"|"Bad">,
    "aiSays": <string, 2-3 sentences explaining why this alternative is better>,
    "seedOils": {"present": <boolean>, "items": <string[]>},
    "processingProfile": {"level": <"Low"|"Moderate"|"High">, "score": <integer 0-100>},
    "additives": {"present": <boolean>, "items": <string[]>},
    "rawIngredients": <string, estimated or known ingredients for the alternative>
  }
}`;

const SCORE_SYSTEM_PROMPT = `You are a health ingredient analyst. Given a product name and ingredients, return ONLY a JSON object with this exact structure, no markdown, no explanation:
${SHARED_JSON_SCHEMA}

Scoring: Start at 100. Deduct for seed oils (canola, soybean, sunflower, corn, cottonseed, rapeseed), artificial dyes (Red 40, Yellow 5, etc.), high-fructose corn syrup, MSG, BHT/BHA/TBHQ, carrageenan, artificial sweeteners (sucralose, aspartame, acesulfame K). Award points for whole food ingredients, short ingredient lists, organic.
Ratings: 80-100=Excellent, 60-79=Good, 40-59=Poor, 0-39=Bad.
For the alternative, suggest a real well-known product that is a cleaner version of the same category.`;

const VISION_SYSTEM_PROMPT = `You are a health ingredient analyst. Analyze the ingredients label in the provided image.
Return ONLY a JSON object with this exact structure, no markdown, no explanation:
${SHARED_JSON_SCHEMA}

Scoring: Start at 100. Deduct for seed oils (canola, soybean, sunflower, corn, cottonseed, rapeseed), artificial dyes (Red 40, Yellow 5, etc.), high-fructose corn syrup, MSG, BHT/BHA/TBHQ, carrageenan, artificial sweeteners (sucralose, aspartame, acesulfame K). Award points for whole food ingredients, short ingredient lists, organic.
Ratings: 80-100=Excellent, 60-79=Good, 40-59=Poor, 0-39=Bad.
For the alternative, suggest a real well-known product that is a cleaner version of the same category.

If the image does not show an ingredient label, return: {"score":0,"rating":"Bad","productName":"No Label Detected","brand":"","aiSays":"No ingredient label was found in this image.","ingredients":[],"flagged":[],"summary":"Please photograph the ingredients list on the back or side of the product.","personalizedNotes":null,"seedOils":{"present":false,"items":[]},"processingProfile":{"level":"Low","score":0},"additives":{"present":false,"items":[]},"rawIngredients":"","alternative":{"productName":"","brand":"","score":0,"rating":"Good","aiSays":"","seedOils":{"present":false,"items":[]},"processingProfile":{"level":"Low","score":0},"additives":{"present":false,"items":[]},"rawIngredients":""}}`;

function fetchJson(url: string): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { "User-Agent": "CleanLabel/1.0" } }, (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          try {
            resolve(JSON.parse(data));
          } catch {
            reject(new Error("Invalid JSON from upstream"));
          }
        });
      })
      .on("error", reject);
  });
}

function extractJsonFromText(text: string): Record<string, unknown> {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("No JSON in AI response");
  return JSON.parse(match[0]);
}

// POST /api/analyze/photo
router.post("/analyze/photo", async (req, res) => {
  const parsed = AnalyzePhotoBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { imageBase64, mimeType, profile } = parsed.data;
  const profileContext = buildProfileContext(profile);

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 2500,
      messages: [
        { role: "system", content: VISION_SYSTEM_PROMPT + profileContext },
        {
          role: "user",
          content: [
            {
              type: "image_url",
              image_url: { url: `data:${mimeType};base64,${imageBase64}` },
            },
            { type: "text", text: "Analyze this ingredient label and return the JSON." },
          ],
        },
      ],
    });

    const content = response.choices[0]?.message?.content ?? "";
    const result = extractJsonFromText(content);
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Photo analysis failed");
    res.status(500).json({ error: "Analysis failed. Please try again." });
  }
});

// POST /api/analyze/barcode
router.post("/analyze/barcode", async (req, res) => {
  const { barcode, profile } = req.body as {
    barcode?: string;
    profile?: Record<string, unknown>;
  };

  if (!barcode || typeof barcode !== "string") {
    res.status(400).json({ error: "barcode is required" });
    return;
  }

  try {
    // Look up product on Open Food Facts
    const offData = await fetchJson(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=product_name,brands,ingredients_text,ingredients,image_url`
    );

    const offProduct = offData.product as Record<string, unknown> | undefined;
    const offStatus = offData.status as number | undefined;

    if (offStatus !== 1 || !offProduct) {
      res.status(404).json({
        error: "Product not found. Try scanning the ingredient label directly.",
      });
      return;
    }

    const brandName = String(offProduct.brands ?? "");
    const productTitle = String(offProduct.product_name ?? "");
    const productName: string =
      [brandName, productTitle].filter(Boolean).join(" — ") || "Unknown Product";

    // Prefer the structured ingredients list, fall back to raw text
    let ingredientsText: string;
    const structuredIngredients = offProduct.ingredients as
      | Array<{ text?: string; id?: string }>
      | undefined;

    if (structuredIngredients?.length) {
      ingredientsText = structuredIngredients
        .map((i) => i.text ?? i.id ?? "")
        .filter(Boolean)
        .join(", ");
    } else if (offProduct.ingredients_text) {
      ingredientsText = String(offProduct.ingredients_text);
    } else {
      res.status(404).json({
        error: "No ingredient data found for this product. Try photographing the label instead.",
      });
      return;
    }

    const profileContext = buildProfileContext(
      profile as Parameters<typeof buildProfileContext>[0]
    );

    const response = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 2500,
      messages: [
        { role: "system", content: SCORE_SYSTEM_PROMPT + profileContext },
        {
          role: "user",
          content: `Product: ${productName}\nIngredients: ${ingredientsText}\n\nAnalyze these ingredients and return the JSON with "productName" set to "${productTitle || productName}" and "brand" set to "${brandName}".`,
        },
      ],
    });

    const content = response.choices[0]?.message?.content ?? "";
    const result = extractJsonFromText(content);
    if (!result.productName || result.productName === "Unknown Product") {
      result.productName = productTitle || productName;
    }
    if (!result.brand) result.brand = brandName;
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Barcode analysis failed");
    if (err instanceof Error && err.message.includes("not found")) {
      res.status(404).json({ error: err.message });
    } else {
      res.status(500).json({ error: "Lookup failed. Please try again." });
    }
  }
});

export default router;
