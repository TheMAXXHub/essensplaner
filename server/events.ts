import type { Response } from 'express';

/** Live-Updates per Server-Sent Events: Clients laden betroffene Daten neu. */
export type Topic = 'users' | 'recipes' | 'categories' | 'plan' | 'shopping';

export class EventHub {
  private clients = new Set<Response>();

  add(res: Response) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write('retry: 3000\n\n');
    this.clients.add(res);
    const ping = setInterval(() => res.write(': ping\n\n'), 25000);
    res.on('close', () => {
      clearInterval(ping);
      this.clients.delete(res);
    });
  }

  broadcast(topic: Topic) {
    const msg = `data: ${JSON.stringify({ topic })}\n\n`;
    for (const c of this.clients) c.write(msg);
  }
}
