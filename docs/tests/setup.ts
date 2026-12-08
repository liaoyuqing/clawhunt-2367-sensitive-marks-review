import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
});

// jsdom 未实现 matchMedia / scrollIntoView / focus options，补最小实现供组件调用。
if (!window.matchMedia) {
  (window as unknown as { matchMedia: (q: string) => MediaQueryList }).matchMedia = (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {
      return false;
    }
  });
}
if (!window.HTMLElement.prototype.scrollIntoView) {
  window.HTMLElement.prototype.scrollIntoView = function scrollIntoView() {};
}
// jsdom 没有 crypto.randomUUID，且组件会在挂载时 fetch('/demo-config.json')；
// 这里补最小实现：随机令牌与一份结构相同的演示配置，值全部为演示值。
if (!globalThis.crypto) {
  (globalThis as unknown as { crypto: Crypto }).crypto = {} as Crypto;
}
if (!globalThis.crypto.randomUUID) {
  let seq = 0;
  (globalThis.crypto as unknown as { randomUUID: () => string }).randomUUID = () => {
    seq += 1;
    const hex = seq.toString(16).padStart(12, '0');
    return ['00000000', '0000', '4000', '8000', hex].join('-');
  };
}

export const TEST_DEMO_CONFIG = {
  accounts: [
    { actor: 'supervisor', userId: 'u-9001', name: '周敏', isSupervisor: true, code: 'DEMO-SUP-2026' },
    { actor: 'staff', userId: 'u-0021', name: '李哲', isSupervisor: false, code: 'DEMO-STAFF-2026' }
  ]
};

const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (url.endsWith('/demo-config.json')) {
    return new Response(JSON.stringify(TEST_DEMO_CONFIG), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }
  if (realFetch) return realFetch(input, init);
  return new Response('{}', { status: 404 });
}) as typeof fetch;
