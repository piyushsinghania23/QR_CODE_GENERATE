'use client';

import Image from 'next/image';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';

type QRType = 'url' | 'text' | 'email' | 'phone' | 'wifi';
type ThemeMode = 'light' | 'dark';
type WifiEncryption = 'WPA' | 'WEP' | 'None';

interface QRFormState {
  type: QRType;
  url: string;
  text: string;
  email: string;
  phone: string;
  wifiSsid: string;
  wifiPassword: string;
  wifiEncryption: WifiEncryption;
}

const initialFormState: QRFormState = {
  type: 'url',
  url: 'https://example.com',
  text: '',
  email: '',
  phone: '',
  wifiSsid: '',
  wifiPassword: '',
  wifiEncryption: 'WPA',
};

function buildPayload(form: QRFormState) {
  switch (form.type) {
    case 'url':
      return form.url.trim();
    case 'text':
      return form.text.trim();
    case 'email':
      return form.email.trim();
    case 'phone':
      return form.phone.trim();
    case 'wifi': {
      const ssid = form.wifiSsid.trim();
      const password = form.wifiPassword.trim();
      const encryption = form.wifiEncryption === 'None' ? 'nopass' : form.wifiEncryption.toLowerCase();
      return `WIFI:T:${encryption};S:${ssid};P:${password || ''};H:false;;`;
    }
    default:
      return '';
  }
}

function validateForm(form: QRFormState) {
  switch (form.type) {
    case 'url': {
      const url = form.url.trim();
      if (!url) {
        return 'Please enter a website URL to generate a QR code.';
      }
      const hasProtocol = /^https?:\/\//i.test(url);
      if (!hasProtocol) {
        return 'Please include a valid URL such as https://example.com.';
      }
      return null;
    }
    case 'text': {
      if (!form.text.trim()) {
        return 'Please enter some text to turn into a QR code.';
      }
      return null;
    }
    case 'email': {
      if (!form.email.trim()) {
        return 'Please enter an email address.';
      }
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailPattern.test(form.email.trim())) {
        return 'Please enter a valid email address.';
      }
      return null;
    }
    case 'phone': {
      if (!form.phone.trim()) {
        return 'Please enter a phone number.';
      }
      if (form.phone.trim().length < 7) {
        return 'Please enter a valid phone number.';
      }
      return null;
    }
    case 'wifi': {
      if (!form.wifiSsid.trim()) {
        return 'Please enter your WiFi network name.';
      }
      if (form.wifiEncryption !== 'None' && !form.wifiPassword.trim()) {
        return 'Please enter a WiFi password or switch to no password.';
      }
      return null;
    }
    default:
      return 'Please choose a content type.';
  }
}

export function QRGenerator() {
  const [form, setForm] = useState<QRFormState>(initialFormState);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const savedTheme = window.localStorage.getItem('qr-theme') as ThemeMode | null;
    const savedForm = window.localStorage.getItem('qr-form');

    if (savedTheme === 'dark' || savedTheme === 'light') {
      setTheme(savedTheme);
    }

    if (savedForm) {
      try {
        const parsed = JSON.parse(savedForm) as QRFormState;
        setForm(parsed);
      } catch {
        window.localStorage.removeItem('qr-form');
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    window.localStorage.setItem('qr-form', JSON.stringify(form));
    window.localStorage.setItem('qr-theme', theme);
  }, [form, theme]);

  useEffect(() => {
    const timer = window.setTimeout(() => setToast(null), 2500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const isDark = theme === 'dark';
  const contentLabel = useMemo(() => {
    switch (form.type) {
      case 'url':
        return 'Website URL';
      case 'text':
        return 'Text';
      case 'email':
        return 'Email';
      case 'phone':
        return 'Phone Number';
      case 'wifi':
        return 'WiFi Credentials';
      default:
        return 'Content';
    }
  }, [form.type]);

  const handleGenerate = useCallback(
    async (event?: FormEvent) => {
      if (event) {
        event.preventDefault();
      }

      const validationMessage = validateForm(form);
      if (validationMessage) {
        setError(validationMessage);
        setToast(validationMessage);
        return;
      }

      setError(null);
      setLoading(true);

      try {
        const payload = buildPayload(form);
        const dataUrl = await QRCode.toDataURL(payload, {
          margin: 1,
          width: 280,
          color: {
            dark: isDark ? '#f8fafc' : '#111827',
            light: isDark ? '#020617' : '#ffffff',
          },
        });
        setQrDataUrl(dataUrl);
        setToast('QR code generated successfully.');
      } catch {
        setError('We could not generate the QR code. Please try again.');
        setToast('We could not generate the QR code. Please try again.');
      } finally {
        setLoading(false);
      }
    },
    [form, isDark],
  );

  function handleClear() {
    setForm(initialFormState);
    setQrDataUrl(null);
    setError(null);
    setToast('Form cleared.');
  }

  async function handleCopy() {
    const payload = buildPayload(form);
    if (!payload.trim()) {
      setToast('Enter content before copying it.');
      return;
    }

    try {
      await navigator.clipboard.writeText(payload);
      setToast('Content copied to clipboard.');
    } catch {
      setToast('Copy failed. Please try again.');
    }
  }

  function handleDownload() {
    if (!qrDataUrl) {
      setToast('Generate a QR code before downloading.');
      return;
    }

    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = 'qr-code.png';
    link.click();

    setToast('Downloaded as qr-code.png');
  }

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      const isTypingTarget =
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);

      if (event.key === 'Enter' && !event.shiftKey && !event.metaKey && !event.ctrlKey && !isTypingTarget) {
        event.preventDefault();
        void handleGenerate();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleGenerate]);

  return (
    <main
      className={`min-h-screen px-4 py-8 transition-colors duration-300 sm:px-6 lg:px-8 ${
        isDark ? 'bg-slate-950 text-slate-100' : 'bg-[radial-gradient(circle_at_top_left,_rgba(129,140,248,0.18),_transparent_35%),linear-gradient(120deg,_#f8fafc,_#eef2ff)] text-slate-900'
      }`}
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-8">
        <header className="text-center">
          <div className="mb-4 inline-flex items-center rounded-full border border-white/40 bg-white/70 px-4 py-2 text-sm font-medium shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-800/70">
            <span className="mr-2 text-lg">✨</span>
            Modern QR Code Studio
          </div>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            Generate polished QR codes in seconds.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600 dark:text-slate-300">
            Create QR codes for websites, text, emails, phone numbers, and WiFi details with a sleek and fast experience.
          </p>
        </header>

        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <section
            className={`rounded-3xl border p-6 shadow-glow backdrop-blur-xl sm:p-8 ${
              isDark
                ? 'border-slate-800 bg-slate-900/70'
                : 'border-white/60 bg-white/70'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium uppercase tracking-[0.2em] text-indigo-500">Create</p>
                <h2 className="mt-1 text-2xl font-semibold">QR content</h2>
              </div>
              <button
                type="button"
                onClick={() => setTheme(isDark ? 'light' : 'dark')}
                className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                  isDark ? 'bg-slate-800 text-slate-100 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {isDark ? '☀️ Light mode' : '🌙 Dark mode'}
              </button>
            </div>

            <form className="mt-6 space-y-4" onSubmit={(event) => void handleGenerate(event)}>
              <div>
                <label className="mb-2 block text-sm font-medium">Choose content type</label>
                <select
                  value={form.type}
                  onChange={(event) => setForm({ ...form, type: event.target.value as QRType })}
                  className={`w-full rounded-2xl border px-4 py-3 outline-none transition focus:border-indigo-500 ${
                    isDark ? 'border-slate-700 bg-slate-800 text-slate-100' : 'border-slate-200 bg-white text-slate-900'
                  }`}
                >
                  <option value="url">Website URL</option>
                  <option value="text">Text</option>
                  <option value="email">Email</option>
                  <option value="phone">Phone Number</option>
                  <option value="wifi">WiFi Credentials</option>
                </select>
              </div>

              {form.type === 'url' && (
                <div>
                  <label className="mb-2 block text-sm font-medium">Website URL</label>
                  <input
                    value={form.url}
                    onChange={(event) => setForm({ ...form, url: event.target.value })}
                    placeholder="https://example.com"
                    className={`w-full rounded-2xl border px-4 py-3 outline-none transition focus:border-indigo-500 ${
                      isDark ? 'border-slate-700 bg-slate-800 text-slate-100' : 'border-slate-200 bg-white text-slate-900'
                    }`}
                  />
                </div>
              )}

              {form.type === 'text' && (
                <div>
                  <label className="mb-2 block text-sm font-medium">Text</label>
                  <textarea
                    value={form.text}
                    onChange={(event) => setForm({ ...form, text: event.target.value })}
                    placeholder="Enter any text you want to encode"
                    rows={4}
                    className={`w-full rounded-2xl border px-4 py-3 outline-none transition focus:border-indigo-500 ${
                      isDark ? 'border-slate-700 bg-slate-800 text-slate-100' : 'border-slate-200 bg-white text-slate-900'
                    }`}
                  />
                </div>
              )}

              {form.type === 'email' && (
                <div>
                  <label className="mb-2 block text-sm font-medium">Email</label>
                  <input
                    value={form.email}
                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                    placeholder="hello@company.com"
                    className={`w-full rounded-2xl border px-4 py-3 outline-none transition focus:border-indigo-500 ${
                      isDark ? 'border-slate-700 bg-slate-800 text-slate-100' : 'border-slate-200 bg-white text-slate-900'
                    }`}
                  />
                </div>
              )}

              {form.type === 'phone' && (
                <div>
                  <label className="mb-2 block text-sm font-medium">Phone Number</label>
                  <input
                    value={form.phone}
                    onChange={(event) => setForm({ ...form, phone: event.target.value })}
                    placeholder="+1 555 123 4567"
                    className={`w-full rounded-2xl border px-4 py-3 outline-none transition focus:border-indigo-500 ${
                      isDark ? 'border-slate-700 bg-slate-800 text-slate-100' : 'border-slate-200 bg-white text-slate-900'
                    }`}
                  />
                </div>
              )}

              {form.type === 'wifi' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-medium">Network name</label>
                    <input
                      value={form.wifiSsid}
                      onChange={(event) => setForm({ ...form, wifiSsid: event.target.value })}
                      placeholder="My WiFi"
                      className={`w-full rounded-2xl border px-4 py-3 outline-none transition focus:border-indigo-500 ${
                        isDark ? 'border-slate-700 bg-slate-800 text-slate-100' : 'border-slate-200 bg-white text-slate-900'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-medium">Encryption</label>
                    <select
                      value={form.wifiEncryption}
                      onChange={(event) => setForm({ ...form, wifiEncryption: event.target.value as WifiEncryption })}
                      className={`w-full rounded-2xl border px-4 py-3 outline-none transition focus:border-indigo-500 ${
                        isDark ? 'border-slate-700 bg-slate-800 text-slate-100' : 'border-slate-200 bg-white text-slate-900'
                      }`}
                    >
                      <option value="WPA">WPA</option>
                      <option value="WEP">WEP</option>
                      <option value="None">None</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-2 block text-sm font-medium">Password</label>
                    <input
                      value={form.wifiPassword}
                      onChange={(event) => setForm({ ...form, wifiPassword: event.target.value })}
                      type="password"
                      placeholder="Optional for open networks"
                      className={`w-full rounded-2xl border px-4 py-3 outline-none transition focus:border-indigo-500 ${
                        isDark ? 'border-slate-700 bg-slate-800 text-slate-100' : 'border-slate-200 bg-white text-slate-900'
                      }`}
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-2xl bg-indigo-600 px-5 py-3 font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {loading ? 'Generating...' : 'Generate QR Code'}
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className={`rounded-2xl px-5 py-3 font-semibold transition ${
                    isDark ? 'bg-slate-800 text-slate-100 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Copy input text
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className={`rounded-2xl px-5 py-3 font-semibold transition ${
                    isDark ? 'bg-slate-800 text-slate-100 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Clear
                </button>
              </div>
            </form>

            {error && <p className="mt-4 rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
          </section>

          <section
            className={`rounded-3xl border p-6 shadow-glow backdrop-blur-xl sm:p-8 ${
              isDark ? 'border-slate-800 bg-slate-900/70' : 'border-white/60 bg-white/70'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium uppercase tracking-[0.2em] text-indigo-500">Preview</p>
                <h2 className="mt-1 text-2xl font-semibold">Your QR preview</h2>
              </div>
              <button
                type="button"
                onClick={handleDownload}
                disabled={!qrDataUrl}
                className="rounded-2xl bg-emerald-600 px-5 py-3 font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-70"
              >
                Download PNG
              </button>
            </div>

            <div className="mt-6 rounded-3xl border border-dashed border-indigo-300/70 bg-indigo-50/70 p-6 text-center dark:border-slate-700 dark:bg-slate-800/70">
              {loading ? (
                <div className="flex min-h-[320px] flex-col items-center justify-center">
                  <div className="mb-4 h-16 w-16 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
                  <p className="text-lg font-medium">Creating your QR code…</p>
                </div>
              ) : qrDataUrl ? (
                <div className="flex flex-col items-center gap-4">
                  <Image
                    src={qrDataUrl}
                    alt="Generated QR code"
                    width={260}
                    height={260}
                    unoptimized
                    className="w-full max-w-[260px] rounded-2xl bg-white p-3 shadow-lg"
                  />
                  <div className="space-y-1 text-sm text-slate-600 dark:text-slate-300">
                    <p className="font-semibold text-slate-800 dark:text-slate-100">{contentLabel}</p>
                    <p className="break-all">{buildPayload(form)}</p>
                  </div>
                </div>
              ) : (
                <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 text-slate-500">
                  <div className="rounded-full bg-white/80 p-4 text-4xl shadow-sm dark:bg-slate-900/70">📱</div>
                  <p className="text-lg font-medium">Your generated QR code will appear here.</p>
                  <p className="max-w-sm text-sm">Fill in your details, hit generate, and share your content instantly.</p>
                </div>
              )}
            </div>
          </section>
        </div>

        <footer className={`rounded-3xl border p-6 text-center shadow-sm ${
          isDark ? 'border-slate-800 bg-slate-900/70' : 'border-white/70 bg-white/70'
        }`}>
          <p className="text-sm font-medium">Full Name: Piyush Kumar</p>
          <p className="mt-1 text-sm">Email: piyushkumar4041@gmail.com</p>
          <a
            href="https://digitalheroesco.com/"
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex rounded-full bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-5 py-3 font-semibold text-white transition hover:scale-[1.02]"
          >
            Built for Digital Heroes
          </a>
        </footer>
      </div>

      {toast && (
        <div className="fixed bottom-5 right-5 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-xl">
          {toast}
        </div>
      )}
    </main>
  );
}
