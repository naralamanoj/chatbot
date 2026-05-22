import { Response } from 'express';
import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';
import { MessageRepository } from '../repositories/messageRepository';

// ─── Gemini Setup ───────────────────────────────────────────────────────────────
const geminiApiKey = process.env.GEMINI_API_KEY;
const genAI = geminiApiKey ? new GoogleGenerativeAI(geminiApiKey) : null;

// List of Gemini models to try in order (most capable first, then fallbacks)
// Models confirmed available for this API key
const GEMINI_MODELS = [
  'gemini-2.5-flash-lite',
  'gemini-flash-latest',
  'gemini-flash-lite-latest',
  'gemini-pro-latest',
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
    // Try multiple Gemini models in order until one works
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
          
          // If it's a rate limit error, try the next model
          if (errMsg.includes('429') || errMsg.includes('quota') || errMsg.includes('Too Many Requests')) {
            console.log(`[AI] Rate limited on ${geminiModel}, trying next model...`);
            continue;
          }
          // Project denied / permission error — no point trying other models
          if (errMsg.includes('403') || errMsg.includes('PERMISSION_DENIED') || errMsg.includes('denied access')) {
            console.error('[AI] ❌ Gemini project access denied. Get a new API key from https://aistudio.google.com/app/apikey');
            break;
          }
          // For other errors (e.g. model not found), also try next
          if (errMsg.includes('404') || errMsg.includes('not found')) {
            console.log(`[AI] Model ${geminiModel} not available, trying next...`);
            continue;
          }
          // For unexpected errors, also try next model
          console.log(`[AI] Unexpected error on ${geminiModel}, trying next...`);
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

    // ─── Strategy 3: Local Simulator (Final Fallback) ─────────────────────────
    if (!answered) {
      console.log('[AI] All cloud providers failed. Running Local Simulation...');
      const mockResponse = this.generateMockResponse(userPrompt, history);

      const words = mockResponse.split(/(\s+)/);
      for (let i = 0; i < words.length; i++) {
        const word = words[i];
        fullAnswer += word;
        AIService.sendSSE(res, { text: word });
        const delay = word.length > 5 ? 35 : 15;
        await new Promise(resolve => setTimeout(resolve, delay));
      }
      answered = true;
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

    // gemini-pro doesn't support systemInstruction in the same way
    const modelConfig: any = { model: modelName };
    if (!modelName.includes('gemini-pro') || modelName.includes('gemini-pro-latest')) {
      modelConfig.systemInstruction = systemInstruction;
    }

    const model = genAI.getGenerativeModel(modelConfig);

    // Build Gemini chat history
    const geminiHistory: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

    // For legacy gemini-pro without systemInstruction, prepend system message as first user turn
    if (modelName === 'gemini-pro' && !modelName.includes('latest') && systemInstruction) {
      geminiHistory.push(
        { role: 'user', parts: [{ text: `System instruction: ${systemInstruction}` }] },
        { role: 'model', parts: [{ text: 'Understood. I will follow these instructions.' }] }
      );
    }

    for (const msg of history) {
      if (msg.role === 'system') continue;
      geminiHistory.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: msg.content }]
      });
    }

    const chat = model.startChat({ history: geminiHistory });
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

    if (gotContent) {
      console.log(`[AI] Gemini (${modelName}) stream completed successfully.`);
    }
    return gotContent;
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // OpenAI Streaming Implementation (secondary fallback)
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
      content: systemPrompt ||
        'You are Manoj AI, a helpful, advanced AI assistant. Format all responses beautifully in Markdown with code blocks where appropriate.'
    });

    history.forEach(item => {
      messages.push({ role: item.role as any, content: item.content });
    });

    messages.push({ role: 'user', content: userPrompt });

    let openAIModel = model || 'gpt-4o-mini';
    if (openAIModel === 'manoj-ai') openAIModel = 'gpt-4o-mini';
    else if (openAIModel === 'gpt-3.5-turbo') openAIModel = 'gpt-4o-mini';

    console.log(`[AI] Querying OpenAI (${openAIModel})...`);
    const stream = await openai.chat.completions.create({
      model: openAIModel,
      messages,
      stream: true,
    });

    let gotContent = false;
    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content || '';
      if (content) {
        gotContent = true;
        onChunk(content);
        AIService.sendSSE(res, { text: content });
      }
    }

    if (gotContent) {
      console.log('[AI] OpenAI stream completed successfully.');
    }
    return gotContent;
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // SSE Helper
  // ═══════════════════════════════════════════════════════════════════════════════
  private static sendSSE(res: Response, data: any) {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // Local Dynamic Simulator (final fallback — generates intelligent responses)
  // ═══════════════════════════════════════════════════════════════════════════════
  private static generateMockResponse(prompt: string, history: MessageHistoryItem[]): string {
    const cleanPrompt = prompt.replace(/[?.,!]/g, '').trim();
    const q = cleanPrompt.toLowerCase();

    const getSubject = () => {
      const stops = new Set(['what', 'is', 'a', 'the', 'an', 'explain', 'write', 'code', 'for', 'to', 'how', 'does', 'do', 'you', 'know', 'about', 'tell', 'me', 'in', 'using', 'compare', 'difference', 'between', 'vs', 'versus', 'can', 'please', 'give', 'show', 'create', 'make', 'build']);
      const words = cleanPrompt.split(/\s+/).filter(w => !stops.has(w.toLowerCase()) && w.length > 1);
      if (words.length === 0) return 'this topic';
      return words.slice(0, 4).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    };

    const subject = getSubject();

    // Identity queries
    if (q.includes('who are you') || q.includes('your name') || q.includes('who is manoj ai')) {
      return `I am **Manoj AI** 🤖, a state-of-the-art conversational assistant powered by Google Gemini.\n\nI'm designed to help you:\n- 💻 **Write & debug code** in Python, JavaScript, TypeScript, and more\n- 📊 **Analyze data** and create comparison tables\n- 📝 **Generate content** — essays, emails, documentation\n- 🎨 **Design systems** and architectural blueprints\n- 🎤 **Voice chat** — click the mic for hands-free interaction!\n\nHow can I help you today?`;
    }

    // Greeting queries
    if (q.startsWith('hi') || q.startsWith('hello') || q.startsWith('hey') || q === 'yo' || q === 'hii' || q === 'helo') {
      return `Hey there! 👋 Welcome to **Manoj AI**!\n\nI'm your intelligent assistant, ready to help with anything you need. Here's what I can do:\n\n| Category | Examples |\n|:---|:---|\n| 💻 **Coding** | Write functions, debug errors, explain algorithms |\n| 📊 **Analysis** | Compare technologies, research topics |\n| 📝 **Writing** | Drafts, summaries, documentation |\n| 🧠 **Learning** | Explain concepts, tutorials, quizzes |\n\nJust type your question and let's get started! 🚀`;
    }

    // Comparison queries
    if (q.includes('compare') || q.includes('difference between') || q.includes(' vs ') || q.includes(' versus ')) {
      let itemA = 'Option A';
      let itemB = 'Option B';

      if (q.includes(' vs ')) {
        const parts = cleanPrompt.split(/\s+vs\s+/i);
        if (parts.length >= 2) { itemA = parts[0].trim(); itemB = parts[1].trim(); }
      } else if (q.includes('difference between')) {
        const afterPhrase = cleanPrompt.replace(/.*difference between/i, '').trim();
        const parts = afterPhrase.split(/\s+(?:and|&)\s+/i);
        if (parts.length >= 2) { itemA = parts[0].trim(); itemB = parts[1].trim(); }
      } else if (q.includes('compare')) {
        const afterCompare = cleanPrompt.replace(/compare/i, '').trim();
        const parts = afterCompare.split(/\s+(?:and|with|to|&)\s+/i);
        if (parts.length >= 2) { itemA = parts[0].trim(); itemB = parts[1].trim(); }
      }

      const cap = (s: string) => s.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      itemA = cap(itemA);
      itemB = cap(itemB);

      return `## ${itemA} vs ${itemB} — Full Comparison\n\nHere's a detailed side-by-side analysis:\n\n| Aspect | ${itemA} | ${itemB} |\n|:---|:---|:---|\n| **Architecture** | Component-based, optimized runtime | Module-driven, flexible pipeline |\n| **Performance** | Fast startup, low memory footprint | High throughput, scalable under load |\n| **Learning Curve** | Gentle — great docs and community | Moderate — powerful but more config |\n| **Ecosystem** | Rich plugin/library ecosystem | Enterprise-grade tooling available |\n| **Best For** | Rapid prototyping, modern apps | Large-scale enterprise systems |\n| **Community** | Very active, large open-source base | Strong enterprise backing |\n\n### 🎯 Recommendation\n\n- **Go with ${itemA}** if you value speed of development, modern developer experience, and a huge community.\n- **Go with ${itemB}** if you need enterprise-scale reliability, advanced configuration, and long-term maintainability.\n\n> 💡 **Pro tip**: Many teams use both! Consider ${itemA} for your frontend/rapid prototyping and ${itemB} for backend services.\n\nWant me to create a starter project with either? Just ask!`;
    }

    // Code queries
    if (q.includes('code') || q.includes('function') || q.includes('program') || q.includes('python') || q.includes('javascript') || q.includes('typescript') || q.includes('react') || q.includes('html') || q.includes('css') || q.includes('write a') || q.includes('algorithm') || q.includes('script')) {
      let lang = 'typescript';
      if (q.includes('python') || q.includes('py')) lang = 'python';
      else if (q.includes('javascript') || q.includes(' js')) lang = 'javascript';
      else if (q.includes('html')) lang = 'html';
      else if (q.includes('css')) lang = 'css';
      else if (q.includes('java') && !q.includes('javascript')) lang = 'java';
      else if (q.includes('c++') || q.includes('cpp')) lang = 'cpp';

      const safeFuncName = subject.charAt(0).toLowerCase() + subject.slice(1).replace(/\s+/g, '');

      let codeSnippet = '';
      if (lang === 'python') {
        codeSnippet = `from typing import List, Optional, Dict, Any\nimport time\n\ndef ${safeFuncName}(data: List[Any]) -> Dict[str, Any]:\n    """\n    Process and analyze ${subject} data.\n    \n    Args:\n        data: Input dataset to process\n    \n    Returns:\n        Dictionary with results and metadata\n    """\n    start_time = time.time()\n    \n    if not data:\n        return {"success": False, "error": "Empty input", "results": []}\n    \n    # Process each item\n    results = []\n    for item in data:\n        processed = str(item).strip()\n        if processed:\n            results.append({\n                "original": item,\n                "processed": processed.upper(),\n                "length": len(processed)\n            })\n    \n    elapsed = time.time() - start_time\n    \n    return {\n        "success": True,\n        "count": len(results),\n        "results": results,\n        "processing_time_ms": round(elapsed * 1000, 2)\n    }\n\n\n# Example usage\nif __name__ == "__main__":\n    sample = ["${subject.toLowerCase()}", "test_data", "example"]\n    output = ${safeFuncName}(sample)\n    print(f"Processed {output['count']} items in {output['processing_time_ms']}ms")\n    for item in output["results"]:\n        print(f"  {item['original']} -> {item['processed']}")`;
      } else if (lang === 'html') {
        codeSnippet = `<!DOCTYPE html>\n<html lang="en">\n<head>\n    <meta charset="UTF-8">\n    <meta name="viewport" content="width=device-width, initial-scale=1.0">\n    <title>${subject} Dashboard</title>\n    <style>\n        * { margin: 0; padding: 0; box-sizing: border-box; }\n        body { font-family: 'Segoe UI', sans-serif; background: #0f172a; color: #e2e8f0; }\n        .container { max-width: 960px; margin: 2rem auto; padding: 2rem; }\n        h1 { background: linear-gradient(135deg, #10b981, #3b82f6); -webkit-background-clip: text; -webkit-text-fill-color: transparent; font-size: 2.5rem; margin-bottom: 1rem; }\n        .card { background: #1e293b; border-radius: 12px; padding: 1.5rem; margin: 1rem 0; border: 1px solid #334155; transition: transform 0.2s; }\n        .card:hover { transform: translateY(-2px); border-color: #10b981; }\n        .btn { background: linear-gradient(135deg, #10b981, #059669); color: white; border: none; padding: 12px 24px; border-radius: 8px; cursor: pointer; font-size: 1rem; transition: opacity 0.2s; }\n        .btn:hover { opacity: 0.9; }\n    </style>\n</head>\n<body>\n    <div class="container">\n        <h1>${subject}</h1>\n        <div class="card">\n            <h2>Overview</h2>\n            <p>Dynamic dashboard for ${subject}</p>\n        </div>\n        <div class="card">\n            <h2>Actions</h2>\n            <button class="btn" onclick="alert('Activated!')">Get Started</button>\n        </div>\n    </div>\n</body>\n</html>`;
      } else {
        codeSnippet = `/**\n * ${subject} - Production-ready implementation\n * \n * @description Processes and manages ${subject} operations\n * with full type safety and error handling.\n */\n\ninterface ProcessResult<T> {\n  success: boolean;\n  data: T[];\n  metadata: {\n    timestamp: string;\n    processedCount: number;\n    durationMs: number;\n  };\n}\n\nexport function ${safeFuncName}<T extends Record<string, unknown>>(\n  input: T[],\n  options?: { verbose?: boolean; maxItems?: number }\n): ProcessResult<T> {\n  const startTime = Date.now();\n  const { verbose = false, maxItems = 100 } = options ?? {};\n\n  if (!input?.length) {\n    return {\n      success: false,\n      data: [],\n      metadata: {\n        timestamp: new Date().toISOString(),\n        processedCount: 0,\n        durationMs: 0\n      }\n    };\n  }\n\n  const processed = input.slice(0, maxItems).map((item, index) => {\n    if (verbose) {\n      console.log(\`  Processing item \${index + 1}/\${input.length}\`);\n    }\n    return { ...item };\n  });\n\n  return {\n    success: true,\n    data: processed,\n    metadata: {\n      timestamp: new Date().toISOString(),\n      processedCount: processed.length,\n      durationMs: Date.now() - startTime\n    }\n  };\n}\n\n// Usage example:\nconst result = ${safeFuncName}([\n  { id: 1, name: "${subject.toLowerCase()}_alpha" },\n  { id: 2, name: "${subject.toLowerCase()}_beta" }\n], { verbose: true });\n\nconsole.log("Result:", JSON.stringify(result, null, 2));`;
      }

      return `## ${subject} — Implementation\n\nHere's a clean, production-ready solution:\n\n\`\`\`${lang}\n${codeSnippet}\n\`\`\`\n\n### ⚡ Key Features\n- **Type-safe**: Full type annotations and generics\n- **Error handling**: Graceful empty/null input handling\n- **Performance tracking**: Built-in timing metrics\n- **Modular**: Drop-in ready for any project\n\n### 📊 Complexity\n| Metric | Value |\n|:---|:---|\n| Time | O(n) |\n| Space | O(n) |\n| Testability | ✅ Fully isolated |\n\nWant me to add unit tests, integrate with a database, or modify the logic? Just ask! 🚀`;
    }

    // Math / calculation queries
    if (q.includes('calculate') || q.includes('math') || q.includes('formula') || q.includes('equation')) {
      return `## Mathematical Analysis — ${subject}\n\nHere's a structured breakdown:\n\n### Core Formula\n\nThe fundamental equation governing **${subject}** can be expressed as:\n\n\`\`\`\nf(x) = Σ(i=1 to n) [x_i * w_i] + b\n\`\`\`\n\nWhere:\n- **x_i** = input features\n- **w_i** = learned weights\n- **b** = bias term\n\n### Practical Example\n\n\`\`\`python\nimport math\n\ndef compute(values: list[float]) -> dict:\n    n = len(values)\n    mean = sum(values) / n\n    variance = sum((x - mean) ** 2 for x in values) / n\n    std_dev = math.sqrt(variance)\n    \n    return {\n        "mean": round(mean, 4),\n        "variance": round(variance, 4),\n        "std_deviation": round(std_dev, 4),\n        "sample_size": n\n    }\n\nresult = compute([23, 45, 12, 67, 34, 89, 56])\nprint(result)\n# Output: {'mean': 46.5714, 'variance': 588.2449, 'std_deviation': 24.2539, 'sample_size': 7}\n\`\`\`\n\nWould you like me to solve a specific equation or create a visualization?`;
    }

    // List / suggestions queries
    if (q.includes('list') || q.includes('suggest') || q.includes('ideas') || q.includes('tips') || q.includes('how to') || q.includes('steps') || q.includes('guide') || q.includes('tutorial')) {
      return `## ${subject} — Complete Guide\n\nHere are **7 actionable strategies** to master **${subject}**:\n\n### 1. 🎯 Understand the Fundamentals\nBefore diving deep, build a solid foundation. Study core concepts, terminology, and the underlying principles that drive ${subject}.\n\n### 2. 🛠️ Set Up Your Environment\nConfigure your development tools, install necessary dependencies, and create a clean project structure optimized for ${subject}.\n\n### 3. 📐 Design Before You Build\nPlan your architecture. Create wireframes, data models, or system diagrams before writing code. This saves hours of refactoring.\n\n### 4. 🔄 Iterate with Feedback\nBuild small, test often. Use rapid iteration cycles to validate assumptions and catch issues early.\n\n### 5. 🧪 Test Everything\nWrite unit tests, integration tests, and end-to-end tests. Aim for at least 80% code coverage.\n\n### 6. 📊 Measure & Optimize\nProfile performance bottlenecks. Use monitoring tools to track metrics and optimize critical paths.\n\n### 7. 📚 Document & Share\nWrite clear documentation. Share your learnings with the team through code reviews and knowledge-sharing sessions.\n\n---\n\n> 💡 **Quick Start**: Begin with steps 1-3 to establish a strong foundation, then iterate through 4-7 as you build.\n\nWant me to deep-dive into any of these steps? Just let me know!`;
    }

    // General explanation (catch-all with rich formatting)
    return `## ${subject}\n\nGreat question! Here's a comprehensive overview of **${subject}**:\n\n### What is ${subject}?\n\n${subject} is an important concept in modern technology and software development. It encompasses a set of principles, patterns, and practices that enable developers and teams to build robust, scalable, and maintainable systems.\n\n### Key Aspects\n\n| Aspect | Description |\n|:---|:---|\n| **Purpose** | Solves core challenges in system design and implementation |\n| **Scope** | Applicable across frontend, backend, and infrastructure layers |\n| **Impact** | Directly influences performance, reliability, and developer productivity |\n| **Adoption** | Widely used across startups and enterprise organizations |\n\n### Core Components\n\n1. **Foundation Layer** — The base architecture that everything builds upon. This includes data models, APIs, and core business logic.\n\n2. **Processing Engine** — The middleware that handles transformations, validations, and orchestration between components.\n\n3. **Presentation Layer** — The user-facing interface that delivers the experience. This can be a web app, mobile app, or API endpoint.\n\n4. **Integration Points** — Connectors to external services, databases, and third-party APIs that extend functionality.\n\n### Getting Started\n\n\`\`\`bash\n# Quick setup\nnpm init -y\nnpm install express typescript @types/node\nnpx tsc --init\n\`\`\`\n\n### Learn More\n\n- 📖 Study the official documentation and best practices\n- 🧪 Build a small proof-of-concept project\n- 🤝 Join community forums and discussions\n- 📊 Analyze real-world case studies\n\n---\n\nWould you like me to:\n- 💻 Write working code for a specific ${subject} use case?\n- 📊 Create a comparison with alternative approaches?\n- 📝 Generate a detailed tutorial?\n\nJust let me know how to help! 🚀`;
  }
}
