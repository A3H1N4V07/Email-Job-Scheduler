export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  slackConnected: boolean;
  slackChannel: string | null;
}

export type EmailStatus = 'SCHEDULED' | 'SENDING' | 'SENT' | 'FAILED';

export type EmailTab = 'scheduled' | 'sent';

export interface Email {
  id: string;
  batchId: string;
  sender: string;
  recipient: string;
  subject: string;
  body: string;
  hourlyLimit: number;
  scheduledAt: string;
  sentAt: string | null;
  status: EmailStatus;
  error: string | null;
  previewUrl: string | null;
  createdAt: string;
}

export interface EmailCounts {
  scheduled: number;
  sent: number;
}

export interface SendersResponse {
  senders: string[];
  defaultHourlyLimit: number;
}

export interface ScheduleRequest {
  sender: string;
  recipients: string[];
  subject: string;
  body: string;
  startTime: string | null;
  delayBetweenEmailsSeconds: number;
  hourlyLimit: number;
}

export interface ScheduleResponse {
  batchId: string;
  count: number;
}
