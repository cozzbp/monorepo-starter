export interface HelloResponse {
  message: string;
  timestamp: number;
}

export interface ApiError {
  error: string;
  code?: string;
}
