import { Bot, CheckCircle2, ExternalLink, Loader2, Plus, Search, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  detectTelegramChats,
  fetchTelegramSettings,
  testTelegramToken,
  updateTelegramSettings,
  type TelegramDetectedChat,
  type TelegramSettingsResponse,
} from '../../api/settings';

export function TelegramSettingsPanel() {
  const [settings, setSettings] = useState<TelegramSettingsResponse | null>(null);
  const [tokenInput, setTokenInput] = useState('');
  const [chatIds, setChatIds] = useState<string[]>([]);
  const [manualChatId, setManualChatId] = useState('');
  const [detectedChats, setDetectedChats] = useState<TelegramDetectedChat[]>([]);

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await fetchTelegramSettings();
      setSettings(data);
      setChatIds(data.allowedChatIds);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar configurações do Telegram.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const isEnvManaged = settings?.source === 'env';

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const updated = await updateTelegramSettings({
        botToken: tokenInput.trim() || undefined,
        allowedChatIds: chatIds,
      });
      setSettings(updated);
      setChatIds(updated.allowedChatIds);
      setTokenInput('');
      setFeedback('Configurações do Telegram salvas! O bot é atualizado automaticamente.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar configurações do Telegram.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDisconnect() {
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const updated = await updateTelegramSettings({ clearToken: true, allowedChatIds: [] });
      setSettings(updated);
      setChatIds([]);
      setDetectedChats([]);
      setTokenInput('');
      setFeedback('Bot do Telegram desconectado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao desconectar bot.');
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    setError(null);
    setFeedback(null);
    try {
      const bot = await testTelegramToken(tokenInput.trim() || undefined);
      const handle = bot.username ? `@${bot.username}` : bot.firstName;
      setFeedback(`Conexão OK! Bot encontrado: ${handle}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível validar o token.');
    } finally {
      setTesting(false);
    }
  }

  async function handleDetectChats() {
    setDetecting(true);
    setError(null);
    setFeedback(null);
    try {
      const result = await detectTelegramChats(tokenInput.trim() || undefined);
      setDetectedChats(result.items);
      if (result.items.length === 0) {
        setFeedback('Nenhuma conversa encontrada ainda. Mande /start para o seu bot no Telegram e clique novamente.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao detectar Chat ID.');
    } finally {
      setDetecting(false);
    }
  }

  function addChatId(raw: string) {
    const cleaned = raw.trim();
    if (!cleaned || chatIds.includes(cleaned)) return;
    setChatIds((prev) => [...prev, cleaned]);
  }

  return (
    <section className="m-card space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{
              backgroundColor: 'var(--m-primary-container)',
              color: 'var(--m-primary)',
            }}
          >
            <Bot className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-brand text-base font-semibold">Bot do Telegram (Opcional)</h2>
            <p className="mt-0.5 text-xs text-[var(--m-text-secondary)]">
              Lance gastos direto pelo celular enviando mensagens curtas como{' '}
              <code>almoço 35,90</code> — sem precisar editar arquivo <code>.env</code>.
            </p>
          </div>
        </div>

        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold"
          style={{
            backgroundColor: settings?.configured
              ? 'var(--m-primary-container)'
              : 'var(--m-surface-subtle)',
            color: settings?.configured ? 'var(--m-primary)' : 'var(--m-text-secondary)',
          }}
        >
          {settings?.configured && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
          {settings?.configured
            ? isEnvManaged
              ? 'Ativo via .env'
              : 'Ativo'
            : 'Desativado'}
        </span>
      </div>

      {error && (
        <div
          className="rounded-xl border px-3 py-2 text-xs"
          style={{ borderColor: 'var(--app-expense)', color: 'var(--app-expense)' }}
        >
          {error}
        </div>
      )}

      {feedback && (
        <div
          className="rounded-xl border px-3 py-2 text-xs"
          style={{
            borderColor: 'var(--m-primary)',
            backgroundColor: 'var(--m-primary-container)',
            color: 'var(--m-primary)',
          }}
        >
          {feedback}
        </div>
      )}

      {isEnvManaged ? (
        <p className="text-xs text-[var(--m-text-secondary)]">
          Este bot está configurado via variável de ambiente (<code>TELEGRAM_BOT_TOKEN</code>).
          {settings?.maskedToken && (
            <>
              {' '}
              Token atual: <code>{settings.maskedToken}</code>.
            </>
          )}
        </p>
      ) : (
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div
            className="rounded-xl border p-3.5 text-xs text-[var(--m-text-secondary)]"
            style={{ borderColor: 'var(--m-border)', backgroundColor: 'var(--m-surface-subtle)' }}
          >
            <p className="font-semibold text-[var(--m-text-primary)]">Como criar em 1 minuto:</p>
            <ol className="mt-1 list-decimal space-y-1 pl-4">
              <li>
                Abra o{' '}
                <a
                  href="https://t.me/BotFather"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-0.5 font-semibold text-[var(--m-primary)] hover:underline"
                >
                  @BotFather
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>{' '}
                no Telegram, envie <code>/newbot</code> e copie o token recebido.
              </li>
              <li>Cole o token abaixo, envie <code>/start</code> para o seu novo bot e clique em <strong>Detectar meu Chat ID</strong>.</li>
            </ol>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="telegram-token-input"
              className="block text-xs font-medium text-[var(--m-text-secondary)]"
            >
              Token do bot {settings?.maskedToken ? `(salvo: ${settings.maskedToken})` : ''}
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                id="telegram-token-input"
                type="password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder={
                  settings?.configured
                    ? 'Deixe em branco para manter o token atual'
                    : 'Ex: 123456789:AAH...'
                }
                className="m-input min-w-[240px] flex-1"
              />
              <button
                type="button"
                onClick={() => void handleTest()}
                disabled={testing}
                className="m-btn-secondary"
              >
                {testing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Testar conexão
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-medium text-[var(--m-text-secondary)]">
                Chat IDs autorizados
              </label>
              <button
                type="button"
                onClick={() => void handleDetectChats()}
                disabled={detecting}
                className="m-btn-secondary !min-h-[34px] !px-3 !text-xs"
              >
                {detecting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Detectar meu Chat ID
              </button>
            </div>

            {detectedChats.length > 0 && (
              <ul
                className="divide-y rounded-xl border px-3"
                style={{ borderColor: 'var(--m-border)' }}
              >
                {detectedChats.map((chat) => {
                  const alreadyAdded = chatIds.includes(chat.chatId);
                  return (
                    <li
                      key={chat.chatId}
                      className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                      style={{ borderColor: 'var(--m-border)' }}
                    >
                      <div>
                        <p className="font-semibold">
                          {chat.displayName}
                          {chat.username ? ` (@${chat.username})` : ''}
                        </p>
                        <p className="text-[var(--m-text-secondary)]">
                          ID: <code>{chat.chatId}</code>
                          {chat.lastMessagePreview ? ` · "${chat.lastMessagePreview}"` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={alreadyAdded}
                        onClick={() => addChatId(chat.chatId)}
                        className="m-btn-primary !min-h-[32px] !px-3 !text-xs disabled:opacity-50"
                      >
                        {alreadyAdded ? 'Adicionado' : 'Autorizar'}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={manualChatId}
                onChange={(e) => setManualChatId(e.target.value)}
                placeholder="Ou digite um Chat ID numérico"
                className="m-input flex-1"
              />
              <button
                type="button"
                onClick={() => {
                  addChatId(manualChatId);
                  setManualChatId('');
                }}
                className="m-btn-secondary"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Adicionar
              </button>
            </div>

            {chatIds.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {chatIds.map((id) => (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium"
                    style={{ borderColor: 'var(--m-border)' }}
                  >
                    <code>{id}</code>
                    <button
                      type="button"
                      onClick={() => setChatIds((prev) => prev.filter((item) => item !== id))}
                      className="text-[var(--m-text-secondary)] hover:text-[var(--app-expense)]"
                      aria-label={`Remover Chat ID ${id}`}
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {settings?.configured ? (
              <button
                type="button"
                onClick={() => void handleDisconnect()}
                disabled={saving}
                className="text-xs font-semibold text-[var(--app-expense)] hover:underline"
              >
                Desconectar bot
              </button>
            ) : (
              <span />
            )}
            <button type="submit" disabled={saving} className="m-btn-primary">
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Salvar configuração do bot
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
