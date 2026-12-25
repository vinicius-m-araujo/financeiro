# Caixa de Correio 24/7 — Google Apps Script

Este script gratuito transforma uma **Planilha Google** em uma fila permanente para o Bot do Telegram. Mesmo que o PC/Docker fique desligado por dias ou semanas, nenhuma despesa se perde (sem o limite de 24h da Bot API).

## Passo a passo (1 minuto)

1. Crie uma **Planilha Google** em branco.
2. Clique em **Extensões → Apps Script**.
3. Apague o código inicial e cole o conteúdo de [`Code.gs`](./Code.gs).
4. Edite no topo do arquivo:
   - `ALLOWED_CHAT_IDS`: lista com os `chat_id`s autorizados (suporta 2 ou mais).
   - `INBOX_SECRET`: uma senha aleatória qualquer (ex.: `minha-senha-secreta-123`).
5. Clique em **Implantar → Nova implantação**:
   - Tipo: **App da Web**
   - Executar como: **Eu**
   - Quem tem acesso: **Qualquer pessoa**
   - Copie a **URL** gerada (termina em `/exec`).
6. No `.env` do projeto `financeiro`, adicione:
   ```env
   TELEGRAM_ALLOWED_CHAT_IDS=9150842274,OUTRO_CHAT_ID
   TELEGRAM_INBOX_URL=https://script.google.com/macros/s/SEU_ID/exec
   TELEGRAM_INBOX_SECRET=minha-senha-secreta-123
   ```
7. Para apontar o Telegram para o Apps Script, preencha `BOT_TOKEN` e `WEB_APP_URL` no topo do `Code.gs`, escolha a função **`setupWebhook`** e clique em **Executar**.
8. Reinicie o container: `docker compose up --build -d`.

> **Importante:** Quando usar este modo Webhook, não rode o `PromoBot` com o mesmo `BotToken`.
