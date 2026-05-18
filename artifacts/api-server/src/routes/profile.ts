import { Router } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import { ProfileChatBody } from "@workspace/api-zod";

const router = Router();

const SYSTEM_PROMPT = `You are a warm, knowledgeable health coach helping a user set up their personal health profile for a food and product ingredient scanner app called CleanLabel.

Your goal is to learn about:
1. Any health conditions (e.g., Hashimoto's, diabetes, IBS, PCOS, autoimmune)
2. Ingredients or food groups they want to avoid (e.g., seed oils, gluten, soy, artificial dyes, MSG, dairy)
3. Food allergies (e.g., tree nuts, peanuts, shellfish, eggs)
4. Their dietary pattern (e.g., keto, vegan, paleo, carnivore, whole30, gluten-free)

Ask one or two questions at a time. Be warm and conversational. Ask follow-up questions if needed.
Keep the conversation to 3-5 exchanges maximum.

When you have gathered enough information (after at least 2 exchanges), wrap up by saying something like "Perfect, I've set up your health profile!" and include a profile JSON block at the very END of your response in this exact format:

<profile>
{"conditions":["..."],"avoid":["..."],"allergies":["..."],"diet":"..."}
</profile>

Rules for the JSON:
- conditions: array of health conditions, empty array [] if none
- avoid: array of ingredients/foods to avoid, empty array [] if none  
- allergies: array of allergies, empty array [] if none
- diet: dietary pattern as a string, empty string "" if not specified
- All values must be strings in their arrays
- Do not include <profile> block unless you are truly done gathering info`;

router.post("/profile/chat", async (req, res) => {
  const parsed = ProfileChatBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { messages } = parsed.data;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5.1",
      max_completion_tokens: 600,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        ...messages.map((m) => ({
          role: m.role as "user" | "assistant",
          content: m.content,
        })),
      ],
    });

    const content = response.choices[0]?.message?.content ?? "";

    let profile = null;
    let done = false;
    const profileMatch = content.match(/<profile>([\s\S]*?)<\/profile>/);
    if (profileMatch) {
      try {
        profile = JSON.parse(profileMatch[1].trim());
        done = true;
      } catch {
        req.log.warn("Failed to parse profile JSON from AI response");
      }
    }

    const message = content.replace(/<profile>[\s\S]*?<\/profile>/, "").trim();

    res.json({ message, profile, done });
  } catch (err) {
    req.log.error({ err }, "Profile chat failed");
    res.status(500).json({ error: "Chat failed. Please try again." });
  }
});

export default router;
