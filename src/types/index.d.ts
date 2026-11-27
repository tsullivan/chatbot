export type ResponseFormat = 'markdown' | 'plain';

export type UserFormat = 'user' | 'hup' | 'syn';

export interface ChatBody {
  message: string;
  format: UserFormat;
}

export interface ChatResponse {
  name?: string;
  format: ResponseFormat;
  message: string;
}
