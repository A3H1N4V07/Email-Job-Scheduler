import { apiRequest } from './client';
import type {
  Email,
  EmailCounts,
  EmailTab,
  ScheduleRequest,
  ScheduleResponse,
  SendersResponse,
  User,
} from '../types';

export const authApi = {
  me: () => apiRequest<User>('/auth/me'),
  logout: () => apiRequest<{ ok: boolean }>('/auth/logout', { method: 'POST' }),
  //full page redirecting
  googleLoginUrl: '/api/auth/google',
};

export const emailApi = {
  list: (tab: EmailTab, search = '') =>
    apiRequest<{ emails: Email[] }>(`/emails?tab=${tab}&search=${encodeURIComponent(search)}`),
  counts: () => apiRequest<EmailCounts>('/emails/counts'),
  get: (id: string) => apiRequest<{ email: Email }>(`/emails/${id}`),
  senders: () => apiRequest<SendersResponse>('/emails/senders'),
  schedule: (body: ScheduleRequest) =>
    apiRequest<ScheduleResponse>('/emails/schedule', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};

export const slackApi = {
  connectUrl: '/api/slack/connect',
  disconnect: () => apiRequest<{ ok: boolean }>('/slack', { method: 'DELETE' }),
};
