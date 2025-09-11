import { prisma } from '../db/client.js';
import { AppError, errorCodes } from '../utils/errors.js';

export class ChatService {
  async createChat(title?: string) {
    const chat = await prisma.chat.create({
      data: {
        title: title || `Chat ${new Date().toISOString().split('T')[0]}`,
      },
    });
    
    return {
      chatId: chat.id,
      title: chat.title,
      createdAt: chat.createdAt,
    };
  }

  async listChats(limit: number = 20, cursor?: string) {
    const chats = await prisma.chat.findMany({
      take: limit + 1,
      skip: cursor ? 1 : 0,
      cursor: cursor ? { id: cursor } : undefined,
      orderBy: { updatedAt: 'desc' },
      include: {
        messages: {
          take: 1,
          orderBy: { createdAt: 'desc' },
          select: { rawText: true },
        },
      },
    });

    const hasMore = chats.length > limit;
    const items = chats.slice(0, limit);
    
    return {
      items: items.map(chat => ({
        id: chat.id,
        title: chat.title,
        updatedAt: chat.updatedAt,
        lastMessage: chat.messages[0]?.rawText?.slice(0, 100) || "",
      })),
      nextCursor: hasMore ? items[items.length - 1].id : undefined,
    };
  }

  async getChatMessages(chatId: string, limit: number = 50, cursor?: string) {
    const chat = await prisma.chat.findUnique({ where: { id: chatId } });
    console.log(chat,"chat");
    if (!chat) {
      throw new AppError(errorCodes.CHAT_NOT_FOUND, 'Chat not found', 404);
    }

    const messages = await prisma.message.findMany({
      where: { chatId },
      take: limit + 1,
      skip: cursor ? 1 : 0,
      cursor: cursor ? { id: cursor } : undefined,
      orderBy: { createdAt: 'desc' },
    });

    const hasMore = messages.length > limit;
    const items = messages.slice(0, limit).reverse();
    
    return {
      items: items.map(msg => ({
        ...msg,
        content: msg.role === 'user' ? msg.rawText : JSON.parse(msg.content),
      })),
      nextCursor: hasMore ? messages[limit - 1].id : undefined,
    };
  }

  async deleteChat(chatId: string) {
    const chat = await prisma.chat.findUnique({ where: { id: chatId } });
    if (!chat) {
      throw new AppError(errorCodes.CHAT_NOT_FOUND, 'Chat not found', 404);
    }

    await prisma.chat.delete({ where: { id: chatId } });
    return { ok: true };
  }

  async getChatHistory(chatId: string) {
    return prisma.message.findMany({
      where: { chatId },
      orderBy: { createdAt: 'asc' },
      select: { role: true, content: true, rawText: true },
    });
  }
}

export const chatService = new ChatService();