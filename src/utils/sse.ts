import { FastifyReply } from 'fastify';

export class SSEStream {
  constructor(private reply: FastifyReply) {
    this.reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    });
  }

  write(event: string, data: any) {
    const formatted = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    this.reply.raw.write(formatted);
  }

  end() {
    this.reply.raw.end();
  }
}