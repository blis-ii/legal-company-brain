// Cliente da API do Spinal (backend FastAPI). Login por e-mail devolve um token Bearer;
// a pessoa e as pastas vêm do token, nunca de parâmetro.
const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api';
const TOKEN_KEY = 'spinal.token';

export interface Fonte {
  id: string;
  title: string;
  location?: string | null;
  excerpt?: string | null;
}

export interface RespostaAgente {
  answer: string;
  sources: Fonte[];
  abstencao: boolean;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function storage(): Storage[] {
  return [window.localStorage, window.sessionStorage];
}

export function readToken(): string | null {
  for (const s of storage()) {
    try {
      const t = s.getItem(TOKEN_KEY);
      if (t) return t;
    } catch {
      // sem armazenamento
    }
  }
  return null;
}

export function writeToken(token: string, remember: boolean): void {
  clearToken();
  try {
    (remember ? window.localStorage : window.sessionStorage).setItem(TOKEN_KEY, token);
  } catch {
    // sem armazenamento: vale até recarregar
  }
}

export function clearToken(): void {
  for (const s of storage()) {
    try {
      s.removeItem(TOKEN_KEY);
    } catch {
      // ignorado
    }
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = readToken();
  const r = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  if (!r.ok) {
    let msg = r.statusText;
    try {
      const corpo = await r.json();
      msg = typeof corpo.detail === 'string' ? corpo.detail : msg;
    } catch {
      // corpo não é JSON
    }
    throw new ApiError(r.status, msg);
  }
  return r.json() as Promise<T>;
}

export async function entrar(email: string): Promise<string> {
  const r = await apiFetch<{ token: string }>('/sessao', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
  return r.token;
}

export function perguntar(question: string): Promise<RespostaAgente> {
  return apiFetch<RespostaAgente>('/ask', { method: 'POST', body: JSON.stringify({ question }) });
}
