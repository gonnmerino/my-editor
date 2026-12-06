const REQUEST_TIMEOUT_MS = 60000;
const MAX_OUTPUT_TOKENS = 1024;
const SCHEMA_KEYS = ['type', 'description', 'enum', 'required'];

export class ProviderError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const cleanSchema = (schema) => {
  const cleaned = {};
  for (const key of SCHEMA_KEYS) {
    if (schema[key] !== undefined) cleaned[key] = schema[key];
  }
  if (schema.properties) {
    cleaned.properties = Object.fromEntries(
      Object.entries(schema.properties).map(([name, value]) => [name, cleanSchema(value)]),
    );
  }
  if (schema.items) cleaned.items = cleanSchema(schema.items);
  return cleaned;
};

const toDeclaration = (tool) => {
  const declaration = { name: tool.name, description: tool.description };
  const properties = tool.inputSchema?.properties;
  if (properties && Object.keys(properties).length > 0) {
    declaration.parameters = cleanSchema(tool.inputSchema);
  }
  return declaration;
};

class GeminiSession {
  constructor(provider, system, tools, message) {
    this.provider = provider;
    this.system = system;
    this.declarations = tools.map(toDeclaration);
    this.contents = [{ role: 'user', parts: [{ text: message }] }];
  }

  async next(toolResults) {
    if (toolResults) {
      this.contents.push({
        role: 'user',
        parts: toolResults.map((result) => ({
          functionResponse: {
            name: result.name,
            ...(result.id ? { id: result.id } : {}),
            response: result.isError ? { error: result.text } : { result: result.text },
          },
        })),
      });
    }

    const data = await this.provider.generate({
      systemInstruction: { parts: [{ text: this.system }] },
      contents: this.contents,
      tools: [{ functionDeclarations: this.declarations }],
      toolConfig: { functionCallingConfig: { mode: 'AUTO' } },
      generationConfig: { maxOutputTokens: MAX_OUTPUT_TOKENS },
    });

    const candidate = data.candidates?.[0];
    if (!candidate?.content) {
      throw new ProviderError(502, `Respuesta vacía (finishReason: ${candidate?.finishReason ?? 'desconocido'})`);
    }

    const content = { ...candidate.content, role: 'model' };
    this.contents.push(content);
    const parts = content.parts ?? [];
    return {
      text: parts
        .filter((part) => part.text && !part.thought)
        .map((part) => part.text)
        .join(''),
      toolCalls: parts
        .filter((part) => part.functionCall)
        .map((part) => ({
          id: part.functionCall.id,
          name: part.functionCall.name,
          args: part.functionCall.args ?? {},
        })),
    };
  }
}

export class GeminiProvider {
  constructor({ apiKey, model, baseUrl }) {
    this.apiKey = apiKey;
    this.model = model;
    this.baseUrl = baseUrl || 'https://generativelanguage.googleapis.com';
  }

  isConfigured() {
    return Boolean(this.apiKey && this.model);
  }

  createSession({ system, tools, message }) {
    return new GeminiSession(this, system, tools, message);
  }

  async generate(body) {
    let response;
    try {
      response = await fetch(`${this.baseUrl}/v1beta/models/${this.model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.apiKey },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      throw new ProviderError(0, `No se pudo contactar a Gemini: ${error.message}`);
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new ProviderError(response.status, data.error?.message ?? `HTTP ${response.status}`);
    }
    return data;
  }
}
