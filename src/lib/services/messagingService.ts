import { jobApi } from '../apiClient';
import type { PaginatedResponse } from '@/lib/pagination';

/**
 * Direct messages (job-service /api/v1/messages).
 *
 * Conversations are keyed by the other person's userId; there is no thread entity.
 * A conversation can only be started about a job application (by its applicant or the
 * employer who owns the job). After that, either side can reply by userId.
 */

export interface ConversationResponse {
  otherUserId: number;
  otherUserName: string;
  otherUserType: string | null;
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
  isOnline: boolean;
  /** The most recent application the conversation is about. */
  applicationId: number | null;
  jobTitle: string | null;
}

export interface MessageResponse {
  messageId: number;
  senderId: number;
  senderName: string;
  receiverId: number;
  receiverName: string;
  content: string;
  applicationId: number | null;
  jobTitle: string | null;
  isRead: boolean;
  sentAt: string;
  readAt: string | null;
}

export interface MessageContact {
  otherUserId: number;
  otherUserName: string;
  otherUserType: string | null;
  applicationId: number;
  jobId: number;
  jobTitle: string;
}

/** Either `applicationId` (to start or continue a conversation about it) or `receiverId` (to reply). */
export interface SendMessageRequest {
  content: string;
  applicationId?: number;
  receiverId?: number;
}

export const getConversations = async (): Promise<ConversationResponse[]> =>
  (await jobApi.get<ConversationResponse[]>('/api/v1/messages/conversations')).data;

/** Newest first, as the server returns it. */
export const getConversation = async (otherUserId: number, page = 0, size = 50) =>
  (await jobApi.get<PaginatedResponse<MessageResponse>>(`/api/v1/messages/conversation/${otherUserId}`, {
    params: { page, size },
  })).data;

export const getContactForApplication = async (applicationId: number): Promise<MessageContact> =>
  (await jobApi.get<MessageContact>(`/api/v1/messages/application/${applicationId}/contact`)).data;

export const sendMessage = async (data: SendMessageRequest): Promise<MessageResponse> =>
  (await jobApi.post<MessageResponse>('/api/v1/messages', data)).data;

/** Deletes the conversation for you only; the other person keeps it. New messages bring it back. */
export const deleteConversationForMe = async (otherUserId: number): Promise<void> => {
  await jobApi.delete(`/api/v1/messages/conversation/${otherUserId}`);
};

export const markConversationRead = async (otherUserId: number): Promise<void> => {
  await jobApi.patch(`/api/v1/messages/conversation/${otherUserId}/read`);
};

export const searchMessages = async (keyword: string, page = 0, size = 20) =>
  (await jobApi.get<PaginatedResponse<MessageResponse>>('/api/v1/messages/search', {
    params: { keyword, page, size },
  })).data;

export const getUnreadMessageCount = async (): Promise<number> =>
  (await jobApi.get<{ unreadCount: number }>('/api/v1/messages/unread-count')).data.unreadCount;
