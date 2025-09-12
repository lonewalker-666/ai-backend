/**
 * Transform raw GPT-OSS:20b response to structured ChatResponse format
 */

import { outputSchema, OutputSchema } from "../schemas/output.js";


const CONSTANTS = {
  MODEL: 'gpt-oss:20b'
};

function parseMarkdownTable(text: string) {
    // Replace <br> and <br/> (case-insensitive) with real newlines
  const normalized = text
    .replace(/<br\s*\/?>/gi, '\n')
    .trim();

  const lines = normalized.split('\n').map(l => l.trim()).filter(l => l !== '');
  if (lines.length < 2) return null;

  // find the first line that *looks* like a table header
  let start = lines.findIndex(l => l.includes('|'));
  if (start === -1 || start + 1 >= lines.length) return null;

  const headerLine = lines[start];
  const separatorLine = lines[start + 1];

  // optionally enforce markdown table separator pattern
  const looksLikeSeparator =
    /^\s*\|?\s*:?-{3,}(:?\s*\|[:\- ]+)*\|?\s*$/.test(separatorLine);

  if (!headerLine.includes('|') || (!separatorLine.includes('|') && !looksLikeSeparator)) {
    return null;
  }

  const columns = headerLine.split('|').map(s => s.trim()).filter(Boolean);

  const rows: string[][] = [];
  for (let i = start + 2; i < lines.length; i++) {
    if (!lines[i].includes('|')) break; // stop when table ends
    const row = lines[i].split('|').map(s => s.trim()).filter(Boolean);
    if (row.length) rows.push(row);
  }

  return columns.length && rows.length ? { columns, rows } : null;
}


/**
 * Parse code blocks from text
 */
function parseCodeBlocks(text:string) {
  const codeBlockRegex = /```(\w+)?\s*(?:\n)?([\s\S]*?)```/g;
  const blocks = [];
  let match;

  while ((match = codeBlockRegex.exec(text)) !== null) {
    const language = match[1] || 'text';
    const code = match[2].trim();
    
    // Try to extract filename from first line of code if it looks like a comment
    let filename;
    const firstLine = code.split('\n')[0];
    
    // Check for filename patterns in comments
    const filenamePatterns = [
      /^\/\/\s*(.+\.\w+)/, // // filename.ext
      /^#\s*(.+\.\w+)/, // # filename.ext
      /^\/\*\s*(.+\.\w+)/, // /* filename.ext
    ];
    
    for (const pattern of filenamePatterns) {
      const filenameMatch = firstLine.match(pattern);
      if (filenameMatch) {
        filename = filenameMatch[1];
        break;
      }
    }

    blocks.push({
      type: 'code',
      language,
      code,
      ...(filename && { filename }),
      startIndex: match.index,
      endIndex: match.index + match[0].length
    });
  }

  return blocks;
}

/**
 * Extract URLs that might be citations
 */
function extractCitations(text:string) {
  const urlRegex = /https?:\/\/[^\s)]+/g;
  const citations: { url: string; label?: string }[] = [];
  const urls = [...new Set(text.match(urlRegex) || [])]; // Remove duplicates

  urls.forEach(url => {
    // Try to find context around the URL for a label
    const urlIndex = text.indexOf(url);
    const contextBefore = text.substring(Math.max(0, urlIndex - 50), urlIndex).trim();
    const contextAfter = text.substring(urlIndex + url.length, urlIndex + url.length + 50).trim();
    
    // Look for patterns like "Source: URL" or "[Label](URL)" or "See: URL"
    let label;
    const labelPatterns = [
      /(?:source|ref|reference|see|link):\s*$/i,
      /\[([^\]]+)\]\s*$/,
      /([^.!?]*?)\s*[-–—]\s*$/
    ];

    for (const pattern of labelPatterns) {
      const match = contextBefore.match(pattern);
      if (match) {
        label = match[1] || match[0].replace(/[:[\]]/g, '').trim();
        break;
      }
    }

    citations.push({
      url,
      ...(label && { label })
    });
  });

  return citations;
}

/**
 * Generate a title suggestion from the content
 */
function generateTitleSuggestion(text:string) {
  // Clean the text
  const cleaned = text.replace(/[#*`]/g, '').trim();
  
  // Try to find the first meaningful sentence
  const sentences = cleaned.split(/[.!?]+/).filter(s => s.trim().length > 10);
  
  if (sentences.length > 0) {
    let title = sentences[0].trim();
    
    // Limit length and clean up
    if (title.length > 60) {
      title = title.substring(0, 57) + '...';
    }
    
    return title;
  }
  
  // Fallback: use first 60 characters
  return cleaned.substring(0, 60) + (cleaned.length > 60 ? '...' : '');
}

/**
 * Main transformer function
 */
function transformGptResponse(
  rawResponse: string | { content?: string },
  requestData: {
    temperature?: number;
    prompt_tokens?: number;
    completion_tokens?: number;
  } = {}
): OutputSchema {
  const {
    temperature = 0.7,
    prompt_tokens = 0,
    completion_tokens = 0,
  } = requestData;

  const text =
    typeof rawResponse === "string"
      ? rawResponse
      : rawResponse.content || "";

  const citations = extractCitations(text);

  // 1) Parse code blocks (must include startIndex/endIndex)
  const codeBlocks = parseCodeBlocks(text).sort((a: any, b: any) => a.startIndex - b.startIndex);

  // 2) Build an ordered list of segments (text spans and code blocks) with absolute positions
  type Seg =
    | { kind: "code"; start: number; end: number; block: any }
    | { kind: "textSpan"; start: number; end: number; content: string };

  const segments: Seg[] = [];
  let cursor = 0;

  for (const cb of codeBlocks) {
    // text before this code block
    if (cursor < cb.startIndex) {
      segments.push({
        kind: "textSpan",
        start: cursor,
        end: cb.startIndex,
        content: text.slice(cursor, cb.startIndex),
      });
    }
    // the code block itself
    segments.push({
      kind: "code",
      start: cb.startIndex,
      end: cb.endIndex,
      block: cb,
    });
    cursor = cb.endIndex;
  }
  // trailing text after last code block
  if (cursor < text.length) {
    segments.push({
      kind: "textSpan",
      start: cursor,
      end: text.length,
      content: text.slice(cursor),
    });
  }

  // 3) Within each text span, split into paragraphs and detect tables.
  //    Record each resulting block with its absolute position, then sort globally.
  type PositionedBlock = {
    start: number;
    block: OutputSchema["blocks"][number];
  };

  const positioned: PositionedBlock[] = [];

  for (const seg of segments) {
    if (seg.kind === "code") {
      const { language, code, filename } = seg.block;
      const idx = positioned.length + 1;
      const inferred = filename || `code-${idx}.${language === "text" ? "txt" : language}`;
      positioned.push({
        start: seg.start,
        block: {
          type: "code",
          language,
          filename: inferred,
          code,
        },
      });
      continue;
    }

    // Process textSpan
    const span = seg.content;
    // Split on blank lines but keep track of absolute offsets.
    // We iterate linearly so indexOf ambiguities don’t bite us.
    let localPos = 0;
    const parts = span.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p.length > 0);

    for (const p of parts) {
      // find this paragraph’s local start (search from current localPos)
      const foundAt = span.indexOf(p, localPos);
      const absStart = seg.start + (foundAt >= 0 ? foundAt : localPos);
      localPos = (foundAt >= 0 ? foundAt : localPos) + p.length;

      const table = parseMarkdownTable(p);
      if (table) {
        positioned.push({
          start: absStart,
          block: {
            type: "table",
            columns: table.columns,
            rows: table.rows,
            caption: undefined,
          },
        });
      } else {
        positioned.push({
          start: absStart,
          block: {
            type: "text",
            content: p,
          },
        });
      }
    }
  }

  // If nothing parsed (e.g., empty after trimming), keep raw text as one text block
  if (positioned.length === 0 && text.trim()) {
    positioned.push({
      start: 0,
      block: { type: "text", content: text.trim() },
    });
  }

  // 4) Global order by original response position
  positioned.sort((a, b) => a.start - b.start);

  // 5) Build result
  const blocks = positioned.map((p) => p.block);
  const result = {
    meta: {
      model: CONSTANTS.MODEL,
      temperature,
      response_length: text.length,
      timestamp: new Date().toISOString(),
      title_suggestion: generateTitleSuggestion(text),
    },
    blocks,
    citations: citations.map((c) => ({
      url: c.url,
      ...(c.label && { label: c.label }),
    })),
    usage: {
      prompt_tokens,
      completion_tokens,
      total_tokens: prompt_tokens + completion_tokens,
    },
  };

  return outputSchema.parse(result);
}


export { transformGptResponse };

