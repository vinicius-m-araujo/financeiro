/**
 * Caixa de Correio 24/7 para o Bot do Telegram (Controle Financeiro Local)
 *
 * Como usar:
 * 1. Crie uma Planilha Google em branco.
 * 2. Vá em Extensões -> Apps Script.
 * 3. Cole este arquivo inteiro e salve.
 * 4. Preencha ALLOWED_CHAT_IDS, INBOX_SECRET e (opcional para setupWebhook) BOT_TOKEN.
 * 5. Clique em Implantar -> Nova implantação -> App da Web:
 *    - Executar como: Eu
 *    - Quem tem acesso: Qualquer pessoa
 * 6. Copie a URL gerada (termina em /exec) e configure no seu .env local:
 *    TELEGRAM_INBOX_URL=<url_do_web_app>
 *    TELEGRAM_INBOX_SECRET=<mesmo_INBOX_SECRET>
 * 7. Se preencheu BOT_TOKEN e WEB_APP_URL abaixo, selecione setupWebhook e clique em Executar.
 */

const SHEET_NAME = 'Fila';

// Coloque aqui todos os chat_ids autorizados (suporta 2 ou mais)
const ALLOWED_CHAT_IDS = [
  '9150842274',
  // 'OUTRO_CHAT_ID_AQUI',
];

// Crie uma senha aleatória forte e coloque a mesma em TELEGRAM_INBOX_SECRET no .env
const INBOX_SECRET = 'TROQUE_POR_UMA_SENHA_FORTE';

// Opcional: usado apenas se você quiser rodar setupWebhook() direto por aqui
const BOT_TOKEN = '';
const WEB_APP_URL = '';

const HEADERS = [
  'update_id',
  'chat_id',
  'message_id',
  'date_unix',
  'type',
  'text_preview',
  'payload_json',
  'processed',
  'created_at',
];

function getOrCreateSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
  } else if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function isAuthorizedChat_(chatId) {
  return ALLOWED_CHAT_IDS.map(String).indexOf(String(chatId)) !== -1;
}

function extractChatInfo_(update) {
  if (update.message && update.message.chat) {
    return {
      chatId: String(update.message.chat.id),
      messageId: update.message.message_id || '',
      dateUnix: update.message.date || '',
      type: 'message',
      textPreview: update.message.text || '',
    };
  }
  if (update.callback_query && update.callback_query.message && update.callback_query.message.chat) {
    return {
      chatId: String(update.callback_query.message.chat.id),
      messageId: update.callback_query.message.message_id || '',
      dateUnix: Math.floor(Date.now() / 1000),
      type: 'callback_query',
      textPreview: update.callback_query.data || '',
    };
  }
  return null;
}

/**
 * GET ?secret=<INBOX_SECRET>
 * Retorna todos os updates ainda não processados pelo app local.
 */
function doGet(e) {
  const secret = (e && e.parameter && e.parameter.secret) || '';
  if (!INBOX_SECRET || secret !== INBOX_SECRET) {
    return jsonResponse_({ ok: false, error: 'unauthorized' });
  }

  const sheet = getOrCreateSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return jsonResponse_({ ok: true, updates: [] });
  }

  const rows = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  const updates = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const processed = row[7] === true || String(row[7]).toLowerCase() === 'true';
    if (processed) continue;

    try {
      const payload = JSON.parse(String(row[6]));
      updates.push(payload);
    } catch (_) {
      // Ignora linha corrompida sem quebrar o lote
    }
  }

  updates.sort(function (a, b) {
    return (a.update_id || 0) - (b.update_id || 0);
  });

  return jsonResponse_({ ok: true, updates: updates });
}

/**
 * POST:
 * - Se body.action === 'ack': marca os update_ids como processed = true.
 * - Caso contrário: webhook do Telegram; valida chat_id e salva na planilha.
 */
function doPost(e) {
  let body;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (_) {
    return jsonResponse_({ ok: false, error: 'invalid_json' });
  }

  // Confirmação (ack) enviada pelo app financeiro local
  if (body && body.action === 'ack') {
    if (!INBOX_SECRET || body.secret !== INBOX_SECRET) {
      return jsonResponse_({ ok: false, error: 'unauthorized' });
    }
    const ackIds = new Set((body.updateIds || []).map(Number));
    if (ackIds.size === 0) {
      return jsonResponse_({ ok: true, acked: 0 });
    }

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const sheet = getOrCreateSheet_();
      const lastRow = sheet.getLastRow();
      if (lastRow <= 1) {
        return jsonResponse_({ ok: true, acked: 0 });
      }

      const range = sheet.getRange(2, 1, lastRow - 1, 8);
      const values = range.getValues();
      let acked = 0;

      for (let i = 0; i < values.length; i++) {
        const updateId = Number(values[i][0]);
        if (ackIds.has(updateId) && values[i][7] !== true) {
          values[i][7] = true;
          acked++;
        }
      }

      if (acked > 0) {
        range.setValues(values);
      }
      return jsonResponse_({ ok: true, acked: acked });
    } finally {
      lock.releaseLock();
    }
  }

  // Evento recebido do Webhook do Telegram
  if (!body || typeof body.update_id !== 'number') {
    return jsonResponse_({ ok: true, ignored: true });
  }

  const info = extractChatInfo_(body);
  if (!info || !isAuthorizedChat_(info.chatId)) {
    // Sempre responde 200 ok para o Telegram não ficar retentando
    return jsonResponse_({ ok: true, ignored: true });
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getOrCreateSheet_();
    sheet.appendRow([
      body.update_id,
      info.chatId,
      info.messageId,
      info.dateUnix,
      info.type,
      info.textPreview,
      JSON.stringify(body),
      false,
      new Date().toISOString(),
    ]);
  } finally {
    lock.releaseLock();
  }

  return jsonResponse_({ ok: true });
}

/**
 * Opcional: registra o webhook do Telegram apontando para este Apps Script.
 */
function setupWebhook() {
  if (!BOT_TOKEN || !WEB_APP_URL) {
    throw new Error('Preencha BOT_TOKEN e WEB_APP_URL no topo do arquivo.');
  }
  const url = 'https://api.telegram.org/bot' + BOT_TOKEN + '/setWebhook';
  const res = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({
      url: WEB_APP_URL,
      allowed_updates: ['message', 'callback_query'],
    }),
    muteHttpExceptions: true,
  });
  Logger.log(res.getContentText());
}
