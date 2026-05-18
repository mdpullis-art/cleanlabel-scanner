import { Router } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import { AnalyzePhotoBody } from "@workspace/api-zod";

const router = Router();

router.post("/analyze/photo", async (req, res) => {
  const parsed = AnalyzePhotoBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { imageBase64, mimeType, profile } = parsed.data;

  let profileContext = "";
  if (profile) {
    const parts: string[] = [];
    if (profile.conditions?.length)
      parts.push(`Health conditions: ${profile.conditions.join(", ")}`);
    if (profile.avoid?.length)
      parts.push(`Must avoid: ${profile.avoid.join(", ")}`);
    if (profile.allergies?.length)
      parts.push(`Allergies: ${profile.allergies.join(", ")}`);
    if (profile.diet) parts.push(`Diet: ${profile.diet}`);
    if (parts.length)
      profileContext = `\n\nUser health profile:\n${parts.join("\n")}`;
  }

  const systemPrompt = `You are a health ingredient analyst. Analyze the ingredients label in the provided image.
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

Scoring: Start at 100. Deduct points for harmful additives, artificial dyes, seed oils (canola, soybean, sunflower, corn, cottonseed), high-fructose corn syrup, MSG, preservatives (BHT, BHA, TBHQ), carrageenan, artificial sweeteners. Award points for whole food ingredients, short ingredient lists, organic markers.
Ratings: 80-100=Excellent, 60-79=Good, 40-59=Poor, 0-39=Bad.

If the image does not show an ingredient label, return: {"score":0,"rating":"Bad","productName":"No Label Detected","ingredients":[],"flagged":[],"summary":"No ingredient label was found in this image. Please photograph the ingredients list on the back or side of the product.","personalizedNotes":null}${profileContext}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5.1",
      max_completion_tokens: 1500,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: [
            {
              type: "image_url",
              image_url: {
                url: `data:${mimeType};base64,${imageBase64}`,
              },
            },
            {
              type: "text",
              text: "Analyze this ingredient label and return the JSON.",
            },
          ],
        },
      ],
    });

    const content = response.choices[0]?.message?.content ?? "";
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("No JSON in response");
    }
    const result = JSON.parse(jsonMatch[0]);
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Photo analysis failed");
    res.status(500).json({ error: "Analysis failed. Please try again." });
  }
});

export default router;
