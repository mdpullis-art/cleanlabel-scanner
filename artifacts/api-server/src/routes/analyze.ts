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
}): string {
  if (!profile) return "";
  const parts: string[] = [];
  if (profile.conditions?.length)
    parts.push(`Health conditions: ${profile.conditions.join(", ")}`);
  if (profile.avoid?.length)
    parts.push(`Must avoid: ${profile.avoid.join(", ")}`);
  if (profile.allergies?.length)
    parts.push(`Allergies: ${profile.allergies.join(", ")}`);
  if (profile.diet) parts.push(`Diet: ${profile.diet}`);
  return parts.length ? `\n\nUser health profile:\n${parts.join("\n")}` : "";
}

const SCORE_SYSTEM_PROMPT = `You are a health ingredient analyst. Given a list of ingredients, return ONLY a JSON object with this exact structure, no markdown, no explanation:
{
  "score": <integer 0-100>,
  "rating": <"Excellent"|"Good"|"Poor"|"Bad">,
  "productName": <string>,
  "ingredients": [{"name": <string>, "risk": <"low"|"moderate"|"high">, "reason": <string or null>}],
  "flagged": [<same structure, only high-risk or notably concerning ingredients>],
  "summary": <string, 1-2 sentences about overall health impact>,
  "personalizedNotes": <string or null>
}

Scoring: Start at 100. Deduct for seed oils (canola, soybean, sunflower, corn, cottonseed), artificial dyes, high-fructose corn syrup, MSG, BHT/BHA/TBHQ, carrageenan, artificial sweeteners. Award points for whole food ingredients, short ingredient lists.
Ratings: 80-100=Excellent, 60-79=Good, 40-59=Poor, 0-39=Bad.`;

const VISION_SYSTEM_PROMPT = `You are a health ingredient analyst. Analyze the ingredients label in the provided image.
Return ONLY a JSON object with this exact structure, no markdown, no explanation:
{
  "score": <integer 0-100>,
  "rating": <"Excellent"|"Good"|"Poor"|"Bad">,
  "productName": <string, detected product name or "Unknown Product">,
  "ingredients": [{"name": <string>, "risk": <"low"|"moderate"|"high">, "reason": <string or null>}],
  "flagged": [<same structure, only high-risk or notably concerning ingredients>],
  "summary": <string, 1-2 sentences about overall health impact>,
  "personalizedNotes": <string or null, specific concerns for this user based on profile>
}

Scoring: Start at 100. Deduct for seed oils (canola, soybean, sunflower, corn, cottonseed), artificial dyes, high-fructose corn syrup, MSG, BHT/BHA/TBHQ, carrageenan, artificial sweeteners. Award points for whole food ingredients, short ingredient lists.
Ratings: 80-100=Excellent, 60-79=Good, 40-59=Poor, 0-39=Bad.

If the image does not show an ingredient label, return: {"score":0,"rating":"Bad","productName":"No Label Detected","ingredients":[],"flagged":[],"summary":"No ingredient label was found. Please photograph the ingredients list on the back or side of the product.","personalizedNotes":null}`;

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
      max_completion_tokens: 1500,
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
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=product_name,brands,ingredients_text,ingredients`
    );

    const offProduct = offData.product as Record<string, unknown> | undefined;
    const offStatus = offData.status as number | undefined;

    if (offStatus !== 1 || !offProduct) {
      res.status(404).json({
        error: "Product not found. Try scanning the ingredient label directly.",
      });
      return;
    }

    const productName: string =
      [offProduct.brands, offProduct.product_name].filter(Boolean).join(" — ") ||
      "Unknown Product";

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
      max_completion_tokens: 1500,
      messages: [
        { role: "system", content: SCORE_SYSTEM_PROMPT + profileContext },
        {
          role: "user",
          content: `Product: ${productName}\nIngredients: ${ingredientsText}\n\nAnalyze these ingredients and return the JSON with "productName" set to "${productName}".`,
        },
      ],
    });

    const content = response.choices[0]?.message?.content ?? "";
    const result = extractJsonFromText(content);
    // Make sure productName is always set from the lookup
    if (!result.productName || result.productName === "Unknown Product") {
      result.productName = productName;
    }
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
