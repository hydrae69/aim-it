import { apiRequest } from "./queryClient";

export async function apiJson<T = any>(method: string, url: string, data?: unknown): Promise<T> {
  const res = await apiRequest(method, url, data);
  if (res.status === 204) return undefined as any;
  return (await res.json()) as T;
}
