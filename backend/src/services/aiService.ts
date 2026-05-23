import { Response } from 'express';
import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';
import axios from 'axios';
import * as cheerio from 'cheerio';
import { MessageRepository } from '../repositories/messageRepository';

// ─── Gemini Setup ───────────────────────────────────────────────────────────────
const geminiApiKey = process.env.GEMINI_API_KEY;
const genAI = geminiApiKey ? new GoogleGenerativeAI(geminiApiKey) : null;

const GEMINI_MODELS = [
  'gemini-2.0-flash',
  'gemini-1.5-flash',
  'gemini-1.5-flash-8b',
  'gemini-1.5-pro',
];

// ─── OpenAI Setup (secondary fallback) ──────────────────────────────────────────
const openaiApiKey = process.env.OPENAI_API_KEY;
const openaiBaseURL = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
const openai = openaiApiKey ? new OpenAI({ apiKey: openaiApiKey, baseURL: openaiBaseURL }) : null;

interface MessageHistoryItem {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export class AIService {
  static async streamChatResponse(params: {
    conversationId: string;
    userPrompt: string;
    history: MessageHistoryItem[];
    systemPrompt?: string;
    model?: string;
    res: Response;
  }) {
    const { conversationId, userPrompt, history, systemPrompt, model, res } = params;

    // Set headers for Server-Sent Events (SSE)
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    let fullAnswer = '';
    let answered = false;

    // ─── Strategy 1: Google Gemini (Primary) ──────────────────────────────────
    if (genAI && !answered) {
      for (const geminiModel of GEMINI_MODELS) {
        if (answered) break;
        try {
          answered = await this.streamWithGemini(
            geminiModel, userPrompt, history, systemPrompt, res,
            (chunk) => { fullAnswer += chunk; }
          );
          if (answered) break;
        } catch (geminiError: any) {
          const errMsg = geminiError?.message || String(geminiError);
          console.error(`[AI] Gemini model "${geminiModel}" failed: ${errMsg.substring(0, 200)}`);
          if (errMsg.includes('429') || errMsg.includes('quota') || errMsg.includes('Too Many Requests')) {
            console.log(`[AI] Rate limited on ${geminiModel}, trying next model...`);
            continue;
          }
          if (errMsg.includes('403') || errMsg.includes('PERMISSION_DENIED') || errMsg.includes('denied access')) {
            console.error('[AI] ❌ Gemini project access denied.');
            break;
          }
          continue;
        }
      }
    }

    // ─── Strategy 2: OpenAI (Secondary Fallback) ──────────────────────────────
    if (openai && !answered) {
      try {
        answered = await this.streamWithOpenAI(
          userPrompt, history, systemPrompt, model, res,
          (chunk) => { fullAnswer += chunk; }
        );
      } catch (openaiError: any) {
        console.error('[AI] OpenAI fallback also failed:', openaiError?.message || openaiError);
      }
    }

    // ─── Strategy 3: Web Search Fallback (Real data, no static responses) ─────
    if (!answered) {
      console.log('[AI] All cloud providers failed. Falling back to web search...');
      try {
        const webAnswer = await this.fetchWebAnswer(userPrompt);
        const words = webAnswer.split(/(\s+)/);
        for (const word of words) {
          fullAnswer += word;
          AIService.sendSSE(res, { text: word });
          await new Promise(resolve => setTimeout(resolve, word.trim().length > 5 ? 30 : 12));
        }
        answered = true;
      } catch (webErr: any) {
        console.error('[AI] Web search fallback failed:', webErr?.message);
      }
    }

    // ─── Strategy 4: Honest error message (never static fake answers) ─────────
    if (!answered) {
      const errorMsg = `I'm currently unable to process your request. All AI providers are unavailable (rate limited or misconfigured) and the web search also failed.\n\n**What you can do:**\n- Try again in a few minutes (Gemini free tier has per-minute limits)\n- Add a valid \`GEMINI_API_KEY\` or \`OPENAI_API_KEY\` in \`backend/.env\`\n- Get a free Gemini key at: https://aistudio.google.com/app/apikey`;
      const words = errorMsg.split(/(\s+)/);
      for (const word of words) {
        fullAnswer += word;
        AIService.sendSSE(res, { text: word });
        await new Promise(resolve => setTimeout(resolve, 10));
      }
    }

    // ─── Save to database & close SSE ─────────────────────────────────────────
    try {
      await MessageRepository.create({
        conversationId,
        role: 'assistant',
        content: fullAnswer
      });
    } catch (saveErr) {
      console.error('[AI] Failed to save assistant message:', saveErr);
    }

    AIService.sendSSE(res, { done: true });
    res.end();
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // Web Search Fallback — DuckDuckGo Instant Answer + Wikipedia scraping
  // ═══════════════════════════════════════════════════════════════════════════════
  private static async fetchWebAnswer(query: string): Promise<string> {
    const q = query.trim();

    // 1. Try DuckDuckGo Instant Answer API (no key needed)
    try {
      const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_html=1&skip_disambig=1`;
      const ddgRes = await axios.get(ddgUrl, { timeout: 8000, headers: { 'User-Agent': 'ManojAI/1.0' } });
      const data = ddgRes.data;

      let answer = '';

      // Abstract (best — full paragraph answer)
      if (data.AbstractText && data.AbstractText.length > 80) {
        answer += `## ${data.Heading || q}\n\n${data.AbstractText}\n\n`;
        if (data.AbstractSource) answer += `*Source: ${data.AbstractSource}*\n\n`;
      }

      // Answer (short direct answer like "42" for math questions)
      if (data.Answer && data.Answer.length > 0) {
        answer += `**Answer:** ${data.Answer}\n\n`;
      }

      // Definition
      if (data.Definition && data.Definition.length > 30) {
        answer += `**Definition:** ${data.Definition}\n`;
        if (data.DefinitionSource) answer += `*Source: ${data.DefinitionSource}*\n\n`;
      }

      // Related topics
      if (data.RelatedTopics && data.RelatedTopics.length > 0) {
        const topics = data.RelatedTopics
          .filter((t: any) => t.Text && t.Text.length > 20)
          .slice(0, 5);
        if (topics.length > 0) {
          answer += `\n### Related Information\n`;
          topics.forEach((t: any) => {
            answer += `- ${t.Text}\n`;
          });
        }
      }

      if (answer.trim().length > 100) {
        console.log('[AI] DuckDuckGo instant answer found.');
        return answer.trim();
      }
    } catch (ddgErr: any) {
      console.warn('[AI] DuckDuckGo failed:', ddgErr?.message);
    }

    // 2. Try Wikipedia API
    try {
      const wikiSearchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&format=json&srlimit=1`;
      const wikiSearch = await axios.get(wikiSearchUrl, { timeout: 8000, headers: { 'User-Agent': 'ManojAI/1.0' } });
      const searchResults = wikiSearch.data?.query?.search;

      if (searchResults && searchResults.length > 0) {
        const pageTitle = searchResults[0].title;
        const wikiSummaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(pageTitle)}`;
        const wikiSummary = await axios.get(wikiSummaryUrl, { timeout: 8000, headers: { 'User-Agent': 'ManojAI/1.0' } });
        const page = wikiSummary.data;

        if (page.extract && page.extract.length > 100) {
          let answer = `## ${page.title}\n\n${page.extract}\n\n`;
          if (page.content_urls?.desktop?.page) {
            answer += `*Source: [Wikipedia](${page.content_urls.desktop.page})*`;
          }
          console.log('[AI] Wikipedia answer found.');
          return answer;
        }
      }
    } catch (wikiErr: any) {
      console.warn('[AI] Wikipedia failed:', wikiErr?.message);
    }

    // 3. Try scraping DuckDuckGo HTML search results
    try {
      const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`;
      const searchRes = await axios.get(searchUrl, {
        timeout: 10000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html',
        }
      });

      const $ = cheerio.load(searchRes.data);
      const results: string[] = [];

      $('.result__snippet').each((i, el) => {
        if (i < 4) {
          const text = $(el).text().trim();
          if (text.length > 40) results.push(text);
        }
      });

      if (results.length > 0) {
        let answer = `## Search Results for: "${q}"\n\n`;
        results.forEach((r, i) => {
          answer += `**${i + 1}.** ${r}\n\n`;
        });
        console.log('[AI] DuckDuckGo HTML scrape found results.');
        return answer;
      }
    } catch (scrapeErr: any) {
      console.warn('[AI] DuckDuckGo HTML scrape failed:', scrapeErr?.message);
    }

    throw new Error('All web search methods exhausted');
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // Gemini Streaming Implementation
  // ═══════════════════════════════════════════════════════════════════════════════
  private static async streamWithGemini(
    modelName: string,
    userPrompt: string,
    history: MessageHistoryItem[],
    systemPrompt: string | undefined,
    res: Response,
    onChunk: (text: string) => void
  ): Promise<boolean> {
    if (!genAI) return false;

    console.log(`[AI] Querying Google Gemini (${modelName})...`);

    const systemInstruction = systemPrompt ||
      'You are Manoj AI, a helpful, advanced AI assistant. You provide detailed, accurate, and well-structured responses. Format all responses beautifully in Markdown with code blocks, tables, lists, and structured formatting where appropriate. Be thorough and informative.';

    const modelConfig: any = { model: modelName, systemInstruction };
    const geminiModel = genAI.getGenerativeModel(modelConfig);

    const geminiHistory: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
    for (const msg of history) {
      if (msg.role === 'system') continue;
      geminiHistory.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: msg.content }]
      });
    }

    const chat = geminiModel.startChat({ history: geminiHistory });
    const result = await chat.sendMessageStream(userPrompt);

    let gotContent = false;
    for await (const chunk of result.stream) {
      const text = chunk.text();
      if (text) {
        gotContent = true;
        onChunk(text);
        AIService.sendSSE(res, { text });
      }
    }

    if (gotContent) console.log(`[AI] Gemini (${modelName}) stream completed successfully.`);
    return gotContent;
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // OpenAI Streaming Implementation
  // ═══════════════════════════════════════════════════════════════════════════════
  private static async streamWithOpenAI(
    userPrompt: string,
    history: MessageHistoryItem[],
    systemPrompt: string | undefined,
    model: string | undefined,
    res: Response,
    onChunk: (text: string) => void
  ): Promise<boolean> {
    if (!openai) return false;

    const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [];
    messages.push({
      role: 'system',
      content: systemPrompt || 'You are Manoj AI, a helpful, advanced AI assistant. Format all responses beautifully in Markdown.'
    });
    history.forEach(item => {
      messages.push({ role: item.role as any, content: item.content });
    });
    messages.push({ role: 'user', content: userPrompt });

    let openAIModel = model || 'gpt-4o-mini';
    if (openAIModel === 'manoj-ai') openAIModel = 'gpt-4o-mini';
    else if (openAIModel === 'gpt-3.5-turbo') openAIModel = 'gpt-4o-mini';

    console.log(`[AI] Querying OpenAI (${openAIModel})...`);
    const stream = await openai.chat.completions.create({ model: openAIModel, messages, stream: true });

    let gotContent = false;
    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content || '';
      if (content) {
        gotContent = true;
        onChunk(content);
        AIService.sendSSE(res, { text: content });
      }
    }

    if (gotContent) console.log('[AI] OpenAI stream completed successfully.');
    return gotContent;
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // SSE Helper
  // ═══════════════════════════════════════════════════════════════════════════════
  private static sendSSE(res: Response, data: any) {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  }
}
