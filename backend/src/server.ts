import express, { NextFunction, Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { ExpressAdapter } from '@bull-board/express';
import { config } from './config';
import { emailQueue } from './queue/emailQueue';
import { ensureEmailIndex } from './services/search';
import authRoutes from './routes/requireAuth';
import emailRoutes from './routes/emails';
import slackRoutes from './routes/slack';

const app = express();
app.use(express.json({ limit: '5mb' }));
app.use(cookieParser());

//Live bullMQ dashboard
const bullBoardAdapter = new ExpressAdapter();
bullBoardAdapter.setBasePath('/admin/queues');
createBullBoard({ queues: [new BullMQAdapter(emailQueue)], serverAdapter: bullBoardAdapter });
app.use('/admin/queues', bullBoardAdapter.getRouter());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});
app.use('/api/auth', authRoutes);
app.use('/api/emails', emailRoutes);
app.use('/api/slack', slackRoutes);

//Any error thrown lands here
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[server] error', err);
  res.status(500).json({ message: 'Something went wrong' });
});

async function start() {
  try {
    await ensureEmailIndex();
  } catch (err) {
    console.error('[search] Elasticsearch not reachable, search will not work', err);
  }

  // On free hosting, start the BullMQ worker inside this same process
  if (config.runWorkerInApi) {
    await import('./worker');
  }

  app.listen(config.port, () => {
    console.log(`[server] API on http://localhost:${config.port}`);
    console.log(`[server] Queue dashboard on http://localhost:${config.port}/admin/queues`);
  });
}

start();
