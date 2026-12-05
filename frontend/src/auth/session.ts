import { clearToken, entrar, readToken, writeToken } from '../api/client';

const SESSION_KEY = 'spinal.session';
const REMEMBERED_EMAIL_KEY = 'spinal.rememberedEmail';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Login no backend do Spinal: POST /sessao {email} devolve o token.
 * Demo do hackathon: o backend ainda não confere senha, só identifica a pessoa pelo e-mail.
 */
export async function authenticate(
  email: string,
  _password: string,
  remember = true
): Promise<boolean> {
  try {
    writeToken(await entrar(normalizeEmail(email)), remember);
    return true;
  } catch {
    return false;
  }
}

function safeGet(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(storage: Storage, key: string, value: string): void {
  try {
    storage.setItem(key, value);
  } catch {
    // Sem armazenamento disponível: a sessão vale até recarregar a página.
  }
}

function safeRemove(storage: Storage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // Ignorado.
  }
}

export function readSession(): string | null {
  if (!readToken()) return null;
  return safeGet(window.localStorage, SESSION_KEY) ?? safeGet(window.sessionStorage, SESSION_KEY);
}

/** `remember` mantém a sessão após fechar o navegador; sem ela, a sessão dura até fechar a aba. */
export function writeSession(email: string, remember = true): void {
  const normalized = normalizeEmail(email);
  safeRemove(window.localStorage, SESSION_KEY);
  safeRemove(window.sessionStorage, SESSION_KEY);
  safeSet(remember ? window.localStorage : window.sessionStorage, SESSION_KEY, normalized);
  if (remember) {
    safeSet(window.localStorage, REMEMBERED_EMAIL_KEY, normalized);
  } else {
    safeRemove(window.localStorage, REMEMBERED_EMAIL_KEY);
  }
}

export function clearSession(): void {
  clearToken();
  safeRemove(window.localStorage, SESSION_KEY);
  safeRemove(window.sessionStorage, SESSION_KEY);
}

export function readRememberedEmail(): string {
  return safeGet(window.localStorage, REMEMBERED_EMAIL_KEY) ?? '';
}
