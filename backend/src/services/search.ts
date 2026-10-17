import { Client } from '@elastic/elasticsearch';
import { Email, EmailStatus } from '@prisma/client';
import { config } from '../config';

const INDEX = 'emails';
const elastic = new Client({
  node: config.elasticsearchUrl,
  auth: config.elasticsearchApiKey ? { apiKey: config.elasticsearchApiKey } : undefined,
});

//creating indexing
export async function ensureEmailIndex() {
  const exists = await elastic.indices.exists({ index: INDEX });
  if (exists) return;

  await elastic.indices.create({
    index: INDEX,
    mappings: {
      properties: {
        userId: { type: 'keyword' },
        status: { type: 'keyword' },
        sender: { type: 'keyword' },
        recipient: { type: 'text' },
        subject: { type: 'text' },
        body: { type: 'text' },
        scheduledAt: { type: 'date' },
        sentAt: { type: 'date' },
      },
    },
  });
}

function toDocument(email: Email) {
  return {
    userId: email.userId,
    status: email.status,
    sender: email.sender,
    recipient: email.recipient,
    subject: email.subject,
    body: email.body,
    scheduledAt: email.scheduledAt,
    sentAt: email.sentAt,
  };
}

// called when emails created and when status changes.

export async function indexEmails(emails: Email[]) {
  if (emails.length === 0) return;
  try {
    const operations = emails.flatMap((email) => [
      { index: { _index: INDEX, _id: email.id } },
      toDocument(email),
    ]);
    await elastic.bulk({ operations });
  } catch (err) {
    console.error('[search] indexing failed', err);
  }
}

export async function searchEmailIds(userId: string, text: string, statuses: EmailStatus[]) {
  const result = await elastic.search({
    index: INDEX,
    size: 100,
    query: {
      bool: {
        must: [
          {
            multi_match: {
              query: text,
              fields: ['recipient', 'subject', 'body'],
              type: 'phrase_prefix',
            },
          },
        ],
        filter: [{ term: { userId } }, { terms: { status: statuses } }],
      },
    },
  });
  return result.hits.hits.map((hit) => hit._id as string);
}
