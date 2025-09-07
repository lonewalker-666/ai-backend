# GPT Clone Backend

A production-ready TypeScript backend service that powers a GPT-clone application with chat history, AI integration, and streaming support.

## Features

- 🚀 **Production-ready**: Built with Fastify, TypeScript, and comprehensive error handling
- 💬 **Chat Management**: Create, list, retrieve, and delete chat conversations
- 🤖 **AI Integration**: OpenAI-compatible client for `gpt-oss:20b` model
- 📡 **Streaming Support**: Server-Sent Events (SSE) for real-time responses
- 🔒 **Security**: Rate limiting, CORS, Helmet, input validation
- 📊 **Structured Output**: Strict JSON schema for UI rendering (text, tables, code blocks)
- 🗄️ **Database**: Prisma ORM with SQLite (dev) and PostgreSQL (production) support
- 📖 **API Documentation**: Auto-generated OpenAPI/Swagger documentation
- ✅ **Testing**: Comprehensive test suite with Vitest
- 🎯 **Token Management**: Context window and token counting for optimal performance

## Quick Start

### Prerequisites

- Node.js 20+
- npm or yarn

### Installation

1. Clone and install dependencies:
```bash
git clone <repository-url>
cd gpt-clone-backend
npm install
```

2. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration
```

3. Set up the database:
```bash
npm run generate
npm run migrate:dev
```

4. Start development server:
```bash
npm run dev
```

The server will be available at `http://localhost:3000`

## Environment Variables

```bash
# Database
DATABASE_URL="file:./dev.db"  # SQLite for dev
# DATABASE_URL="postgresql://user:pass@localhost:5432/gptclone"  # PostgreSQL for prod

# AI Service
AI_API_KEY="no-key"
OLLAMA_BASE_URL="http://localhost:11434"

# Server
NODE_ENV="development"
PORT="8000"
CORS_ORIGIN="http://localhost:3000"
LOG_LEVEL="info"
LOG_PROMPTS="false"  # Set to "true" to log prompts (development only)
```

## API Endpoints

### Base URL: `/api`

### 1. Create New Chat
```http
POST /api/chats
Content-Type: application/json

{
  "title": "My Chat"  // optional
}

Response:
{
  "chatId": "clx123...",
  "title": "My Chat",
  "createdAt": "2024-01-01T00:00:00.000Z"
}
```

### 2. List Chats
```http
GET /api/chats?limit=20&cursor=clx123...

Response:
{
  "items": [
    {
      "id": "clx123...",
      "title": "My Chat",
      "updatedAt": "2024-01-01T00:00:00.000Z",
      "lastMessage": "Hello, how can I help you?"
    }
  ],
  "nextCursor": "clx456..."
}
```

### 3. Get Chat Messages
```http
GET /api/chats/:chatId/messages?limit=50&cursor=msg123...

Response:
{
  "items": [
    {
      "id": "msg123...",
      "chatId": "clx123...",
      "role": "user",
      "content": {...},
      "rawText": "Hello!",
      "tokensIn": 5,
      "tokensOut": 0,
      "createdAt": "2024-01-01T00:00:00.000Z"
    }
  ],
  "nextCursor": "msg456..."
}
```

### 4. Ask AI
```http
POST /api/chats/:chatId/ask
Content-Type: application/json

{
  "prompt": "Explain TypeScript interfaces",
  "temperature": 0.7,
  "response_length": 512,
  "max_tokens": 1024,
  "context_window": 8192,
  "stream": false,
  "system": "You are a helpful programming tutor"  // optional
}

Response (JSON):
{
  "meta": {
    "model": "gpt-oss:20b",
    "temperature": 0.7,
    "response_length": 512,
    "timestamp": "2024-01-01T00:00:00.000Z",
    "title_suggestion": "TypeScript Interfaces"
  },
  "blocks": [
    {
      "type": "text",
      "content": "TypeScript interfaces define the shape of objects..."
    },
    {
      "type": "code",
      "language": "typescript",
      "filename": "interface-example.ts",
      "code": "interface User {\n  id: number;\n  name: string;\n}"
    },
    {
      "type": "table",
      "columns": ["Feature", "Description"],
      "rows": [["Optional Properties", "Use ? to make properties optional"]],
      "caption": "Interface Features"
    }
  ],
  "citations": [],
  "usage": {
    "prompt_tokens": 25,
    "completion_tokens": 150,
    "total_tokens": 175
  }
}

Response (Streaming):
Content-Type: text/event-stream

event: chunk
data: {"deltaText": "TypeScript"}

event: chunk  
data: {"deltaText": " interfaces"}

event: result
data: {... full JSON response ...}
```

### 5. Delete Chat
```http
DELETE /api/chats/:chatId

Response:
{
  "ok": true
}
```

### 6. Health Check
```http
GET /health

Response:
{
  "status": "ok"
}
```

## Frontend Integration Examples

### Standard JSON Request
```javascript
const response = await fetch('/api/chats/clx123.../ask', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    prompt: 'What is TypeScript?',
    temperature: 0.7,
    stream: false
  })
});

const result = await response.json();
console.log(result.blocks); // Render blocks by type
```

### Server-Sent Events (Streaming)
```javascript
const response = await fetch('/api/chats/clx123.../ask', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    prompt: 'Explain async/await',
    temperature: 0.7,
    stream: true
  })
});

const eventSource = new EventSource(response.url);

eventSource.addEventListener('chunk', (event) => {
  const data = JSON.parse(event.data);
  if (data.deltaText) {
    // Append to current text block
    appendToCurrentMessage(data.deltaText);
  }
});

eventSource.addEventListener('result', (event) => {
  const finalResult = JSON.parse(event.data);
  // Replace streaming text with final structured blocks
  renderFinalResult(finalResult);
  eventSource.close();
});
```

## Output Schema

The AI always returns structured JSON with these block types:

- **text**: Markdown-compatible conversational text
- **table**: Structured data with columns and rows
- **code**: Syntax-highlighted code with language and filename

### Rendering Guide

```typescript
function renderBlock(block: Block) {
  switch (block.type) {
    case 'text':
      return <ReactMarkdown>{block.content}</ReactMarkdown>;
      
    case 'code':
      return (
        <CodeBlock 
          language={block.language}
          filename={block.filename}
          code={block.code}
        />
      );
      
    case 'table':
      return (
        <table>
          <thead>
            <tr>
              {block.columns.map(col => <th key={col}>{col}</th>)}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => <td key={j}>{cell}</td>)}
              </tr>
            ))}
          </tbody>
          {block.caption && <caption>{block.caption}</caption>}
        </table>
      );
  }
}
```

## Scripts

```bash
npm run dev          # Start development server with hot reload
npm run build        # Build for production
npm run start        # Start production server
npm run test         # Run test suite
npm run test:watch   # Run tests in watch mode
npm run migrate      # Run database migrations (production)
npm run migrate:dev  # Run database migrations (development)
npm run generate     # Generate Prisma client
npm run lint         # Run ESLint
npm run format       # Format code with Prettier
```

## Ollama Integration

This backend is specifically designed to work with Ollama for local AI model inference. Here are the key integration details:

### Ollama API Usage

The backend communicates with Ollama using its REST API:
- **Chat endpoint**: `POST /api/chat` for completions
- **Streaming**: Native streaming support via Ollama's streaming API
- **JSON format**: Enforced JSON output using Ollama's format parameter
- **Model management**: Automatic model availability checking

### Supported Features

✅ **JSON-only responses** - Uses Ollama's `format: "json"` parameter
✅ **Streaming support** - Real-time response streaming via SSE
✅ **Temperature control** - Full temperature range support (0.0-1.0)
✅ **Token limiting** - Max token control via `num_predict` parameter
✅ **Model switching** - Easy model switching via environment variables
✅ **Health checks** - Ollama service and model availability monitoring

### Configuration

Update your `.env` file:
```bash
OLLAMA_BASE_URL="http://localhost:11434"  # Default Ollama URL
OLLAMA_MODEL="gpt-oss:20b"                # Your specific model
```

### Model Requirements

Your Ollama model should:
- Support JSON format responses (most modern models do)
- Handle structured prompts for consistent output
- Be available locally via `ollama list`

### Troubleshooting

**Ollama not responding?**
```bash
# Check if Ollama is running
curl http://localhost:11434/api/tags

# Start Ollama if needed
ollama serve

# Verify your model is available
ollama list
```

**Model not found?**
```bash
# Pull your specific model
ollama pull gpt-oss:20b

# Or use a different model name in .env
OLLAMA_MODEL="llama2:13b"
```

## API Documentation

Interactive API documentation is available at `/docs` when the server is running.

The OpenAPI specification is available at `/documentation/json`.

## Architecture

```
src/
├── config/           # Environment and constants
├── db/              # Prisma client and schema
├── ai/              # AI client, prompts, token counting  
├── routes/          # API route handlers
├── schemas/         # Zod validation schemas
├── services/        # Business logic layer
├── utils/           # Utilities (SSE, errors)
└── index.ts         # Server setup and startup
```

## Testing

Run the comprehensive test suite:

```bash
npm test              # Run all tests
npm run test:watch    # Watch mode for development
```

Tests cover:
- Schema validation edge cases
- Token counting and context trimming
- API endpoint integration
- Error handling scenarios

## Contributing

1. Follow the existing code style (ESLint + Prettier)
2. Add tests for new features
3. Update documentation as needed
4. Ensure all tests pass before submitting

## License

MIT License