import type { Request, Response } from 'express';
import { generateFoodAssistantResponse } from '../services/geminiService.js';
import { assistantChatSchema } from '../validators/schemas.js';

export async function chatWithFoodAssistant(req: Request, res: Response): Promise<void> {
  const parsed = assistantChatSchema.parse(req.body);
  const result = await generateFoodAssistantResponse(parsed);
  res.json({ success: true, data: result });
}
